import { describe, expect, it } from 'vitest'
import type { Trip } from '@/types'
import { BACKUP_KEY, MAX_BACKUP_CHARS, buildBackup, formatBytes, importBackup, localStorageBytes, parseBackup, serializeBackup, backupFileName } from '@/utils/backup'
import { STORAGE_KEYS } from '@/utils/storage'

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1', destination: 'Paris', code: 'PAR', start: '2027-05-01', end: '2027-05-05', colorIndex: 2,
  activities: [{ id: 'a1', title: 'Louvre', date: '2027-05-02', time: '10:00', category: 'culture', done: true, doneAt: 5 }],
  ideas: [{ id: 'i1', title: 'Picnic', category: 'food' }], todos: [{ id: 'd1', title: 'Passport', done: false }],
  booklet: { createdAt: 9, cover: 'data:image/png;base64,AAAA' }, createdAt: 1, ...over,
})

class FakeStorage {
  data = new Map<string, string>()
  constructor(public limit = Infinity) {}
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null }
  setItem(k: string, v: string) {
    let total = v.length
    for (const [key, val] of this.data) if (key !== k) total += val.length
    if (total > this.limit) throw new DOMException('full', 'QuotaExceededError')
    this.data.set(k, v)
  }
  removeItem(k: string) { this.data.delete(k) }
  get length() { return this.data.size }
  key(i: number) { return [...this.data.keys()][i] ?? null }
}

describe('parseBackup', () => {
  it('accepts a valid file and round-trips trips and prefs', () => {
    const file = buildBackup([trip(), trip({ id: 't2', booklet: undefined })], { textSize: 'large', reduceMotion: true })
    const res = parseBackup(serializeBackup(file))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.trips).toEqual(file.trips)
      expect(res.data.prefs).toEqual({ textSize: 'large', reduceMotion: true })
    }
  })
  it('rejects empty input and invalid JSON', () => {
    expect(parseBackup('')).toMatchObject({ ok: false, error: 'empty' })
    expect(parseBackup('   ')).toMatchObject({ ok: false, error: 'empty' })
    expect(parseBackup('{not json')).toMatchObject({ ok: false, error: 'json' })
  })
  it('rejects the wrong shape', () => {
    expect(parseBackup('[]')).toMatchObject({ ok: false, error: 'shape' })
    expect(parseBackup('{"app":"other","format":1,"trips":[]}')).toMatchObject({ ok: false, error: 'shape' })
    expect(parseBackup('{"app":"travelogue","format":1}')).toMatchObject({ ok: false, error: 'shape' })
    const bad = buildBackup([trip()], {}) as unknown as { trips: Record<string, unknown>[] }
    bad.trips[0].start = 'tomorrow'
    expect(parseBackup(JSON.stringify(bad))).toMatchObject({ ok: false, error: 'shape' })
    const badCat = buildBackup([trip()], {}) as unknown as { trips: { activities: Record<string, unknown>[] }[] }
    badCat.trips[0].activities[0].category = 'party'
    expect(parseBackup(JSON.stringify(badCat))).toMatchObject({ ok: false, error: 'shape' })
    const dup = buildBackup([trip(), trip()], {})
    expect(parseBackup(JSON.stringify(dup))).toMatchObject({ ok: false, error: 'shape' })
  })
  it('refuses files from a newer format and huge files', () => {
    expect(parseBackup('{"app":"travelogue","format":99,"trips":[]}')).toMatchObject({ ok: false, error: 'version' })
    expect(parseBackup('x'.repeat(MAX_BACKUP_CHARS + 1))).toMatchObject({ ok: false, error: 'too-large' })
  })
  it('drops invalid preferences instead of failing and tolerates a BOM', () => {
    const text = '﻿' + JSON.stringify({ app: 'travelogue', format: 1, trips: [], prefs: { textSize: 'gigantic', reduceMotion: true, hour24: false, weekStart: 'friday' } })
    const res = parseBackup(text)
    expect(res.ok && res.data.prefs).toEqual({ reduceMotion: true })
  })
})

describe('importBackup', () => {
  const seed = (s: FakeStorage) => {
    s.setItem(STORAGE_KEYS.trips, JSON.stringify({ version: 1, trips: [trip({ id: 'old' })], selectedId: 'old' }))
    s.setItem(STORAGE_KEYS.settings, JSON.stringify({ onboarded: true, textSize: 'small' }))
  }
  it('backs up existing data first, then writes the new data and keeps unrelated settings', () => {
    const s = new FakeStorage(); seed(s)
    const before = s.getItem(STORAGE_KEYS.trips)
    const res = importBackup(serializeBackup(buildBackup([trip({ id: 'new' })], { reduceMotion: true })), s)
    expect(res.ok).toBe(true)
    expect(JSON.parse(s.getItem(BACKUP_KEY)!).trips).toBe(before)
    expect(JSON.parse(s.getItem(STORAGE_KEYS.trips)!).trips.map((t: Trip) => t.id)).toEqual(['new'])
    expect(JSON.parse(s.getItem(STORAGE_KEYS.settings)!)).toMatchObject({ onboarded: true, textSize: 'small', reduceMotion: true })
  })
  it('does not touch anything for invalid input', () => {
    const s = new FakeStorage(); seed(s)
    const snapshot = [...s.data.entries()]
    expect(importBackup('nope', s)).toMatchObject({ ok: false, error: 'json' })
    expect([...s.data.entries()]).toEqual(snapshot)
    expect(s.getItem(BACKUP_KEY)).toBeNull()
  })
  it('reports a storage error and restores the previous data when the new data does not fit', () => {
    const s = new FakeStorage(); seed(s)
    const used = [...s.data.values()].reduce((n, v) => n + v.length, 0)
    s.limit = used + 2500 // room for the safety copy, not for a much larger import
    const big = Array.from({ length: 60 }, (_, i) => trip({ id: `big${i}` }))
    const prev = [...s.data.entries()]
    const res = importBackup(serializeBackup(buildBackup(big, {})), s)
    expect(res).toMatchObject({ ok: false, error: 'storage' })
    expect(s.getItem(STORAGE_KEYS.trips)).toBe(prev.find(([k]) => k === STORAGE_KEYS.trips)![1])
    expect(s.getItem(STORAGE_KEYS.settings)).toBe(prev.find(([k]) => k === STORAGE_KEYS.settings)![1])
  })
  it('refuses to import when the safety copy itself does not fit', () => {
    const s = new FakeStorage(); seed(s)
    s.limit = [...s.data.values()].reduce((n, v) => n + v.length, 0) + 5
    const snapshot = [...s.data.entries()]
    expect(importBackup(serializeBackup(buildBackup([trip({ id: 'x' })], {})), s)).toMatchObject({ ok: false, error: 'storage' })
    expect([...s.data.entries()]).toEqual(snapshot)
  })
})

describe('helpers', () => {
  it('formats sizes', () => {
    expect(formatBytes(0)).toBe('0 MB')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(14.2 * 1024 * 1024)).toBe('14.2 MB')
  })
  it('names files by date', () => { expect(backupFileName(new Date(2027, 0, 9))).toBe('travelogue-backup-2027-01-09.json') })
  it('measures only travelogue keys', () => {
    const s = new FakeStorage(); s.setItem('travelogue-v2-x', 'abcd'); s.setItem('other', 'zzzzzzzz')
    expect(localStorageBytes(s)).toBe(('travelogue-v2-x'.length + 4) * 2)
  })
})
