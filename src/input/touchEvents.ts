import { createTouchGesture } from '../lib/touchGesture.ts'

export interface TouchHandlers {
  /** The one finger of a single-finger gesture landed or moved, client pixels. */
  point?: (clientX: number, clientY: number) => void
  /** No single finger any more: it lifted, was cancelled, or a second one joined. */
  end?: () => void
  /** A single finger lifted without having dragged. */
  tap?: (clientX: number, clientY: number) => void
}

const CAPTURE = { capture: true } as const

/**
 * Follows the touch gestures that start on `element` (the canvas) and returns the disconnect function. Only
 * `pointerType === 'touch'` counts; mouse and pen keep their own handlers. Moves and lifts are heard on `window`,
 * because the orbit controls capture the pointer on an ancestor of the canvas, which then never sees them.
 */
export function listenTouch(element: HTMLElement, maxDrag: number, handlers: TouchHandlers): () => void {
  const gesture = createTouchGesture(maxDrag)
  const point = (e: PointerEvent) => {
    if (gesture.single()) handlers.point?.(e.clientX, e.clientY)
    else handlers.end?.()
  }
  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return
    gesture.down(e.pointerId, e.clientX, e.clientY, e.isPrimary)
    point(e)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !gesture.has(e.pointerId)) return
    gesture.move(e.pointerId, e.clientX, e.clientY)
    point(e)
  }
  const up = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !gesture.has(e.pointerId)) return
    const tapped = gesture.up(e.pointerId, e.clientX, e.clientY)
    handlers.end?.()
    if (tapped) handlers.tap?.(e.clientX, e.clientY)
  }
  const cancel = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !gesture.has(e.pointerId)) return
    gesture.cancel(e.pointerId)
    handlers.end?.()
  }
  element.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move, CAPTURE)
  window.addEventListener('pointerup', up, CAPTURE)
  window.addEventListener('pointercancel', cancel, CAPTURE)
  return () => {
    element.removeEventListener('pointerdown', down)
    window.removeEventListener('pointermove', move, CAPTURE)
    window.removeEventListener('pointerup', up, CAPTURE)
    window.removeEventListener('pointercancel', cancel, CAPTURE)
  }
}
