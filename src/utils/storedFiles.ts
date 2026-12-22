// A read-only look at what the app keeps in this browser's localStorage (for Settings > Privacy & Data > Stored files).
import { isSandbox } from '@/utils/mode'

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
    if (key.endsWith('-demo') !== isSandbox) continue // the live app and the sandbox each see only their own files
    const raw = storage.getItem(key) ?? ''
    const kind = KINDS[key.replace(/-demo$/, '')] ?? 'other'
    let count: number | undefined
    if (kind === 'trips') { try { const j = JSON.parse(raw); count = Array.isArray(j?.trips) ? j.trips.length : undefined } catch { /* unreadable: no count */ } }
    files.push({ key, kind, bytes: (key.length + raw.length) * 2, count })
  }
  return files
}

/** Names whose values are sign-in secrets. They are never shown on screen (a screenshot of this page must not leak a session). */
const SECRET = /token|secret|password|passwd|authorization|apikey|api_key|jwt|cookie/i
export const HIDDEN = '[hidden]'

/**
 * Pretty-printed text of one stored value. Photos (data: URLs) are replaced by a size note, sign-in tokens by "[hidden]";
 * long files are cut at `max` characters. The sign-in session is never shown as plain text, even if it is not valid JSON.
 */
export function previewStored(raw: string, max = 100_000, key = ''): { text: string; truncated: boolean; total: number } {
  let text = raw
  try {
    text = JSON.stringify(JSON.parse(raw), (k, v) => {
      if (typeof v === 'string' && SECRET.test(k)) return HIDDEN
      return typeof v === 'string' && v.startsWith('data:') ? `[photo, ${Math.max(1, Math.round(v.length / 1024))} KB]` : v
    }, 2)
  } catch { if (KINDS[key.replace(/-demo$/, '')] === 'session') text = HIDDEN /* not JSON: show as it is, unless it is the session */ }
  const total = text.length
  return total > max ? { text: text.slice(0, max), truncated: true, total } : { text, truncated: false, total }
}
