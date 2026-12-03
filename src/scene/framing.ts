import { MathUtils, Spherical, Vector3, type Camera } from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { CameraPose } from '../config/look.ts'

// Scratch object, module scope: nothing is allocated per call, so these helpers may run in `useFrame`.
const spherical = new Spherical()

/** Writes the world position for a spherical pose around `target` into `out`. */
export function poseToPosition(pose: CameraPose, target: Vector3, out: Vector3): Vector3 {
  spherical.set(pose.distance, MathUtils.degToRad(pose.polar), MathUtils.degToRad(pose.azimuth))
  return out.setFromSpherical(spherical).add(target)
}

/** Points the orbit controls at `target` (world) and moves the camera to `pose` around it. */
export function frameCamera(camera: Camera, controls: OrbitControls, target: Vector3, pose: CameraPose): void {
  controls.target.copy(target)
  poseToPosition(pose, target, camera.position)
  controls.update()
}

export interface AngleLimits {
  azimuthMin: number
  azimuthMax: number
  polarMin: number
  polarMax: number
}

/** Angle limits in degrees, distances in meters. The controls clamp the camera to them on their next `update`. */
export function applyOrbitLimits(controls: OrbitControls, angles: AngleLimits, distanceMin: number, distanceMax: number): void {
  controls.minAzimuthAngle = MathUtils.degToRad(angles.azimuthMin)
  controls.maxAzimuthAngle = MathUtils.degToRad(angles.azimuthMax)
  controls.minPolarAngle = MathUtils.degToRad(angles.polarMin)
  controls.maxPolarAngle = MathUtils.degToRad(angles.polarMax)
  controls.minDistance = distanceMin
  controls.maxDistance = distanceMax
}

/** No limits at all (dev views outside the orbit limits). */
export function removeOrbitLimits(controls: OrbitControls): void {
  controls.minAzimuthAngle = -Infinity
  controls.maxAzimuthAngle = Infinity
  controls.minPolarAngle = 0
  controls.maxPolarAngle = Math.PI
  controls.minDistance = 0
  controls.maxDistance = Infinity
}
