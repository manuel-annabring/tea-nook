import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AMBIENT_AUDIO } from '../config/look.ts'
import { createAmbientPlayer } from './ambientPlayer.ts'

/** Just enough of Web Audio: ramps land on their end value at once. */
function fakeContext() {
  const ramps: { to: number; seconds: number }[] = []
  const param = {
    value: 1,
    cancelScheduledValues: () => undefined,
    setValueAtTime: (v: number) => {
      param.value = v
    },
    linearRampToValueAtTime: (v: number, at: number) => {
      param.value = v
      ramps.push({ to: v, seconds: at })
    },
  }
  const source = { buffer: null as unknown, loop: false, loopStart: 0, loopEnd: 0, connect: () => undefined, disconnect: () => undefined, start: vi.fn(), stop: vi.fn() }
  const context = {
    state: 'suspended',
    onstatechange: null as null | (() => void),
    currentTime: 0,
    destination: {},
    createGain: () => ({ gain: param, connect: () => undefined, disconnect: () => undefined }),
    createBufferSource: () => source,
    decodeAudioData: vi.fn(() => Promise.resolve({ duration: 37.4 })),
    resume: vi.fn(() => {
      context.state = 'running'
      return Promise.resolve()
    }),
    suspend: vi.fn(() => {
      context.state = 'suspended'
      return Promise.resolve()
    }),
    close: vi.fn(() => Promise.resolve()),
  }
  return { context, param, source, ramps }
}

function setup(loadData = () => Promise.resolve(new ArrayBuffer(8))) {
  const fake = fakeContext()
  const env = { hidden: false }
  const createContext = vi.fn(() => fake.context as unknown as AudioContext)
  const load = vi.fn(loadData)
  const onFail = vi.fn()
  const onStall = vi.fn()
  const player = createAmbientPlayer({ createContext, loadData: load, isHidden: () => env.hidden, onFail, onStall }, AMBIENT_AUDIO)
  return { ...fake, env, createContext, load, onFail, onStall, player }
}

const settle = () => vi.advanceTimersByTimeAsync(0)
const afterFade = () => vi.advanceTimersByTimeAsync(1000)

describe('ambient player', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('creates and loads nothing until it is switched on', () => {
    const t = setup()
    t.player.syncVisibility()
    t.player.setWanted(false)
    expect(t.createContext).not.toHaveBeenCalled()
    expect(t.load).not.toHaveBeenCalled()
    expect(t.player.debug().context).toBeNull()
  })

  it('creates and resumes the context synchronously, then plays the loop window', async () => {
    const t = setup()
    t.player.setWanted(true)
    expect(t.createContext).toHaveBeenCalledTimes(1)
    expect(t.context.resume).toHaveBeenCalledTimes(1)
    expect(t.param.value).toBe(0)
    await settle()
    expect(t.source.start).toHaveBeenCalledWith(0, AMBIENT_AUDIO.loopStart)
    expect([t.source.loop, t.source.loopStart, t.source.loopEnd]).toEqual([true, 0.5, 36.889478])
    expect(t.param.value).toBe(AMBIENT_AUDIO.level)
  })

  it('fades out within 0.3 s, then suspends; on again reuses context and buffer', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.player.setWanted(false)
    const last = t.ramps.at(-1)
    expect(last?.to).toBe(0)
    expect(last?.seconds).toBeLessThanOrEqual(0.3)
    await afterFade()
    expect(t.context.state).toBe('suspended')
    t.player.setWanted(true)
    expect(t.context.state).toBe('running')
    expect(t.param.value).toBe(AMBIENT_AUDIO.level)
    expect(t.createContext).toHaveBeenCalledTimes(1)
    expect(t.load).toHaveBeenCalledTimes(1)
  })

  it('stays silent when switched off again while still loading, and loads once for quick toggles', async () => {
    const t = setup()
    t.player.setWanted(true)
    t.player.setWanted(false)
    t.player.setWanted(true)
    t.player.setWanted(false)
    await afterFade()
    expect(t.load).toHaveBeenCalledTimes(1)
    expect(t.source.start).toHaveBeenCalledTimes(1)
    expect(t.param.value).toBe(0)
    expect(t.context.state).toBe('suspended')
  })

  it('a quick off and on keeps the context running', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.player.setWanted(false)
    t.player.setWanted(true)
    await afterFade()
    expect(t.context.state).toBe('running')
  })

  it('pauses while hidden and comes back only if it is on', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.env.hidden = true
    t.player.syncVisibility()
    expect(t.context.state).toBe('suspended')
    t.env.hidden = false
    t.player.syncVisibility()
    expect(t.context.state).toBe('running')
    t.player.setWanted(false)
    t.env.hidden = true
    t.player.syncVisibility()
    t.env.hidden = false
    t.player.syncVisibility()
    expect(t.context.state).toBe('suspended')
  })

  it('reports a failed load, switches off and retries on the next activation', async () => {
    let calls = 0
    const t = setup(() => (calls++ === 0 ? Promise.reject(new Error('offline')) : Promise.resolve(new ArrayBuffer(8))))
    t.player.setWanted(true)
    await afterFade()
    expect(t.onFail).toHaveBeenCalledTimes(1)
    expect(t.player.debug()).toMatchObject({ wanted: false, playing: false, loading: false, context: 'suspended' })
    t.player.setWanted(true)
    await settle()
    expect(t.player.debug()).toMatchObject({ wanted: true, playing: true })
  })

  it('reports a failed decode, a refused resume and a missing AudioContext', async () => {
    const decode = setup()
    decode.context.decodeAudioData.mockImplementationOnce(() => Promise.reject(new Error('bad file')))
    decode.player.setWanted(true)
    await settle()
    expect(decode.onFail).toHaveBeenCalledTimes(1)

    const refused = setup()
    refused.context.resume.mockImplementationOnce(() => Promise.reject(new Error('not allowed')))
    refused.player.setWanted(true)
    await settle()
    expect(refused.onFail).toHaveBeenCalledTimes(1)
    expect(refused.player.debug().wanted).toBe(false)

    const missing = setup()
    missing.createContext.mockImplementationOnce(() => {
      throw new Error('no Web Audio')
    })
    missing.player.setWanted(true)
    expect(missing.onFail).toHaveBeenCalledTimes(1)
    expect(missing.load).not.toHaveBeenCalled()
  })

  it('switches off when the context is taken away and stays away, and one activation brings it back', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.context.state = 'interrupted'
    t.context.onstatechange?.()
    await vi.advanceTimersByTimeAsync(AMBIENT_AUDIO.stallAfter * 1000 - 1)
    expect(t.onStall).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(t.onStall).toHaveBeenCalledTimes(1)
    expect(t.player.debug().wanted).toBe(false)
    t.player.setWanted(true)
    expect(t.context.state).toBe('running')
    expect(t.param.value).toBe(AMBIENT_AUDIO.level)
    expect(t.onFail).not.toHaveBeenCalled()
  })

  it('leaves a context alone that recovers in time, or that stopped because the page is hidden or the sound is off', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.context.state = 'interrupted'
    t.context.onstatechange?.()
    t.context.state = 'running'
    t.context.onstatechange?.()
    await afterFade()
    await afterFade()
    t.env.hidden = true
    t.player.syncVisibility()
    t.context.onstatechange?.()
    await afterFade()
    await afterFade()
    t.env.hidden = false
    t.player.syncVisibility()
    t.player.setWanted(false)
    await afterFade()
    t.context.onstatechange?.()
    await afterFade()
    await afterFade()
    expect(t.onStall).not.toHaveBeenCalled()
  })

  it('notices a resume that does nothing when the page comes back', async () => {
    const t = setup()
    t.player.setWanted(true)
    await settle()
    t.env.hidden = true
    t.player.syncVisibility()
    t.context.resume.mockImplementationOnce(() => new Promise<void>(() => undefined))
    t.env.hidden = false
    t.player.syncVisibility()
    await afterFade()
    await afterFade()
    expect(t.onStall).toHaveBeenCalledTimes(1)
  })

  it('dispose stops and closes, and a late load does nothing', async () => {
    const t = setup()
    t.player.setWanted(true)
    t.player.dispose()
    await settle()
    expect(t.context.close).toHaveBeenCalledTimes(1)
    expect(t.source.start).not.toHaveBeenCalled()
    expect(t.onFail).not.toHaveBeenCalled()
  })
})
