import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { CAMERA } from '../config/look.ts'
import { createFraming, easeInOutCubic, framingInto, introProgress, landscapeWeight, orbitTargetInto, shouldPlayIntro } from './cameraFraming.ts'

const framing = (aspect: number) => framingInto(createFraming(), aspect, CAMERA.formats, CAMERA.blendAspect)

// The table of SPEC slice 5.0 (D-184), written out so that an accidental change of look.ts fails here.
const PORTRAIT = { end: { azimuth: 18, polar: 70, distance: 1.7 }, focus: 0.8, lift: 0.04, introStart: { azimuth: 35, polar: 65, distance: 4.6 }, hold: 0, zoom: 1.6 }
const LANDSCAPE = { end: { azimuth: 22, polar: 70, distance: 1.35 }, focus: 0.7, lift: 0.04, introStart: { azimuth: 35, polar: 65, distance: 3 }, hold: 0, zoom: 1.6 }

describe('framing per aspect ratio', () => {
  it('is the portrait column up to 0.6 and the landscape column from 1.4 on', () => {
    for (const aspect of [0.3, 390 / 844, 0.6]) expect(framing(aspect)).toMatchObject(PORTRAIT)
    for (const aspect of [1.4, 1280 / 720, 3]) expect(framing(aspect)).toMatchObject(LANDSCAPE)
  })

  it('blends every number linearly in between', () => {
    const mid = framing(1)
    expect(mid.end.azimuth).toBeCloseTo(20, 10)
    expect(mid.end.polar).toBeCloseTo(70, 10)
    expect(mid.end.distance).toBeCloseTo(1.525, 10)
    expect(mid.focus).toBeCloseTo(0.75, 10)
    expect(mid.introStart.distance).toBeCloseTo(3.8, 10)
    expect(framing(0.8).end.distance).toBeCloseTo(1.7 - 0.25 * 0.35, 10)
  })

  it('treats a canvas without a size as landscape', () => {
    for (const aspect of [0, Number.NaN]) expect(landscapeWeight(aspect, CAMERA.blendAspect)).toBe(1)
  })

  it('keeps the intro start and the end pose inside the orbit limits at every aspect', () => {
    const { limits } = CAMERA
    for (let aspect = 0.3; aspect < 2.5; aspect += 0.05) {
      const f = framing(aspect)
      for (const pose of [f.end, f.introStart]) {
        expect(pose.azimuth).toBeGreaterThanOrEqual(limits.azimuthMin)
        expect(pose.azimuth).toBeLessThanOrEqual(limits.azimuthMax)
        expect(pose.polar).toBeGreaterThanOrEqual(limits.polarMin)
        expect(pose.polar).toBeLessThanOrEqual(limits.polarMax)
        expect(pose.distance).toBeGreaterThanOrEqual(f.distanceMin - 1e-9)
        expect(pose.distance).toBeLessThanOrEqual(f.distanceMax + 1e-9)
      }
    }
  })
})

describe('orbit target', () => {
  const room = new Vector3(0.14, 0, 0.12)
  const tea = new Vector3(0, 0.081, 0.07)

  it('is mix(Orbit_Target, Steam_Tea, focus) plus lift upwards', () => {
    const t = orbitTargetInto(new Vector3(), room, tea, 0.7, 0.04)
    expect(t.x).toBeCloseTo(0.042, 10)
    expect(t.y).toBeCloseTo(0.0967, 10)
    expect(t.z).toBeCloseTo(0.085, 10)
  })

  it('is the room marker itself without focus and lift', () => {
    expect(orbitTargetInto(new Vector3(), room, tea, 0, 0).equals(room)).toBe(true)
  })
})

describe('intro timing', () => {
  it('eases cubically in and out', () => {
    expect(easeInOutCubic(-1)).toBe(0)
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625, 10)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(0.75)).toBeCloseTo(0.9375, 10)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(2)).toBe(1)
    let last = 0
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const e = easeInOutCubic(t)
      expect(e).toBeGreaterThanOrEqual(last)
      expect(e - last).toBeLessThan(0.031)
      last = e
    }
  })

  it('stays at the start through the loader fade and the hold, then runs over the zoom time', () => {
    expect(introProgress(0, 0.6, 0, 1.6)).toBe(0)
    expect(introProgress(0.6, 0.6, 0, 1.6)).toBe(0)
    expect(introProgress(1.4, 0.6, 0, 1.6)).toBeCloseTo(0.5, 10)
    expect(introProgress(2.2, 0.6, 0, 1.6)).toBeCloseTo(1, 10)
    expect(introProgress(9, 0.6, 0, 1.6)).toBe(1)
    expect(introProgress(1.2, 0.6, 0.8, 1.6)).toBe(0)
    expect(introProgress(0.7, 0.6, 0, 0)).toBe(1)
  })

  it('waits as long as the loader fade', () => {
    expect(CAMERA.intro.delay).toBe(0.6)
  })
})

describe('shouldPlayIntro', () => {
  it('plays on a normal visit', () => {
    expect(shouldPlayIntro('', false, false)).toBe(true)
    expect(shouldPlayIntro('?panel=0&time=evening', false, true)).toBe(true)
    expect(shouldPlayIntro('?intro=hold', false, true)).toBe(true)
  })

  it('does not play with reduced motion', () => {
    expect(shouldPlayIntro('', true, false)).toBe(false)
    expect(shouldPlayIntro('?intro=hold', true, true)).toBe(false)
  })

  it('is skipped in dev by ?intro=0 and by every ?cam= preset; production ignores both', () => {
    for (const search of ['?intro=0', '?cam=hero', '?cam=front', '?cam=top&panel=0']) {
      expect(shouldPlayIntro(search, false, true)).toBe(false)
      expect(shouldPlayIntro(search, false, false)).toBe(true)
    }
  })
})
