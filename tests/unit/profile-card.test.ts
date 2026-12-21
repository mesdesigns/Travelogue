import { describe, expect, it } from 'vitest'
import { categoryShares } from '@/utils/travelStats'

describe('categoryShares', () => {
  it('is empty without stamps', () => expect(categoryShares([])).toEqual([]))
  it('rounds to whole percents that always add up to 100', () => {
    const s = categoryShares([{ category: 'food', count: 1 }, { category: 'culture', count: 1 }, { category: 'nature', count: 1 }])
    expect(s.map((x) => x.percent).reduce((a, b) => a + b, 0)).toBe(100)
    expect(s.every((x) => x.percent >= 33)).toBe(true)
  })
  it('keeps the most used tag first and never shows 0%', () => {
    const s = categoryShares([{ category: 'food', count: 200 }, { category: 'other', count: 1 }])
    expect(s[0]).toMatchObject({ category: 'food' })
    expect(s[1].percent).toBeGreaterThanOrEqual(1)
    expect(s[0].percent + s[1].percent).toBe(100)
  })
})
