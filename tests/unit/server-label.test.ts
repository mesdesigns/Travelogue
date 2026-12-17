import { describe, expect, it } from 'vitest'
import { shortServer } from '@/utils/server'

describe('shortServer', () => {
  it('leaves a short host alone and drops the scheme and path', () => {
    expect(shortServer('https://my.app.test/')).toBe('my.app.test')
    expect(shortServer('http://localhost:8080/api?x=1')).toBe('localhost:8080')
    expect(shortServer('')).toBe('')
  })
  it('keeps the start of the project name and the whole domain of a long host', () => {
    const label = shortServer('https://abcdefghijklmnopqrstuvwxyz.supabase.co')
    expect(label).toBe('abcdef…supabase.co')
    expect(label.length).toBeLessThanOrEqual(18)
  })
  it('cuts other long hosts in the middle and never exceeds the limit', () => {
    for (const raw of ['https://averyveryverylongsinglelabelhostnameexample', 'https://x.averyverylongdomainnamethatgoeson.example.org', 'not a url at all but long enough to cut']) {
      const s = shortServer(raw)
      expect(s.length).toBeLessThanOrEqual(18)
      expect(s).toContain('…')
    }
  })
})
