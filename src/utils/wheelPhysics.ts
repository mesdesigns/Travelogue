// Pure physics for the trip wheel. Position is a float "card index" (0 = first trip); velocity is cards per second.

export interface SpringState { x: number; v: number }
export interface SpringOpts { stiffness: number; damping: number }

/** M3E-style spatial spring: softly under-damped (zeta 0.8): glides in, settles in ~500ms with barely any overshoot. */
export const SPRING: SpringOpts = { stiffness: 170, damping: 2 * 0.8 * Math.sqrt(170) }

/** Advance a damped spring towards `target` by `dt` seconds (semi-implicit Euler, substepped so large frames stay stable). */
export function stepSpring(s: SpringState, target: number, dt: number, o: SpringOpts = SPRING): SpringState {
  let { x, v } = s
  const n = Math.max(1, Math.ceil(dt / 0.004))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    const a = -o.stiffness * (x - target) - o.damping * v
    v += a * h
    x += v * h
  }
  return { x, v }
}

export const isSettled = (s: SpringState, target: number, eps = 0.0015): boolean =>
  Math.abs(s.x - target) < eps && Math.abs(s.v) < eps * 20

/** Dragging past the first/last card gets harder the further you go, and never exceeds ~0.6 of a card. */
export function rubberBand(pos: number, min: number, max: number, dim = 0.6): number {
  if (pos < min) return min - dim * (1 - Math.exp((pos - min) / dim))
  if (pos > max) return max + dim * (1 - Math.exp(-(pos - max) / dim))
  return pos
}

export const clampIndex = (i: number, n: number): number => Math.min(Math.max(0, n - 1), Math.max(0, Math.round(i)))
export const nearestIndex = (pos: number, n: number): number => clampIndex(pos, n)

/** Where a release at `pos` with velocity `v` (cards/s) should come to rest: inertia projection, capped to `maxSkip` cards. */
export function flingTarget(pos: number, v: number, n: number, maxSkip = 4, friction = 0.18): number {
  const projected = pos + v * friction
  const capped = Math.min(pos + maxSkip, Math.max(pos - maxSkip, projected))
  return clampIndex(capped, n)
}

/** Velocity (cards/s) over the last `windowMs` of (time, position) samples. */
export class VelocityTracker {
  private s: Array<[number, number]> = []
  constructor(private windowMs = 100) {}
  add(t: number, pos: number) {
    this.s.push([t, pos])
    while (this.s.length > 2 && t - this.s[0][0] > this.windowMs) this.s.shift()
  }
  velocity(): number {
    if (this.s.length < 2) return 0
    const [t0, p0] = this.s[0]
    const [t1, p1] = this.s[this.s.length - 1]
    return t1 > t0 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0
  }
  reset() { this.s = [] }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Piecewise-linear lookup of `table[distance]` for a float distance (clamps at the last entry). */
export function interp(table: readonly number[], d: number): number {
  if (d <= 0) return table[0]
  if (d >= table.length - 1) return table[table.length - 1]
  const i = Math.floor(d)
  return lerp(table[i], table[i + 1], d - i)
}

/** Visual state of a card that is `d = index - pos` cards away from the center. Resting frames match the Figma rings. */
export const OFFSETS = [0, 104, 203, 302] as const
export const SCALE = [1, 0.88, 0.76, 0.64] as const
export const OPACITY = [1, 0.7, 0.4, 0] as const
export function cardVisual(d: number) {
  const ad = Math.abs(d)
  return {
    y: Math.sign(d) * interp(OFFSETS, ad),
    rotate: -Math.max(-2, Math.min(2, d)) * 6,
    scale: interp(SCALE, ad),
    opacity: interp(OPACITY, ad),
    shadow: Math.max(0, 1 - ad), // 1 at the center -> 0 one card away
    z: 100 - Math.round(ad * 10),
    interactive: ad < 2.5,
  }
}

/** Desktop Home coverflow: visual state of a cover that is `d = index - pos` covers from the center (x/z in px, angle in degrees). */
const COVER_X = [0, 262, 392, 482, 540] as const
const COVER_Z = [0, -150, -230, -290, -330] as const
const COVER_ROT = [0, 46, 52, 54, 54] as const
const COVER_OPACITY = [1, 1, 1, 0.5, 0] as const // solid up close (translucent covers would show the ones behind them), fading out at the far end
export function coverVisual(d: number) {
  const ad = Math.abs(d)
  const s = Math.sign(d)
  return {
    x: s * interp(COVER_X, ad),
    z: interp(COVER_Z, ad),
    rotateY: 0 - s * interp(COVER_ROT, ad), // the covers turn their faces towards the middle
    opacity: interp(COVER_OPACITY, ad),
    shadow: Math.max(0, 1 - ad),
    zIndex: 100 - Math.round(ad * 10),
    visible: ad < 3.6,
    interactive: ad < 2.6,
  }
}

/** Desktop day dial: days sit on an arc (convex up). `d = index - pos` days from the top; the center day is the biggest. */
export const DIAL_RADIUS = 520
export const DIAL_STEP_DEG = 7
const DIAL_SCALE = [1.18, 1, 0.9, 0.8, 0.7, 0.6] as const
const DIAL_OPACITY = [1, 0.9, 0.7, 0.45, 0.2, 0] as const
export function dialVisual(d: number, radius = DIAL_RADIUS, stepDeg = DIAL_STEP_DEG) {
  const ad = Math.abs(d)
  const a = d * stepDeg
  const rad = (a * Math.PI) / 180
  return {
    x: radius * Math.sin(rad),
    y: radius * (1 - Math.cos(rad)),
    rotate: a,
    scale: interp(DIAL_SCALE, ad),
    opacity: interp(DIAL_OPACITY, ad),
    visible: ad < 4.9,
    interactive: ad < 4.5,
  }
}
