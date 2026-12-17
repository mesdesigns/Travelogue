import { describe, expect, it } from 'vitest'
import { parseLink } from '@/utils/links'
import { layoutBooklet } from '@/utils/bookletPages'
import { buildBackup, parseBackup, serializeBackup } from '@/utils/backup'
import type { Trip } from '@/types'

describe('parseLink', () => {
  it('accepts empty (no link), web addresses, and adds https when the scheme is missing', () => {
    expect(parseLink('')).toEqual({ ok: true })
    expect(parseLink('   ')).toEqual({ ok: true })
    expect(parseLink('https://maps.app.goo.gl/abc123')).toEqual({ ok: true, link: 'https://maps.app.goo.gl/abc123' })
    expect(parseLink(' maps.google.com/?q=louvre ')).toEqual({ ok: true, link: 'https://maps.google.com/?q=louvre' })
    expect(parseLink('http://example.org')).toEqual({ ok: true, link: 'http://example.org/' })
  })
  it('rejects anything that is not a web address', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'louvre museum', 'ftp://x.org', 'a b.com']) {
      expect(parseLink(bad).ok, bad).toBe(false)
    }
  })
})

describe('layoutBooklet', () => {
  const cfg = { pageH: 1000, firstPageUsed: 400, dayH: 100, rowH: 100 }
  it('keeps every activity exactly once, in order, and no page overflows', () => {
    const days = [{ activities: 3 }, { activities: 4 }, { activities: 1 }]
    const pages = layoutBooklet(days, cfg)
    const seen = pages.flatMap((p) => p.flatMap((s) => Array.from({ length: s.to - s.from }, (_, i) => `${s.day}:${s.from + i}`)))
    expect(seen).toEqual(['0:0', '0:1', '0:2', '1:0', '1:1', '1:2', '1:3', '2:0'])
    pages.forEach((p, i) => {
      const used = (i === 0 ? cfg.firstPageUsed : 0) + p.reduce((n, s) => n + cfg.dayH + (s.to - s.from) * cfg.rowH, 0)
      expect(used).toBeLessThanOrEqual(cfg.pageH)
    })
  })
  it('never leaves a day header alone at the bottom of a page', () => {
    const pages = layoutBooklet([{ activities: 2 }, { activities: 2 }], { pageH: 700, firstPageUsed: 400, dayH: 100, rowH: 100 })
    for (const p of pages) for (const s of p) expect(s.to - s.from).toBeGreaterThan(0)
  })
  it('gives one page for nothing and splits a day that is longer than a page', () => {
    expect(layoutBooklet([], cfg)).toHaveLength(1)
    const long = layoutBooklet([{ activities: 20 }], cfg)
    expect(long.length).toBeGreaterThan(2)
  })
})

describe('activity links in backups', () => {
  const trip = (link?: string): Trip => ({
    id: 't', destination: 'Paris', code: 'PAR', start: '2027-01-01', end: '2027-01-03', colorIndex: 0, createdAt: 1, ideas: [], todos: [],
    activities: [{ id: 'a', title: 'Louvre', date: '2027-01-02', category: 'culture', done: false, ...(link ? { link } : {}) }],
  })
  it('round-trips a link and drops a link that is not a web address', () => {
    const ok = parseBackup(serializeBackup(buildBackup([trip('https://maps.app.goo.gl/x')], {}, new Date(), [])))
    expect(ok.ok && ok.data.trips[0].activities[0].link).toBe('https://maps.app.goo.gl/x')
    const bad = parseBackup(serializeBackup(buildBackup([trip('javascript:alert(1)')], {}, new Date(), [])))
    expect(bad.ok && bad.data.trips[0].activities[0].link).toBeUndefined()
  })
})
