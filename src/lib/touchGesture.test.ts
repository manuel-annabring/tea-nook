import { describe, expect, it } from 'vitest'
import { createTouchGesture } from './touchGesture.ts'

describe('touch gesture', () => {
  it('is a tap when one finger lifts close to where it landed', () => {
    const g = createTouchGesture(10)
    g.down(1, 100, 100, true)
    expect(g.single()).toBe(true)
    g.move(1, 106, 105)
    expect(g.up(1, 107, 104)).toBe(true)
    expect(g.single()).toBe(false)
  })

  it('is not a tap after a drag, even one that comes back', () => {
    const g = createTouchGesture(10)
    g.down(1, 100, 100, true)
    g.move(1, 140, 100)
    expect(g.single()).toBe(true)
    expect(g.up(1, 100, 100)).toBe(false)
  })

  it('counts a long jump that only the lift reports', () => {
    const g = createTouchGesture(10)
    g.down(1, 100, 100, true)
    expect(g.up(1, 100, 111)).toBe(false)
  })

  it('is neither single nor a tap once a second finger joins, until all fingers are up', () => {
    const g = createTouchGesture(10)
    g.down(1, 100, 100, true)
    g.down(2, 200, 100, false)
    expect(g.single()).toBe(false)
    expect(g.up(2, 200, 100)).toBe(false)
    expect(g.single()).toBe(false)
    expect(g.up(1, 100, 100)).toBe(false)
    g.down(3, 100, 100, true)
    expect(g.up(3, 100, 100)).toBe(true)
  })

  it('forgets cancelled and leftover fingers', () => {
    const g = createTouchGesture(10)
    g.down(1, 0, 0, true)
    g.cancel(1)
    expect(g.has(1)).toBe(false)
    expect(g.up(1, 0, 0)).toBe(false)
    // A finger whose lift never arrived does not spoil the next gesture.
    g.down(2, 0, 0, true)
    g.down(3, 50, 50, true)
    expect(g.has(2)).toBe(false)
    expect(g.up(3, 50, 50)).toBe(true)
  })

  it('ignores fingers it never saw landing', () => {
    const g = createTouchGesture(10)
    expect(g.up(9, 0, 0)).toBe(false)
    g.cancel(9)
    g.down(1, 0, 0, true)
    expect(g.up(1, 0, 0)).toBe(true)
  })
})
