import { describe, expect, it } from 'vitest'
import { formatWeekdayDate } from '@/utils/dates'

// Every screen shows the long date the same way: weekday, day, month, whatever region the device is set to.
describe('formatWeekdayDate', () => {
  it('reads day before month for English, also on a US-region device', () => {
    expect(formatWeekdayDate('2026-12-17', 'en')).toBe('Thursday, 17 December')
    expect(formatWeekdayDate('2026-12-17', undefined)).toBe('Thursday, 17 December')
  })
  it('leaves other languages to their own format', () => {
    expect(formatWeekdayDate('2026-12-17', 'de')).toBe('Donnerstag, 17. Dezember')
  })
})
