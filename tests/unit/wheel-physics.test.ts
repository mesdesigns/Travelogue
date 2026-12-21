import { describe, expect, it } from 'vitest'
import { cardVisual, clampIndex, coverVisual, dialVisual, flingTarget, interp, isSettled, nearestIndex, rubberBand, stepSpring, VelocityTracker } from '@/utils/wheelPhysics'

function simulate(from: number, to: number, v0 = 0) {
  let s = { x: from, v: v0 }, t = 0, peak = from
  while (t < 3 && !isSettled(s, to)) { s = stepSpring(s, to, 1 / 60); t += 1 / 60; peak = Math.max(peak, s.x) }
  return { s, t, peak }
}

describe('spring', () => {
  it('settles on the target within ~0.6s with at most a tiny overshoot', () => {
    const { s, t, peak } = simulate(0, 1)
    expect(s.x).toBeCloseTo(1, 2)
    expect(t).toBeLessThan(0.9)
    expect(peak).toBeLessThan(1.03)
  })
  it('keeps momentum: an initial velocity reaches the target sooner', () => {
    const reach = (v0: number) => { let s = { x: 0, v: v0 }, t = 0; while (s.x < 0.95 && t < 3) { s = stepSpring(s, 1, 1 / 120); t += 1 / 120 } return t }
    expect(reach(8)).toBeLessThan(reach(0))
  })
  it('is stable for a long frame (dt 0.1s)', () => {
    let s = { x: 0, v: 0 }
    for (let i = 0; i < 20; i++) s = stepSpring(s, 3, 0.1)
    expect(s.x).toBeCloseTo(3, 2)
  })
})

describe('rubber band', () => {
  it('is the identity inside the range', () => { expect(rubberBand(1.3, 0, 4)).toBe(1.3) })
  it('resists beyond the ends and never exceeds 0.6 of a card', () => {
    const a = rubberBand(-0.5, 0, 4), b = rubberBand(-5, 0, 4), c = rubberBand(4.5, 0, 4)
    expect(a).toBeLessThan(0); expect(a).toBeGreaterThan(-0.5)
    expect(b).toBeGreaterThan(-0.6); expect(c).toBeLessThan(4.6); expect(c).toBeGreaterThan(4)
  })
})

describe('snapping and fling', () => {
  it('rounds and clamps', () => {
    expect(nearestIndex(1.4, 5)).toBe(1); expect(nearestIndex(1.6, 5)).toBe(2)
    expect(nearestIndex(-3, 5)).toBe(0); expect(nearestIndex(99, 5)).toBe(4)
    expect(clampIndex(3, 0)).toBe(0)
  })
  it('a slow release snaps to the nearest card', () => { expect(flingTarget(1.3, 0.2, 8)).toBe(1) })
  it('a fast flick skips cards but never more than the cap', () => {
    expect(flingTarget(1, 10, 20)).toBeGreaterThan(2)
    expect(flingTarget(1, 500, 20)).toBe(5)
    expect(flingTarget(5, -500, 20)).toBe(1)
  })
  it('never leaves the list', () => { expect(flingTarget(3, 50, 5)).toBe(4); expect(flingTarget(1, -50, 5)).toBe(0) })
})

describe('velocity tracker', () => {
  it('measures cards per second over the recent window', () => {
    const v = new VelocityTracker(100)
    v.add(0, 0); v.add(50, 0.25); v.add(100, 0.5)
    expect(v.velocity()).toBeCloseTo(5, 1)
  })
  it('ignores old samples and handles too few samples', () => {
    const v = new VelocityTracker(100)
    expect(v.velocity()).toBe(0)
    v.add(0, 0); v.add(500, 3); v.add(550, 3); v.add(600, 3)
    expect(v.velocity()).toBeCloseTo(0, 1)
  })
})

describe('card visuals', () => {
  it('resting frames match the Figma rings', () => {
    expect(cardVisual(0)).toMatchObject({ y: 0, rotate: -0, scale: 1, opacity: 1, shadow: 1 })
    expect(cardVisual(1)).toMatchObject({ y: 104, rotate: -6, scale: 0.88, opacity: 0.7 })
    expect(cardVisual(-2)).toMatchObject({ y: -203, rotate: 12, scale: 0.76, opacity: 0.4 })
    expect(cardVisual(3).opacity).toBe(0)
  })
  it('is continuous between rings (no jumps mid-drag)', () => {
    const a = cardVisual(0.99), b = cardVisual(1.01)
    expect(Math.abs(a.y - b.y)).toBeLessThan(3); expect(Math.abs(a.opacity - b.opacity)).toBeLessThan(0.02)
  })
  it('interpolates tables', () => { expect(interp([0, 10, 20], 0.5)).toBe(5); expect(interp([0, 10, 20], 9)).toBe(20) })
})

describe('desktop coverflow', () => {
  it('the middle cover is flat, full size, in front', () => {
    const v = coverVisual(0)
    expect(v).toMatchObject({ x: 0, z: 0, rotateY: 0, opacity: 1, zIndex: 100 })
  })
  it('covers turn their faces towards the middle, mirrored left and right', () => {
    const l = coverVisual(-1), r = coverVisual(1)
    expect(l.x).toBe(-r.x)
    expect(l.rotateY).toBeGreaterThan(0)
    expect(r.rotateY).toBe(-l.rotateY)
    expect(r.z).toBeLessThan(0) // behind the middle one
  })
  it('moves continuously and fades out with distance', () => {
    let prevX = 0, prevO = 1
    for (let d = 0.1; d <= 4; d += 0.1) {
      const v = coverVisual(d)
      expect(v.x).toBeGreaterThanOrEqual(prevX)
      expect(v.opacity).toBeLessThanOrEqual(prevO)
      prevX = v.x; prevO = v.opacity
    }
    expect(coverVisual(4).opacity).toBe(0)
    expect(coverVisual(4).visible).toBe(false)
    expect(coverVisual(3).visible).toBe(true)
  })
})

describe('desktop day dial', () => {
  it('the middle day sits on top of the ring, biggest and not tilted', () => {
    const v = dialVisual(0)
    expect(v).toMatchObject({ x: 0, y: 0, rotate: 0, opacity: 1 })
    expect(v.scale).toBeGreaterThan(dialVisual(1).scale)
  })
  it('days sit on a circle: the further away, the lower, the more tilted and the fainter', () => {
    const a = dialVisual(1), b = dialVisual(-1), c = dialVisual(3)
    expect(a.x).toBeCloseTo(-b.x, 6)
    expect(a.y).toBeCloseTo(b.y, 6)
    expect(a.rotate).toBe(-b.rotate)
    expect(a.y).toBeGreaterThan(0)
    expect(c.y).toBeGreaterThan(a.y)
    expect(c.opacity).toBeLessThan(a.opacity)
    expect(Math.hypot(c.x, 520 - c.y)).toBeCloseTo(520, 4) // on the ring of radius 520 around (0, 520)
  })
  it('days far from the middle are not shown or clickable', () => {
    expect(dialVisual(5).visible).toBe(false)
    expect(dialVisual(5).interactive).toBe(false)
    expect(dialVisual(2).interactive).toBe(true)
  })
})
