import { describe, expect, it } from 'vitest'
import { normalizeServer, validateForm } from '@/views/onboarding/onboardingForm'

describe('normalizeServer', () => {
  it('adds https:// when the scheme is missing and trims whitespace', () => {
    expect(normalizeServer('  travel.example.com ')).toEqual({ ok: true, url: 'https://travel.example.com' })
  })
  it('keeps http:// and https://, ports and paths, drops trailing slash, query and hash', () => {
    expect(normalizeServer('http://192.168.1.5:8080/')).toEqual({ ok: true, url: 'http://192.168.1.5:8080' })
    expect(normalizeServer('https://Example.com/api/v1/?a=1#x')).toEqual({ ok: true, url: 'https://example.com/api/v1' })
  })
  it('treats host:port as a host, not a scheme', () => {
    expect(normalizeServer('nas.local:8443')).toEqual({ ok: true, url: 'https://nas.local:8443' })
  })
  it('accepts single-label hosts such as localhost', () => {
    expect(normalizeServer('localhost:3000')).toEqual({ ok: true, url: 'https://localhost:3000' })
  })
  it('rejects empty input', () => {
    expect(normalizeServer('   ')).toEqual({ ok: false, error: 'serverRequired' })
  })
  it.each(['not a url', 'ftp://example.com', 'javascript:alert(1)', 'http://', '://x', 'https://user:pw@example.com', 'exa mple.com', '!!!', 'https://-bad-.com'])(
    'rejects garbage: %s', (input) => {
      expect(normalizeServer(input)).toEqual({ ok: false, error: 'serverInvalid' })
    })
})

describe('validateForm', () => {
  it('returns trimmed, normalised values when valid and leaves the password untouched', () => {
    const r = validateForm({ server: ' example.com ', name: '  anna ', password: ' p w ' })
    expect(r.errors).toEqual({})
    expect(r.clean).toEqual({ server: 'https://example.com', name: 'anna', password: ' p w ' })
  })
  it('reports every empty field', () => {
    const r = validateForm({ server: '', name: '   ', password: '' })
    expect(r.clean).toBeUndefined()
    expect(r.errors).toEqual({ server: 'serverRequired', name: 'nameRequired', password: 'passwordRequired' })
  })
  it('reports only the invalid fields', () => {
    const r = validateForm({ server: 'no spaces allowed', name: 'a', password: 'x' })
    expect(r.errors).toEqual({ server: 'serverInvalid' })
  })
})
