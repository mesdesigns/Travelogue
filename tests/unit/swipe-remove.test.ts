import { describe, expect, it } from 'vitest'
import { swipeAxis, shouldRemove, swipeOffset } from '@/composables/useSwipeRemove'

describe('swipe to delete', () => {
  it('only a clearly horizontal move counts as a swipe; a vertical one stays a scroll', () => {
    expect(swipeAxis(3, 2)).toBe('undecided')
    expect(swipeAxis(-14, 4)).toBe('x')
    expect(swipeAxis(5, -16)).toBe('y')
    expect(swipeAxis(-12, 11)).toBe('y') // diagonal: leave it to scrolling
  })
  it('follows the finger to the left, resists to the right', () => {
    expect(swipeOffset(-80, 300)).toBe(-80)
    expect(swipeOffset(-500, 300)).toBe(-300)
    expect(swipeOffset(60, 300)).toBeGreaterThan(0)
    expect(swipeOffset(60, 300)).toBeLessThan(20)
  })
  it('removes past about 40% of the width, or on a quick flick, never on a small or rightward drag', () => {
    expect(shouldRemove(-130, 600, 300)).toBe(true)
    expect(shouldRemove(-60, 600, 300)).toBe(false)
    expect(shouldRemove(-60, 60, 300)).toBe(true) // fast flick left
    expect(shouldRemove(-30, 20, 300)).toBe(false) // too short even if fast
    expect(shouldRemove(200, 100, 300)).toBe(false)
  })
})
