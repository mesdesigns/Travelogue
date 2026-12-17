// A read-only look at what the app keeps in this browser's localStorage (for Settings > Privacy & Data > Stored files).
export type StoredKind = 'trips' | 'settings' | 'session' | 'beforeImport' | 'other'
export interface StoredFile { key: string; kind: StoredKind; bytes: number; count?: number }

const KINDS: Record<string, StoredKind> = {
  'travelogue-v2-trips': 'trips', 'travelogue-v2-settings': 'settings', 'travelogue-v2-session': 'session', 'travelogue-v2-before-import': 'beforeImport',
}

export function listStoredFiles(storage: Pick<Storage, 'length' | 'key' | 'getItem'> = localStorage): StoredFile[] {
  const files: StoredFile[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key || !key.startsWith('travelogue')) continue
    const raw = storage.getItem(key) ?? ''
    const kind = KINDS[key] ?? 'other'
    let count: number | undefined
    if (kind === 'trips') { try { const j = JSON.parse(raw); count = Array.isArray(j?.trips) ? j.trips.length : undefined } catch { /* unreadable: no count */ } }
    files.push({ key, kind, bytes: (key.length + raw.length) * 2, count })
  }
  return files
}

/** Pretty-printed text of one stored value. Photos (data: URLs) are replaced by a size note; long files are cut at `max` characters. */
export function previewStored(raw: string, max = 100_000): { text: string; truncated: boolean; total: number } {
  let text = raw
  try {
    text = JSON.stringify(JSON.parse(raw), (_k, v) => (typeof v === 'string' && v.startsWith('data:') ? `[photo, ${Math.max(1, Math.round(v.length / 1024))} KB]` : v), 2)
  } catch { /* not JSON: show as it is */ }
  const total = text.length
  return total > max ? { text: text.slice(0, max), truncated: true, total } : { text, truncated: false, total }
}
