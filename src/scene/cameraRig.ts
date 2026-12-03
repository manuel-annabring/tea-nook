// The camera behaviour of slice 5.2 without React: the pose per screen format, the intro zoom, the interrupt and the
// resize rule. `CameraDirector` wires it to r3f and the DOM. After creation, nothing here allocates.

import { Vector3, type Camera } from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CAMERA, type CameraPose } from '../config/look.ts'
import { createFraming, easeInOutCubic, framingInto, introProgress, mixPoseInto, orbitTargetInto, type Framing } from '../lib/cameraFraming.ts'
import { applyOrbitLimits, frameCamera, removeOrbitLimits } from './framing.ts'

/**
 * `waiting`: at the intro start (loader, loader fade, hold). `running`: zooming. `done`: the zoom arrived.
 * `interrupted`: the user's input ended it. `skipped`: no intro (reduced motion, dev URLs).
 */
export type IntroPhase = 'waiting' | 'running' | 'done' | 'interrupted' | 'skipped'

export interface CameraRig {
  camera: Camera
  controls: OrbitControls
  /** World positions of the `Orbit_Target` and `Steam_Tea` markers. */
  room: Vector3
  tea: Vector3
  aspect: number
  framing: Framing
  phase: IntroPhase
  /** Intro clock, seconds since the scene became ready. */
  elapsed: number
  /** True while a dev view outside the orbit limits is shown: a resize must not clamp it. */
  limitsLifted: boolean
  /** Where the rig itself last put the camera and the target, to tell an untouched camera from a moved one. */
  autoPosition: Vector3
  autoTarget: Vector3
  /** Scratch. */
  pose: CameraPose
  target: Vector3
}

/** Below this distance (meters) the camera and target count as still where the rig put them. */
const UNTOUCHED = 1e-5

function introRunning(rig: CameraRig): boolean {
  return rig.phase === 'waiting' || rig.phase === 'running'
}

function place(rig: CameraRig, target: Vector3, pose: CameraPose): void {
  frameCamera(rig.camera, rig.controls, target, pose)
  rig.autoPosition.copy(rig.camera.position)
  rig.autoTarget.copy(rig.controls.target)
}

/** The default orbit target of the current format, written into `out`. */
export function endTargetInto(rig: CameraRig, out: Vector3): Vector3 {
  return orbitTargetInto(out, rig.room, rig.tea, rig.framing.focus, rig.framing.lift)
}

function placeEnd(rig: CameraRig): void {
  place(rig, endTargetInto(rig, rig.target), rig.framing.end)
}

/** The camera at eased intro progress `eased`: pose and target move together from the room view to the default view. */
function placeIntro(rig: CameraRig, eased: number): void {
  const { framing } = rig
  mixPoseInto(rig.pose, framing.introStart, framing.end, eased)
  orbitTargetInto(rig.target, rig.room, rig.tea, framing.focus * eased, framing.lift * eased)
  place(rig, rig.target, rig.pose)
}

/** Linear progress of the zoom, 0..1, at the current intro clock. */
export function currentProgress(rig: CameraRig): number {
  return introProgress(rig.elapsed, CAMERA.intro.delay, rig.framing.hold, rig.framing.zoom)
}

export function applyFormatLimits(rig: CameraRig): void {
  rig.limitsLifted = false
  applyOrbitLimits(rig.controls, CAMERA.limits, rig.framing.distanceMin, rig.framing.distanceMax)
}

export function liftLimits(rig: CameraRig): void {
  rig.limitsLifted = true
  removeOrbitLimits(rig.controls)
}

export function createCameraRig(camera: Camera, controls: OrbitControls, room: Vector3, tea: Vector3, aspect: number, playIntro: boolean): CameraRig {
  const rig: CameraRig = {
    camera,
    controls,
    room: room.clone(),
    tea: tea.clone(),
    aspect,
    framing: framingInto(createFraming(), aspect, CAMERA.formats, CAMERA.blendAspect),
    phase: playIntro ? 'waiting' : 'skipped',
    elapsed: 0,
    limitsLifted: false,
    autoPosition: new Vector3(),
    autoTarget: new Vector3(),
    pose: { azimuth: 0, polar: 0, distance: 0 },
    target: new Vector3(),
  }
  applyFormatLimits(rig)
  if (playIntro) placeIntro(rig, 0)
  else placeEnd(rig)
  return rig
}

/** Goes straight to the default view of the current format (`?cam=hero`). */
export function showEndPose(rig: CameraRig): void {
  rig.phase = 'skipped'
  rig.controls.enabled = true
  applyFormatLimits(rig)
  placeEnd(rig)
}

/** True once the loader fade is over (`CAMERA.intro.delay`): from then on the scene is visible and takes input. */
function uncovered(rig: CameraRig): boolean {
  return rig.elapsed >= CAMERA.intro.delay
}

/**
 * Per frame. While the loader covers the scene (not ready, or still fading out) the orbit controls are off (a drag on
 * the hidden canvas would leave damped motion behind); after that they are on and the rig moves the camera until the
 * zoom ends.
 */
export function tickCameraRig(rig: CameraRig, delta: number, ready: boolean): void {
  if (!introRunning(rig)) return
  if (ready) rig.elapsed += Math.min(delta, CAMERA.intro.maxDelta)
  rig.controls.enabled = ready && uncovered(rig)
  if (!ready) return
  const progress = currentProgress(rig)
  if (progress <= 0) return
  placeIntro(rig, easeInOutCubic(progress))
  rig.phase = progress >= 1 ? 'done' : 'running'
}

/**
 * User input: the intro ends and the camera (and its orbit target) stays exactly where it is. Ignored while the loader
 * still covers the scene, so an early tap cannot leave the visitor in the room view before the zoom was ever seen.
 */
export function interruptIntro(rig: CameraRig): void {
  if (!introRunning(rig) || !uncovered(rig)) return
  rig.phase = 'interrupted'
  rig.controls.enabled = true
}

/**
 * A new canvas aspect. A running intro continues on the new format's path. A camera the user never moved (default view,
 * intro finished or skipped) follows the new default view. Any other camera keeps its pose and target and is only clamped
 * into the new distance limits.
 */
export function resizeCameraRig(rig: CameraRig, aspect: number): void {
  if (aspect === rig.aspect) return
  const untouched =
    (rig.phase === 'done' || rig.phase === 'skipped') &&
    rig.camera.position.distanceTo(rig.autoPosition) < UNTOUCHED &&
    rig.controls.target.distanceTo(rig.autoTarget) < UNTOUCHED
  rig.aspect = aspect
  framingInto(rig.framing, aspect, CAMERA.formats, CAMERA.blendAspect)
  if (rig.limitsLifted) return
  applyFormatLimits(rig)
  if (introRunning(rig)) placeIntro(rig, easeInOutCubic(currentProgress(rig)))
  else if (untouched) placeEnd(rig)
  else rig.controls.update()
}
