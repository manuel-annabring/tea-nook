// Pure camera maths of slice 5.2: which framing an aspect ratio gets, where the orbit target lies and where the intro
// zoom is at a given time. The values come from `CAMERA` in `src/config/look.ts`; nothing here allocates once the
// output objects exist, so it can run in `useFrame`.

import type { Vector3 } from 'three'
import type { CameraFormat, CameraPose } from '../config/look.ts'

export interface FormatTable {
  portrait: CameraFormat
  landscape: CameraFormat
}

/** Aspect ratios (width / height) at which the pure portrait and the pure landscape column start. */
export interface BlendAspect {
  portrait: number
  landscape: number
}

/** A `CameraFormat` that can be written into. */
export interface Framing {
  end: CameraPose
  focus: number
  lift: number
  introStart: CameraPose
  hold: number
  zoom: number
  distanceMin: number
  distanceMax: number
}

export function createFraming(): Framing {
  return {
    end: { azimuth: 0, polar: 0, distance: 0 },
    focus: 0,
    lift: 0,
    introStart: { azimuth: 0, polar: 0, distance: 0 },
    hold: 0,
    zoom: 0,
    distanceMin: 0,
    distanceMax: 0,
  }
}

/** Weighted so that the ends are exact: `mix(a, b, 0) === a` and `mix(a, b, 1) === b`. */
function mix(a: number, b: number, t: number): number {
  return a * (1 - t) + b * t
}

/**
 * 0 = portrait column, 1 = landscape column, linear in between. An aspect that is not a positive number (a canvas
 * without a size yet) counts as landscape.
 */
export function landscapeWeight(aspect: number, blend: BlendAspect): number {
  if (!(aspect > 0)) return 1
  return Math.min(1, Math.max(0, (aspect - blend.portrait) / (blend.landscape - blend.portrait)))
}

export function mixPoseInto(out: CameraPose, from: CameraPose, to: CameraPose, t: number): CameraPose {
  out.azimuth = mix(from.azimuth, to.azimuth, t)
  out.polar = mix(from.polar, to.polar, t)
  out.distance = mix(from.distance, to.distance, t)
  return out
}

/** The framing for one aspect ratio, written into `out`. */
export function framingInto(out: Framing, aspect: number, formats: FormatTable, blend: BlendAspect): Framing {
  const w = landscapeWeight(aspect, blend)
  const { portrait: p, landscape: l } = formats
  mixPoseInto(out.end, p.end, l.end, w)
  mixPoseInto(out.introStart, p.introStart, l.introStart, w)
  out.focus = mix(p.focus, l.focus, w)
  out.lift = mix(p.lift, l.lift, w)
  out.hold = mix(p.hold, l.hold, w)
  out.zoom = mix(p.zoom, l.zoom, w)
  out.distanceMin = mix(p.distanceMin, l.distanceMin, w)
  out.distanceMax = mix(p.distanceMax, l.distanceMax, w)
  return out
}

/** Cubic ease-in-out on 0..1, clamped outside: slow start, fast middle, slow arrival. */
export function easeInOutCubic(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/**
 * Linear progress of the zoom (0..1) `elapsed` seconds after the scene became ready: 0 through the `delay` (the loader
 * fade) and the `hold`, then rising over `zoom` seconds.
 */
export function introProgress(elapsed: number, delay: number, hold: number, zoom: number): number {
  const t = elapsed - delay - hold
  if (t <= 0) return 0
  return zoom > 0 ? Math.min(1, t / zoom) : 1
}

/**
 * The orbit target `mix(room, tea, focus)` plus `lift` meters upwards, written into `out`. `room` is the world position
 * of the `Orbit_Target` marker, `tea` the one of `Steam_Tea`. `focus` 0 and `lift` 0 give the room view of the intro start.
 */
export function orbitTargetInto(out: Vector3, room: Vector3, tea: Vector3, focus: number, lift: number): Vector3 {
  out.set(mix(room.x, tea.x, focus), mix(room.y, tea.y, focus) + lift, mix(room.z, tea.z, focus))
  return out
}

/**
 * Whether the page opens with the intro: not with `prefers-reduced-motion`, and in dev not with `?intro=0` or any
 * `?cam=` preset. `search` is `location.search`.
 */
export function shouldPlayIntro(search: string, reducedMotion: boolean, dev: boolean): boolean {
  if (reducedMotion) return false
  if (!dev) return true
  const params = new URLSearchParams(search)
  return params.get('intro') !== '0' && !params.has('cam')
}
