// One touch gesture, from the first finger landing to the last one lifting, as pure bookkeeping: is it still a single
// finger (which may push the steam), and was it a tap (one finger that barely moved)? `src/input/touchEvents.ts` feeds
// it with pointer events.

export interface TouchGesture {
  /** A finger landed. `primary` is true for the first finger of a new gesture; it clears anything left over. */
  down: (id: number, x: number, y: number, primary: boolean) => void
  move: (id: number, x: number, y: number) => void
  /** A finger lifted. True when that ended a tap. */
  up: (id: number, x: number, y: number) => boolean
  /** The browser took the finger away (system gesture, interruption). */
  cancel: (id: number) => void
  /** True for a finger that is down in this gesture. */
  has: (id: number) => boolean
  /** True while exactly one finger is down and no second one has joined since the first landed. */
  single: () => boolean
}

/** `maxDrag`: a finger that got farther than this from where it landed (pixels) is dragging, even if it comes back. */
export function createTouchGesture(maxDrag: number): TouchGesture {
  const down = new Map<number, { x: number; y: number }>()
  let several = false
  let dragged = false

  function track(id: number, x: number, y: number) {
    const start = down.get(id)
    if (start && Math.hypot(x - start.x, y - start.y) > maxDrag) dragged = true
  }

  return {
    down(id, x, y, primary) {
      if (primary) down.clear()
      if (down.size === 0) {
        several = false
        dragged = false
      } else several = true
      down.set(id, { x, y })
    },
    move: track,
    up(id, x, y) {
      if (!down.has(id)) return false
      track(id, x, y)
      down.delete(id)
      return down.size === 0 && !several && !dragged
    },
    cancel(id) {
      if (down.delete(id)) dragged = true
    },
    has: (id) => down.has(id),
    single: () => down.size === 1 && !several,
  }
}
