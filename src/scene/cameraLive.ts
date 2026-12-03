// The one camera rig of the scene, for the dev hooks (like `timeOfDayLive`). Written by `CameraDirector`.

import type { CameraRig } from './cameraRig.ts'

export const cameraLive: {
  rig: CameraRig | null
  /** Dev only: `?intro=hold` freezes the intro clock, so only `__nook.step` advances it. */
  hold: boolean
  /** Dev only: true while `__nook.step` runs the frame callbacks. */
  stepping: boolean
} = { rig: null, hold: false, stepping: false }
