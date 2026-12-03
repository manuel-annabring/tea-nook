import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Vector3 } from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { shouldPlayIntro } from '../lib/cameraFraming.ts'
import { REDUCED_MOTION_QUERY } from '../lib/reducedMotion.ts'
import { useStore } from '../store/useStore.ts'
import { cameraLive } from './cameraLive.ts'
import { createCameraRig, interruptIntro, resizeCameraRig, tickCameraRig, type CameraRig } from './cameraRig.ts'

/** Contract names of the two markers the default orbit target is derived from (SPEC section 5). */
const ROOM_MARKER = 'Orbit_Target'
const TEA_MARKER = 'Steam_Tea'

/** Before drei's `controls.update()` (priority -1), so the pose written here is the one drawn in this frame. */
const PRIORITY = -2

/** Input that ends the intro. On `window` in the capture phase: it runs before the orbit controls see the same event. */
const INTERRUPTS = ['pointerdown', 'wheel', 'keydown'] as const
const LISTENER = { capture: true, passive: true } as const

/**
 * Owns the camera (slice 5.2): frames the default view of the screen format, plays the intro zoom after the loader,
 * ends it on the first pointer press, wheel or key press, applies the orbit limits and keeps the pose valid on resize.
 * Mount it after `Nook` in the same Suspense boundary: it reads the markers from the loaded model. The input still does
 * its normal job (a press on the mug changes the tea, a press on a switch toggles it, a wheel step zooms).
 */
export function CameraDirector() {
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const get = useThree((s) => s.get)
  const controls = useThree((s) => s.controls) as OrbitControls | null
  const aspect = useThree((s) => s.size.width / s.size.height)
  const rig = useRef<CameraRig | null>(null)

  useLayoutEffect(() => {
    if (!controls) return
    const room = scene.getObjectByName(ROOM_MARKER)
    const tea = scene.getObjectByName(TEA_MARKER)
    if (!room || !tea) throw new Error(`${room ? TEA_MARKER : ROOM_MARKER} is missing from the model (SPEC.md section 5)`)
    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches
    const play = shouldPlayIntro(window.location.search, reducedMotion, import.meta.env.DEV)
    if (import.meta.env.DEV) cameraLive.hold = new URLSearchParams(window.location.search).get('intro') === 'hold'
    const { size } = get()
    const created = createCameraRig(camera, controls, room.getWorldPosition(new Vector3()), tea.getWorldPosition(new Vector3()), size.width / size.height, play)
    rig.current = created
    cameraLive.rig = created
    return () => {
      rig.current = null
      cameraLive.rig = null
    }
  }, [camera, scene, get, controls])

  useLayoutEffect(() => {
    if (rig.current) resizeCameraRig(rig.current, aspect)
  }, [aspect])

  useEffect(() => {
    const interrupt = () => {
      // Under the loader there is nothing to interrupt yet (the rig also ignores input during its fade).
      if (rig.current && useStore.getState().sceneReady) interruptIntro(rig.current)
    }
    for (const type of INTERRUPTS) window.addEventListener(type, interrupt, LISTENER)
    return () => {
      for (const type of INTERRUPTS) window.removeEventListener(type, interrupt, LISTENER)
    }
  }, [])

  useFrame((_, delta) => {
    if (!rig.current) return
    const frozen = import.meta.env.DEV && cameraLive.hold && !cameraLive.stepping
    tickCameraRig(rig.current, frozen ? 0 : delta, useStore.getState().sceneReady)
  }, PRIORITY)

  return null
}
