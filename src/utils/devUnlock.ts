// The hidden way into developer mode, like the build number on a phone: tap the version in About seven times in a row.
// Taps more than 2 seconds apart start over. From the 4th tap on the person is told how many are left.
export const UNLOCK_TAPS = 7
export const HINT_FROM = 4
export const TAP_GAP_MS = 2000

export type TapResult = { state: 'counting'; left: number; hint: boolean } | { state: 'unlocked' }

export function createTapCounter(now: () => number = Date.now) {
  let count = 0
  let last = 0
  return {
    tap(): TapResult {
      const t = now()
      count = t - last > TAP_GAP_MS ? 1 : count + 1
      last = t
      if (count >= UNLOCK_TAPS) { count = 0; return { state: 'unlocked' } }
      return { state: 'counting', left: UNLOCK_TAPS - count, hint: count >= HINT_FROM }
    },
    reset() { count = 0; last = 0 },
  }
}
