import { describe, expect, it } from 'vitest'
import { TOUCH } from '../config/look.ts'
import { contains, distanceToRect, hitArea, nearestTarget } from './touchTargets.ts'

const { hitPaddingPx: PAD, minHitPx: MIN } = TOUCH

describe('hit area', () => {
  it('pads a large prop on every side', () => {
    expect(hitArea({ left: 100, top: 200, right: 180, bottom: 270 }, 12, 44)).toEqual({ left: 88, top: 188, right: 192, bottom: 282 })
  })

  it('makes a tiny prop at least the minimum size, around its centre', () => {
    expect(hitArea({ left: 100, top: 100, right: 110, bottom: 104 }, 2, 44)).toEqual({ left: 83, top: 80, right: 127, bottom: 124 })
  })

  it('is at least 44 x 44 for any prop with the touch values', () => {
    const area = hitArea({ left: 0, top: 0, right: 1, bottom: 1 }, PAD, MIN)
    expect(area.right - area.left).toBeGreaterThanOrEqual(44)
    expect(area.bottom - area.top).toBeGreaterThanOrEqual(44)
  })
})

describe('near miss', () => {
  // Two neighbours like the tea bags, 20 px wide and 4 px apart, and a big prop to their left.
  const targets = [
    { name: 'mug', rect: { left: 0, top: 0, right: 80, bottom: 70 } },
    { name: 'a', rect: { left: 100, top: 20, right: 120, bottom: 60 } },
    { name: 'b', rect: { left: 124, top: 20, right: 144, bottom: 60 } },
  ]
  const pick = (x: number, y: number) => nearestTarget(targets, x, y, PAD, MIN)?.name ?? null

  it('goes to the prop whose area holds the tap', () => {
    expect(pick(40, -10)).toBe('mug')
    expect(pick(134, 66)).toBe('b')
    expect(pick(40, -20)).toBeNull()
    expect(pick(400, 400)).toBeNull()
  })

  it('goes to the nearer prop where areas overlap', () => {
    expect(pick(121, 40)).toBe('a')
    expect(pick(123, 40)).toBe('b')
    expect(pick(88, 40)).toBe('mug')
    expect(pick(92, 40)).toBe('a')
  })

  it('keeps every prop its own rectangle', () => {
    for (const t of targets) {
      for (let x = t.rect.left; x <= t.rect.right; x += 1) {
        for (let y = t.rect.top; y <= t.rect.bottom; y += 5) expect(pick(x, y)).toBe(t.name)
      }
    }
  })

  it('breaks a tie between overlapping props by the nearer centre', () => {
    const over = [
      { name: 'left', rect: { left: 0, top: 0, right: 30, bottom: 10 } },
      { name: 'right', rect: { left: 20, top: 0, right: 50, bottom: 10 } },
    ]
    expect(nearestTarget(over, 22, 5, PAD, MIN)?.name).toBe('left')
    expect(nearestTarget(over, 28, 5, PAD, MIN)?.name).toBe('right')
  })

  it('measures to the edge of a rectangle', () => {
    expect(distanceToRect(targets[0]?.rect ?? { left: 0, top: 0, right: 0, bottom: 0 }, 83, 74)).toBe(5)
    expect(contains({ left: 0, top: 0, right: 1, bottom: 1 }, 1, 0)).toBe(true)
  })
})
