import { describe, it, expect } from 'vitest'
import { CHANGELOG } from '@/utils/changelog'
import { APP_VERSION } from '@/utils/appInfo'
import pkg from '../../package.json'

describe('changelog', () => {
  it('newest entry matches the app version and package.json', () => {
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
    expect(APP_VERSION).toBe(pkg.version)
  })
  it('has unique versions, valid dates, newest first, and non-empty changes', () => {
    expect(new Set(CHANGELOG.map((e) => e.version)).size).toBe(CHANGELOG.length)
    for (const e of CHANGELOG) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(e.changes.length).toBeGreaterThan(0)
    }
    const dates = CHANGELOG.map((e) => e.date)
    expect([...dates].sort().reverse()).toEqual(dates)
  })
})
