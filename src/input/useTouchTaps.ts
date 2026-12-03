import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { TOUCH } from '../config/look.ts'
import { applyTap, resolveTap } from './tapTargets.ts'
import { listenTouch } from './touchEvents.ts'

/** Whether the latest press anywhere on the page came from a finger. Written by `useTouchTaps`. */
let pressWasTouch = false

/** True inside a click that a finger produced: the mouse click handlers leave those to `useTouchTaps`. */
export function clickCameFromTouch(): boolean {
  return pressWasTouch
}

/**
 * Taps on the mug and the tea bags with a finger (slice 5.3): an own recogniser (one finger, hardly moved; never after a
 * pinch or a drag) and an own hit test with enlarged areas around the small props (`resolveTap`). No extra meshes, no
 * draw calls. Mouse clicks go through the r3f handlers as before.
 */
export function useTouchTaps(): void {
  const element = useThree((s) => s.gl.domElement)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    const remember = (e: PointerEvent) => {
      pressWasTouch = e.pointerType === 'touch'
    }
    window.addEventListener('pointerdown', remember, true)
    const disconnect = listenTouch(element, TOUCH.tapMaxDragPx, {
      tap(x, y) {
        const hit = resolveTap(scene, camera, element, x, y)
        if (hit) applyTap(hit.name)
      },
    })
    return () => {
      window.removeEventListener('pointerdown', remember, true)
      disconnect()
    }
  }, [element, scene, camera])
}
