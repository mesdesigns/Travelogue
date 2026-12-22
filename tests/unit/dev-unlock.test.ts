import { describe, it, expect } from 'vitest'
import { createTapCounter, UNLOCK_TAPS } from '@/utils/devUnlock'

function counter() {
  let t = 1_000_000
  const c = createTapCounter(() => t)
  return { tap: (gap = 300) => { t += gap; return c.tap() } }
}

describe('developer mode unlock taps', () => {
  it('unlocks on the 7th quick tap, silently before the 4th', () => {
    const c = counter()
    const results = Array.from({ length: UNLOCK_TAPS }, () => c.tap())
    expect(results.slice(0, 3).every((r) => r.state === 'counting' && !r.hint)).toBe(true)
    expect(results[3]).toEqual({ state: 'counting', left: 3, hint: true })
    expect(results[5]).toEqual({ state: 'counting', left: 1, hint: true })
    expect(results[6]).toEqual({ state: 'unlocked' })
  })
  it('starts over after a pause', () => {
    const c = counter()
    for (let i = 0; i < 6; i++) c.tap()
    expect(c.tap(2500)).toEqual({ state: 'counting', left: 6, hint: false })
  })
  it('counts again after unlocking', () => {
    const c = counter()
    for (let i = 0; i < UNLOCK_TAPS; i++) c.tap()
    expect(c.tap()).toEqual({ state: 'counting', left: 6, hint: false })
  })
})
