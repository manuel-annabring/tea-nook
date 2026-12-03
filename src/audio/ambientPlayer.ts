/**
 * The ambient loop as a small state machine over the Web Audio API, with the browser parts injected so it can be unit
 * tested. Nothing is created or loaded before the first `setWanted(true)`, and that call must come synchronously from
 * a user gesture: browsers (Safari and iOS above all) only let an `AudioContext` start there. Fetching and decoding
 * follow asynchronously.
 *
 * Graph: looping buffer source -> gain (fades) -> speakers. "Off" and "hidden tab" suspend the context, which also
 * freezes the loop position. If the browser stops the context behind our back and it stays stopped, the player switches
 * itself off (`onStall`), so the button never reads "on" over silence.
 */

export interface AmbientSettings {
  /** Loop window inside the file, seconds (the file is padded with wrapped audio on both sides). */
  loopStart: number
  loopEnd: number
  /** Gain while on (1 = the file as mixed). */
  level: number
  /** Linear fades, seconds. */
  fadeIn: number
  fadeOut: number
  /** Extra wait after the fade out before the context is suspended, seconds. */
  suspendMargin: number
  /** How long a wanted sound on a visible page may find the context not running before it counts as stalled, seconds. */
  stallAfter: number
}

export interface AmbientDeps {
  createContext: () => AudioContext
  loadData: (signal: AbortSignal) => Promise<ArrayBuffer>
  isHidden: () => boolean
  /** Sound could not be started (no context, resume refused, fetch or decode failed). The player has switched off. */
  onFail: (error: unknown) => void
  /**
   * The sound should play but the context stopped and did not come back (iOS after a phone call or a screen lock). The
   * player has switched off; the next activation, a fresh user gesture, can resume it.
   */
  onStall: () => void
}

export interface AmbientDebug {
  wanted: boolean
  /** Null until the first activation. */
  context: AudioContextState | null
  contextTime: number | null
  gain: number | null
  loading: boolean
  playing: boolean
  duration: number | null
  loopStart: number
  loopEnd: number
}

export interface AmbientPlayer {
  /** Sound on or off. The first `true` has to be called inside a user gesture. */
  setWanted: (wanted: boolean) => void
  /** Call on `visibilitychange`: pauses while the tab is hidden. */
  syncVisibility: () => void
  dispose: () => void
  debug: () => AmbientDebug
}

interface Graph {
  context: AudioContext
  gain: GainNode
}

export function createAmbientPlayer(deps: AmbientDeps, settings: AmbientSettings): AmbientPlayer {
  let graph: Graph | null = null
  let source: AudioBufferSourceNode | null = null
  let wanted = false
  let loading = false
  let disposed = false
  let suspendTimer: ReturnType<typeof setTimeout> | undefined
  let stallTimer: ReturnType<typeof setTimeout> | undefined
  const abort = new AbortController()

  function ramp({ context, gain }: Graph, to: number, seconds: number, from: number = gain.gain.value) {
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(from, now)
    gain.gain.linearRampToValueAtTime(to, now + seconds)
  }

  function createGraph(): Graph {
    const context = deps.createContext()
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(context.destination)
    context.onstatechange = watch
    return { context, gain }
  }

  function silentThoughWanted(): boolean {
    return !disposed && wanted && graph !== null && !deps.isHidden() && graph.context.state !== 'running'
  }

  /** Starts the stall clock whenever the sound should be audible and is not; a context that recovers in time is left alone. */
  function watch() {
    clearTimeout(stallTimer)
    if (!silentThoughWanted()) return
    stallTimer = setTimeout(() => {
      if (!silentThoughWanted()) return
      setWanted(false)
      deps.onStall()
    }, settings.stallAfter * 1000)
  }

  function fail(error: unknown) {
    if (disposed) return
    setWanted(false)
    deps.onFail(error)
  }

  function resume({ context }: Graph) {
    if (!deps.isHidden()) context.resume().catch(fail)
  }

  function suspend({ context }: Graph) {
    // A refused suspend (closed context) leaves nothing to repair.
    context.suspend().catch(() => undefined)
  }

  async function load(target: Graph) {
    loading = true
    try {
      const buffer = await target.context.decodeAudioData(await deps.loadData(abort.signal))
      loading = false
      if (disposed) return
      const node = target.context.createBufferSource()
      node.buffer = buffer
      node.loop = true
      node.loopStart = settings.loopStart
      node.loopEnd = settings.loopEnd
      node.connect(target.gain)
      node.start(0, settings.loopStart)
      source = node
      // The fade in starts with the sound, not with the click, so a slow download does not swallow it.
      if (wanted) ramp(target, settings.level, settings.fadeIn)
    } catch (error) {
      // The next activation tries again.
      loading = false
      fail(error)
    }
  }

  function setWanted(next: boolean) {
    if (disposed) return
    wanted = next
    clearTimeout(suspendTimer)
    clearTimeout(stallTimer)
    if (!next) {
      const current = graph
      if (!current) return
      ramp(current, 0, settings.fadeOut)
      suspendTimer = setTimeout(() => suspend(current), (settings.fadeOut + settings.suspendMargin) * 1000)
      return
    }
    try {
      graph ??= createGraph()
    } catch (error) {
      fail(error)
      return
    }
    resume(graph)
    watch()
    if (source) ramp(graph, settings.level, settings.fadeIn)
    else if (!loading) void load(graph)
  }

  return {
    setWanted,
    syncVisibility() {
      if (disposed || !graph) return
      if (deps.isHidden()) {
        // Suspend at once: timers are throttled in hidden tabs.
        clearTimeout(suspendTimer)
        suspend(graph)
      } else if (wanted) {
        if (source) ramp(graph, settings.level, settings.fadeIn, 0)
        resume(graph)
        watch()
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      clearTimeout(suspendTimer)
      clearTimeout(stallTimer)
      abort.abort()
      source?.stop()
      source?.disconnect()
      graph?.gain.disconnect()
      graph?.context.close().catch(() => undefined)
    },
    debug: () => ({
      wanted,
      context: graph?.context.state ?? null,
      contextTime: graph?.context.currentTime ?? null,
      gain: graph?.gain.gain.value ?? null,
      loading,
      playing: source !== null,
      duration: source?.buffer?.duration ?? null,
      loopStart: settings.loopStart,
      loopEnd: settings.loopEnd,
    }),
  }
}
