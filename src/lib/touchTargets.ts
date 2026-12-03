// The enlarged hit areas of touch, as pure screen maths (CSS pixels). Each tappable prop has the screen rectangle of what
// is there and, around it, its hit area. A tap that hits no prop itself goes to the prop whose area holds it; where areas
// overlap, to the prop whose own rectangle is nearest (then whose centre is nearest), so no area can take a tap away from
// a neighbour that the finger is closer to.

export interface ScreenRect {
  left: number
  top: number
  right: number
  bottom: number
}

/** `rect` grown by `padding` on every side, then widened and heightened around its centre to at least `minSize`. */
export function hitArea(rect: Readonly<ScreenRect>, padding: number, minSize: number): ScreenRect {
  const halfWidth = Math.max(minSize, rect.right - rect.left + 2 * padding) / 2
  const halfHeight = Math.max(minSize, rect.bottom - rect.top + 2 * padding) / 2
  const x = (rect.left + rect.right) / 2
  const y = (rect.top + rect.bottom) / 2
  return { left: x - halfWidth, top: y - halfHeight, right: x + halfWidth, bottom: y + halfHeight }
}

export function contains(rect: Readonly<ScreenRect>, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

/** 0 inside the rectangle, else the distance to its nearest point. */
export function distanceToRect(rect: Readonly<ScreenRect>, x: number, y: number): number {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom))
}

function distanceToCentre(rect: Readonly<ScreenRect>, x: number, y: number): number {
  return Math.hypot(x - (rect.left + rect.right) / 2, y - (rect.top + rect.bottom) / 2)
}

/** The prop a near miss at (x, y) goes to, or null outside every hit area. `rect` is the prop itself, not its area. */
export function nearestTarget<T extends { rect: ScreenRect }>(targets: readonly T[], x: number, y: number, padding: number, minSize: number): T | null {
  let best: T | null = null
  let bestEdge = Infinity
  let bestCentre = Infinity
  for (const target of targets) {
    if (!contains(hitArea(target.rect, padding, minSize), x, y)) continue
    const edge = distanceToRect(target.rect, x, y)
    const centre = distanceToCentre(target.rect, x, y)
    if (edge < bestEdge || (edge === bestEdge && centre < bestCentre)) {
      best = target
      bestEdge = edge
      bestCentre = centre
    }
  }
  return best
}
