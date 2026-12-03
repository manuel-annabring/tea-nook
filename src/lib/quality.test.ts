import { describe, expect, it } from 'vitest'
import { QUALITY, SHADOW } from '../config/look.ts'
import { selectQuality } from './quality.ts'

describe('quality tier', () => {
  it('is low on a coarse primary pointer and high else', () => {
    expect(selectQuality('', true, false)).toBe('low')
    expect(selectQuality('', false, false)).toBe('high')
  })

  it('can be forced in dev only', () => {
    expect(selectQuality('?quality=low', false, true)).toBe('low')
    expect(selectQuality('?panel=0&quality=high', true, true)).toBe('high')
    expect(selectQuality('?quality=medium', false, true)).toBe('high')
    expect(selectQuality('?quality=low', false, false)).toBe('high')
  })

  it('costs less in every respect in the low tier, with the same shadow map', () => {
    expect(QUALITY.low.dprMax).toBeLessThan(QUALITY.high.dprMax)
    expect(QUALITY.low.dprMax).toBeGreaterThanOrEqual(1)
    expect(QUALITY.low.dustCount).toBeLessThan(QUALITY.high.dustCount)
    expect([QUALITY.high.shadow, QUALITY.low.shadow]).toEqual(['live', 'static'])
    expect(SHADOW.mapSize).toBe(1024)
  })
})
