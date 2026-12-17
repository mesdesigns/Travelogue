import { describe, expect, it } from 'vitest'
import { listStoredFiles, previewStored } from '@/utils/storedFiles'

function mem(entries: Record<string, string>): Pick<Storage, 'length' | 'key' | 'getItem'> {
  const keys = Object.keys(entries)
  return { length: keys.length, key: (i) => keys[i] ?? null, getItem: (k) => entries[k] ?? null }
}

describe('stored files', () => {
  it('lists only this app\'s keys, with size and a record count for trips', () => {
    const trips = JSON.stringify({ version: 1, trips: [{ id: 'a' }, { id: 'b' }], selectedId: 'a' })
    const files = listStoredFiles(mem({ 'travelogue-v2-trips': trips, 'travelogue-v2-settings': '{"onboarded":true}', 'other-app': 'x' }))
    expect(files.map((f) => f.key)).toEqual(['travelogue-v2-trips', 'travelogue-v2-settings'])
    expect(files[0]).toMatchObject({ kind: 'trips', count: 2, bytes: (('travelogue-v2-trips'.length + trips.length) * 2) })
    expect(files[1].kind).toBe('settings')
  })
  it('knows the safety copy made before an import and unknown keys', () => {
    const files = listStoredFiles(mem({ 'travelogue-v2-before-import': '{}', 'travelogue-future': '1' }))
    expect(files.map((f) => f.kind)).toEqual(['beforeImport', 'other'])
  })
  it('pretty-prints JSON and hides photo data instead of dumping it', () => {
    const raw = JSON.stringify({ trips: [{ booklet: { cover: 'data:image/jpeg;base64,' + 'A'.repeat(2048) } }] })
    const p = previewStored(raw)
    expect(p.text).toContain('\n  ')
    expect(p.text).not.toContain('AAAA')
    expect(p.text).toMatch(/\[photo, \d/)
    expect(p.truncated).toBe(false)
  })
  it('cuts very long files and says so; non-JSON is shown as it is', () => {
    const big = previewStored(JSON.stringify({ list: Array.from({ length: 5000 }, (_, i) => `item number ${i}`) }), 1000)
    expect(big.truncated).toBe(true)
    expect(big.text.length).toBeLessThanOrEqual(1000)
    expect(big.total).toBeGreaterThan(1000)
    expect(previewStored('not json').text).toBe('not json')
  })
})
