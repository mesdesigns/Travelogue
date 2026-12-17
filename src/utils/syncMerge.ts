import type { PoolIdea, Trip } from '@/types'
import { emptySynced, mergeSynced, parseSynced, sameSynced, type SyncedSettings } from '@/utils/syncSettings'

/** What travels between devices. `selectedId` is deliberately not part of it: each device remembers its own. */
export interface SyncSnapshot {
  version: 1
  trips: Trip[]
  pool: PoolIdea[]
  poolUpdatedAt: number
  /** Trip id -> when it was deleted. Without this a trip deleted on one device would come back from the other. */
  deleted: Record<string, number>
  /** Profile and preferences, merged setting by setting (see utils/syncSettings.ts). */
  settings: SyncedSettings
}

export const emptySnapshot = (): SyncSnapshot => ({ version: 1, trips: [], pool: [], poolUpdatedAt: 0, deleted: {}, settings: emptySynced() })

const stamp = (t: Trip) => t.updatedAt ?? t.createdAt ?? 0

/** Accepts whatever the server returned and drops anything that is not the expected shape. */
export function parseSnapshot(raw: unknown): SyncSnapshot {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<SyncSnapshot>
  const deleted: Record<string, number> = {}
  if (o.deleted && typeof o.deleted === 'object') {
    for (const [k, v] of Object.entries(o.deleted)) if (typeof v === 'number') deleted[k] = v
  }
  return {
    version: 1,
    trips: Array.isArray(o.trips) ? o.trips.filter((t) => t && typeof t.id === 'string') : [],
    pool: Array.isArray(o.pool) ? o.pool : [],
    poolUpdatedAt: typeof o.poolUpdatedAt === 'number' ? o.poolUpdatedAt : 0,
    deleted,
    settings: parseSynced(o.settings),
  }
}

/**
 * Merges two devices' data without ever dropping a trip that only one side has:
 * - a trip that exists on one side is kept (unless a newer delete says otherwise)
 * - a trip on both sides: the most recently edited copy wins (ties keep the local copy)
 * - a delete wins over a trip that was last edited before it; an edit after the delete brings the trip back
 * - the idea pool is one unit: the most recently changed pool wins
 */
export function mergeSnapshots(local: SyncSnapshot, remote: SyncSnapshot): SyncSnapshot {
  const deleted: Record<string, number> = { ...remote.deleted }
  for (const [id, ts] of Object.entries(local.deleted)) deleted[id] = Math.max(ts, deleted[id] ?? 0)

  const remoteById = new Map(remote.trips.map((t) => [t.id, t]))
  const localIds = new Set(local.trips.map((t) => t.id))
  const picked: Trip[] = []
  for (const l of local.trips) {
    const r = remoteById.get(l.id)
    picked.push(r && stamp(r) > stamp(l) ? r : l)
  }
  for (const r of remote.trips) if (!localIds.has(r.id)) picked.push(r)

  const trips = picked.filter((t) => !(t.id in deleted) || stamp(t) > deleted[t.id])
  for (const t of trips) delete deleted[t.id] // alive again: the old delete no longer applies

  const remotePool = remote.poolUpdatedAt > local.poolUpdatedAt
  return {
    version: 1,
    trips,
    pool: remotePool ? remote.pool : local.pool,
    poolUpdatedAt: Math.max(local.poolUpdatedAt, remote.poolUpdatedAt),
    deleted,
    settings: mergeSynced(local.settings, remote.settings),
  }
}

/** Order-insensitive comparison used to skip pointless uploads. */
export function sameSnapshot(a: SyncSnapshot, b: SyncSnapshot): boolean {
  const norm = (s: SyncSnapshot) => JSON.stringify({
    t: [...s.trips].sort((x, y) => x.id.localeCompare(y.id)), p: s.pool, u: s.poolUpdatedAt,
    d: Object.entries(s.deleted).sort(([x], [y]) => x.localeCompare(y)),
  })
  return norm(a) === norm(b) && sameSynced(a.settings, b.settings)
}
