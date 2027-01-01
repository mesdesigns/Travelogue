import { stableJson } from './stableJson'
import type { PoolIdea, Todo, Trip } from '@/types'
import { emptySynced, mergeSynced, parseSynced, sameSynced, type SyncedSettings } from '@/utils/syncSettings'

/** What travels between devices. `selectedId` is deliberately not part of it: each device remembers its own. */
export interface SyncSnapshot {
  version: 1
  trips: Trip[]
  pool: PoolIdea[]
  poolUpdatedAt: number
  /** Trip id -> when it was deleted. Without this a trip deleted on one device would come back from the other. */
  deleted: Record<string, number>
  /** To-dos of trips shared with the travel partner but not shared as to-dos: they sync between your devices through here. */
  privateTodos: Record<string, PrivateTodos>
  /** Profile and preferences, merged setting by setting (see utils/syncSettings.ts). */
  settings: SyncedSettings
}

export interface PrivateTodos { at: number; todos: Todo[] }

export const emptySnapshot = (): SyncSnapshot => ({ version: 1, trips: [], pool: [], poolUpdatedAt: 0, deleted: {}, privateTodos: {}, settings: emptySynced() })

const stamp = (t: Trip) => t.updatedAt ?? t.createdAt ?? 0

/** A trip the app can open: the fields every screen reads must exist. Missing ideas/to-do lists are filled in rather than losing the trip. */
function usableTrip(raw: unknown): Trip | null {
  const t = raw as Partial<Trip> | null
  if (!t || typeof t !== 'object' || typeof t.id !== 'string' || typeof t.destination !== 'string') return null
  if (typeof t.start !== 'string' || typeof t.end !== 'string' || !Array.isArray(t.activities)) return null
  return { ...t, ideas: Array.isArray(t.ideas) ? t.ideas : [], todos: Array.isArray(t.todos) ? t.todos : [] } as Trip
}

/** Accepts whatever the server returned and drops anything that is not the expected shape. */
export function parseSnapshot(raw: unknown): SyncSnapshot {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<SyncSnapshot>
  const deleted: Record<string, number> = {}
  if (o.deleted && typeof o.deleted === 'object') {
    for (const [k, v] of Object.entries(o.deleted)) if (typeof v === 'number') deleted[k] = v
  }
  const privateTodos: Record<string, PrivateTodos> = {}
  if (o.privateTodos && typeof o.privateTodos === 'object') {
    for (const [k, v] of Object.entries(o.privateTodos)) if (v && typeof v.at === 'number' && Array.isArray(v.todos)) privateTodos[k] = v
  }
  return {
    version: 1,
    privateTodos,
    trips: Array.isArray(o.trips) ? o.trips.flatMap((t) => { const ok = usableTrip(t); return ok ? [ok] : [] }) : [],
    pool: Array.isArray(o.pool) ? o.pool.filter((i) => i && typeof i === 'object' && typeof i.id === 'string' && typeof i.title === 'string') : [],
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

  const privateTodos: Record<string, PrivateTodos> = { ...remote.privateTodos }
  for (const [id, l] of Object.entries(local.privateTodos)) if (!privateTodos[id] || l.at >= privateTodos[id].at) privateTodos[id] = l

  const remotePool = remote.poolUpdatedAt > local.poolUpdatedAt
  return {
    version: 1,
    trips,
    pool: remotePool ? remote.pool : local.pool,
    poolUpdatedAt: Math.max(local.poolUpdatedAt, remote.poolUpdatedAt),
    deleted,
    privateTodos,
    settings: mergeSynced(local.settings, remote.settings),
  }
}

/** Order-insensitive comparison used to skip pointless uploads. */
export function sameSnapshot(a: SyncSnapshot, b: SyncSnapshot): boolean {
  const norm = (s: SyncSnapshot) => stableJson({
    t: [...s.trips].sort((x, y) => x.id.localeCompare(y.id)), p: s.pool, u: s.poolUpdatedAt,
    d: Object.entries(s.deleted).sort(([x], [y]) => x.localeCompare(y)),
    v: Object.entries(s.privateTodos).sort(([x], [y]) => x.localeCompare(y)),
  })
  return norm(a) === norm(b) && sameSynced(a.settings, b.settings)
}
