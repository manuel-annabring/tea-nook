import { describe, expect, it } from 'vitest'
import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CAMERA } from '../config/look.ts'
import { createCameraRig, interruptIntro, liftLimits, resizeCameraRig, showEndPose, tickCameraRig, type CameraRig } from './cameraRig.ts'

// The marker positions of the current model (only test numbers: the app reads them from the loaded model).
const ROOM = new Vector3(0.14, 0, 0.12)
const TEA = new Vector3(0, 0.081, 0.07)
const LANDSCAPE = 1280 / 720
const PORTRAIT = 390 / 844

function make(aspect: number, playIntro: boolean): CameraRig {
  const camera = new PerspectiveCamera(CAMERA.fov, aspect, CAMERA.near, CAMERA.far)
  const controls = new OrbitControls(camera, null)
  controls.enableDamping = true
  return createCameraRig(camera, controls, ROOM, TEA, aspect, playIntro)
}

function pose(rig: CameraRig) {
  const s = new Spherical().setFromVector3(rig.camera.position.clone().sub(rig.controls.target))
  return { azimuth: MathUtils.radToDeg(s.theta), polar: MathUtils.radToDeg(s.phi), distance: s.radius, target: rig.controls.target.toArray() }
}

function expectPose(rig: CameraRig, azimuth: number, polar: number, distance: number, target: [number, number, number]) {
  const p = pose(rig)
  expect(p.azimuth).toBeCloseTo(azimuth, 6)
  expect(p.polar).toBeCloseTo(polar, 6)
  expect(p.distance).toBeCloseTo(distance, 6)
  p.target.forEach((v, i) => expect(v).toBeCloseTo(target[i] as number, 6))
}

/** Frames of 1/60 s, with the controls updating after the rig as in the app. */
function run(rig: CameraRig, seconds: number, ready = true) {
  for (let i = 0; i < Math.round(seconds * 60); i += 1) {
    tickCameraRig(rig, 1 / 60, ready)
    rig.controls.update()
  }
}

const END_LANDSCAPE: [number, number, number] = [0.042, 0.0967, 0.085]
const END_PORTRAIT: [number, number, number] = [0.028, 0.1048, 0.08]

describe('camera rig: default view', () => {
  it('without an intro starts at the end pose of the format', () => {
    expectPose(make(LANDSCAPE, false), 22, 70, 1.35, END_LANDSCAPE)
    expectPose(make(PORTRAIT, false), 18, 70, 1.7, END_PORTRAIT)
  })

  it('sets the limits of the format', () => {
    const { controls } = make(PORTRAIT, false)
    expect([controls.minDistance, controls.maxDistance]).toEqual([1.7, 4.6])
    expect(MathUtils.radToDeg(controls.maxAzimuthAngle)).toBeCloseTo(40, 10)
    const wide = make(LANDSCAPE, false).controls
    expect([wide.minDistance, wide.maxDistance]).toEqual([1.35, 3.2])
  })
})

describe('camera rig: intro', () => {
  it('waits at the room view until the scene is ready, with the controls off', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 5, false)
    expect(rig.phase).toBe('waiting')
    expect(rig.controls.enabled).toBe(false)
    expectPose(rig, 35, 65, 3, [0.14, 0, 0.12])
  })

  it('holds during the loader fade, is half way at 1.4 s and arrives at 2.2 s', () => {
    const rig = make(PORTRAIT, true)
    run(rig, 0.6)
    expectPose(rig, 35, 65, 4.6, [0.14, 0, 0.12])
    run(rig, 0.8)
    expect(rig.phase).toBe('running')
    expectPose(rig, 26.5, 67.5, 3.15, [(0.14 + 0.028) / 2, 0.1048 / 2, 0.1])
    run(rig, 0.85)
    expect(rig.phase).toBe('done')
    expectPose(rig, 18, 70, 1.7, END_PORTRAIT)
  })

  it('does not jump through the zoom on one long frame', () => {
    const rig = make(LANDSCAPE, true)
    tickCameraRig(rig, 30, true)
    expect(rig.elapsed).toBe(CAMERA.intro.maxDelta)
    expect(rig.phase).toBe('waiting')
  })

  it('interrupted, stays exactly where it is', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 1.2)
    const before = pose(rig)
    interruptIntro(rig)
    expect(rig.phase).toBe('interrupted')
    run(rig, 3)
    const after = pose(rig)
    expect(after.azimuth).toBeCloseTo(before.azimuth, 9)
    expect(after.polar).toBeCloseTo(before.polar, 9)
    expect(after.distance).toBeCloseTo(before.distance, 9)
    expect(after.target).toEqual(before.target)
  })

  it('ignores input while the loader is still fading, and the zoom runs as usual', () => {
    const rig = make(PORTRAIT, true)
    run(rig, 0.1)
    expect(rig.controls.enabled).toBe(false)
    interruptIntro(rig)
    expect(rig.phase).toBe('waiting')
    run(rig, 3)
    expect(rig.phase).toBe('done')
    expect(rig.controls.enabled).toBe(true)
    expectPose(rig, 18, 70, 1.7, END_PORTRAIT)
  })

  it('an interrupt after the end changes nothing', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 2.3)
    interruptIntro(rig)
    expect(rig.phase).toBe('done')
  })
})

describe('camera rig: resize', () => {
  it('an untouched camera follows the default view of the new format, and back', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 2.3)
    resizeCameraRig(rig, PORTRAIT)
    expectPose(rig, 18, 70, 1.7, END_PORTRAIT)
    resizeCameraRig(rig, 1)
    expectPose(rig, 20, 70, 1.525, [0.035, 0.10075, 0.0825])
    resizeCameraRig(rig, LANDSCAPE)
    expectPose(rig, 22, 70, 1.35, END_LANDSCAPE)
  })

  it('a moved camera keeps its angles and target and is clamped into the new distances', () => {
    const rig = make(PORTRAIT, false)
    rig.camera.position.sub(rig.controls.target).setLength(4.4).add(rig.controls.target)
    rig.controls.update()
    resizeCameraRig(rig, LANDSCAPE)
    expectPose(rig, 18, 70, 3.2, END_PORTRAIT)
  })

  it('an interrupted camera does not follow, even without a move', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 1.4)
    interruptIntro(rig)
    const before = pose(rig)
    resizeCameraRig(rig, PORTRAIT)
    const after = pose(rig)
    expect(after.distance).toBeCloseTo(before.distance, 9)
    expect(after.azimuth).toBeCloseTo(before.azimuth, 9)
    expect(after.target).toEqual(before.target)
  })

  it('a running intro continues on the path of the new format', () => {
    const rig = make(LANDSCAPE, true)
    run(rig, 1.4)
    resizeCameraRig(rig, PORTRAIT)
    expectPose(rig, 26.5, 67.5, 3.15, [0.084, 0.0524, 0.1])
    run(rig, 0.85)
    expectPose(rig, 18, 70, 1.7, END_PORTRAIT)
  })

  it('leaves a dev view with lifted limits alone', () => {
    const rig = make(LANDSCAPE, false)
    liftLimits(rig)
    rig.camera.position.set(5, 0, 0)
    rig.controls.update()
    const before = rig.camera.position.clone()
    resizeCameraRig(rig, PORTRAIT)
    expect(rig.camera.position.distanceTo(before)).toBeLessThan(1e-9)
    showEndPose(rig)
    expectPose(rig, 18, 70, 1.7, END_PORTRAIT)
  })
})
