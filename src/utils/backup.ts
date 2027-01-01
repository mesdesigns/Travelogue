import { TRIP_COLORS } from '@/types'
import { isKnownCategory, normalizeCategory } from '@/utils/categories'
import type { Category, PoolIdea, Trip } from '@/types'
import type { SettingsState } from '@/stores/settings'
import { STORAGE_KEYS } from '@/utils/storage'
import { safeLink } from '@/utils/links'
import { normalizeHex } from '@/utils/tripColor'
import { sanitizeSynced, type SyncedSettings } from '@/utils/syncSettings'
import { isValidPlace } from '@/utils/places'
import { priceFields } from '@/utils/money'
import type { PhotoRecord } from '@/utils/photoDb'

/**
 * Export / import of all user data as one JSON file.
 * The parsing and applying logic is pure (storage is injected) so it can be unit tested without a browser.
 */

export const BACKUP_FORMAT = 1
export const BACKUP_KEY = 'travelogue-v2-before-import'
/** Files larger than this are refused before parsing (a phone would run out of memory). */
export const MAX_BACKUP_CHARS = 300_000_000 // photos are in the file too

export type Prefs = Pick<SettingsState, 'textSize' | 'reduceMotion' | 'language' | 'distance' | 'temperature' | 'wheelSort' | 'customColors' | 'profile'> & { reminders: Partial<SettingsState['reminders']> }

export interface BackupFile {
  app: 'travelogue'
  format: number
  exportedAt: string
  trips: Trip[]
  pool: PoolIdea[]
  prefs: Partial<Prefs>
  /** Activity photos; left out when there are none (and by older versions). */
  photos?: PhotoRecord[]
}

export type BackupError = 'empty' | 'too-large' | 'json' | 'shape' | 'version' | 'storage'
export type ParseResult = { ok: true; data: BackupFile } | { ok: false; error: BackupError; detail?: string }

const ISO = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isIso = (v: unknown): v is string => isStr(v) && ISO.test(v) && !Number.isNaN(Date.parse(v))

class Invalid extends Error {}
const need = (cond: boolean, msg: string): void => { if (!cond) throw new Invalid(msg) }

function parseTrip(raw: unknown, i: number): Trip {
  const at = `trips[${i}]`
  need(isObj(raw), `${at} is not an object`)
  const r = raw as Record<string, unknown>
  need(isStr(r.id) && r.id !== '', `${at}.id`)
  need(isStr(r.destination), `${at}.destination`)
  need(isStr(r.code), `${at}.code`)
  need(isIso(r.start) && isIso(r.end), `${at} dates`)
  need((r.end as string) >= (r.start as string), `${at} ends before it starts`)
  need(Number.isInteger(r.colorIndex) && (r.colorIndex as number) >= 0 && (r.colorIndex as number) < TRIP_COLORS.length, `${at}.colorIndex`)
  need(isNum(r.createdAt), `${at}.createdAt`)
  need(Array.isArray(r.activities) && Array.isArray(r.ideas) && Array.isArray(r.todos), `${at} lists`)

  const activities = (r.activities as unknown[]).map((a, j) => {
    need(isObj(a), `${at}.activities[${j}]`)
    const o = a as Record<string, unknown>
    need(isStr(o.id) && isStr(o.title) && isIso(o.date), `${at}.activities[${j}] fields`)
    need(isKnownCategory(o.category), `${at}.activities[${j}].category`)
    need(typeof o.done === 'boolean', `${at}.activities[${j}].done`)
    need(o.time === undefined || (isStr(o.time) && TIME.test(o.time)), `${at}.activities[${j}].time`)
    need(o.doneAt === undefined || isNum(o.doneAt), `${at}.activities[${j}].doneAt`)
    return {
      id: o.id as string, title: o.title as string, date: o.date as string, category: normalizeCategory(o.category),
      done: o.done as boolean, ...(o.time !== undefined ? { time: o.time as string } : {}),
      ...(o.doneAt !== undefined ? { doneAt: o.doneAt as number } : {}),
      ...priceFields(o), // an unusable price is dropped, not an error
      ...(isStr(o.photo) && o.photo.startsWith('data:image/') ? { photo: o.photo } : {}), // anything that is not an image is dropped
      ...(isStr(o.link) && safeLink(o.link) ? { link: safeLink(o.link) as string } : {}), // an unusable link is dropped, not an error
    }
  })
  const ideas = (r.ideas as unknown[]).map((a, j) => {
    need(isObj(a), `${at}.ideas[${j}]`)
    const o = a as Record<string, unknown>
    need(isStr(o.id) && isStr(o.title) && isKnownCategory(o.category), `${at}.ideas[${j}]`)
    need(o.time === undefined || (isStr(o.time) && TIME.test(o.time)), `${at}.ideas[${j}].time`)
    return { id: o.id as string, title: o.title as string, category: normalizeCategory(o.category), ...(o.time !== undefined ? { time: o.time as string } : {}), ...priceFields(o) }
  })
  const todos = (r.todos as unknown[]).map((a, j) => {
    need(isObj(a), `${at}.todos[${j}]`)
    const o = a as Record<string, unknown>
    need(isStr(o.id) && isStr(o.title) && typeof o.done === 'boolean', `${at}.todos[${j}]`)
    return { id: o.id as string, title: o.title as string, done: o.done as boolean }
  })
  let booklet: Trip['booklet']
  if (r.booklet !== undefined && r.booklet !== null) {
    need(isObj(r.booklet) && isNum((r.booklet as Record<string, unknown>).createdAt), `${at}.booklet`)
    const b = r.booklet as Record<string, unknown>
    need(b.cover === undefined || isStr(b.cover), `${at}.booklet.cover`)
    need(b.skipped === undefined || (Number.isInteger(b.skipped) && (b.skipped as number) >= 0), `${at}.booklet.skipped`)
    booklet = { createdAt: b.createdAt as number, ...(b.cover !== undefined ? { cover: b.cover as string } : {}), ...(b.skipped !== undefined ? { skipped: b.skipped as number } : {}) }
  }
  return {
    id: r.id as string, destination: r.destination as string, code: r.code as string,
    start: r.start as string, end: r.end as string, colorIndex: r.colorIndex as number,
    ...(normalizeHex(r.color) ? { color: normalizeHex(r.color) as string } : {}), // an unusable color is dropped, the trip keeps its preset
    ...(isValidPlace(r.place) ? { place: { lat: r.place.lat, lon: r.place.lon } } : {}),
    ...(r.undated === true ? { undated: true } : {}),
    ...(isStr(r.accommodationLink) && safeLink(r.accommodationLink) ? { accommodationLink: safeLink(r.accommodationLink) as string } : {}),
    ...(r.todosShared === true ? { todosShared: true } : {}),
    activities, ideas, todos, ...(booklet ? { booklet } : {}), createdAt: r.createdAt as number,
  }
}

function parsePool(raw: unknown): PoolIdea[] {
  if (raw === undefined || raw === null) return [] // files from before the pool existed
  need(Array.isArray(raw), 'pool')
  return (raw as unknown[]).map((a, j) => {
    need(isObj(a), `pool[${j}]`)
    const o = a as Record<string, unknown>
    need(isStr(o.id) && o.id !== '' && isStr(o.title) && isKnownCategory(o.category) && isStr(o.from), `pool[${j}] fields`)
    need(Number.isInteger(o.colorIndex) && (o.colorIndex as number) >= 0 && (o.colorIndex as number) < TRIP_COLORS.length, `pool[${j}].colorIndex`)
    need(o.time === undefined || (isStr(o.time) && TIME.test(o.time)), `pool[${j}].time`)
    return { id: o.id as string, title: o.title as string, category: normalizeCategory(o.category), ...(o.time !== undefined ? { time: o.time as string } : {}), ...priceFields(o), colorIndex: o.colorIndex as number, ...(normalizeHex(o.color) ? { color: normalizeHex(o.color) as string } : {}), from: o.from as string }
  })
}

const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list as readonly unknown[]).includes(v) ? (v as T) : undefined

/** Keeps only valid preference values; anything unknown or malformed is dropped rather than failing the import. */
function parsePrefs(raw: unknown): Partial<Prefs> {
  if (!isObj(raw)) return {}
  const p: Partial<Prefs> = {}
  const textSize = oneOf(raw.textSize, ['small', 'default', 'large', 'largest'] as const); if (textSize) p.textSize = textSize
  if (typeof raw.reduceMotion === 'boolean') p.reduceMotion = raw.reduceMotion
  const language = oneOf(raw.language, ['system', 'en', 'de', 'fr', 'ja'] as const); if (language) p.language = language
  const distance = oneOf(raw.distance, ['km', 'mi'] as const); if (distance) p.distance = distance
  const temperature = oneOf(raw.temperature, ['c', 'f'] as const); if (temperature) p.temperature = temperature
  const wheelSort = oneOf(raw.wheelSort, ['date', 'color'] as const); if (wheelSort) p.wheelSort = wheelSort
  if (Array.isArray(raw.customColors)) p.customColors = sanitizeSynced('customColors', raw.customColors) as string[]
  if (isObj(raw.profile)) {
    const name = sanitizeSynced('displayName', raw.profile.displayName) as string | undefined
    const avatar = sanitizeSynced('avatar', raw.profile.avatar) as SettingsState['profile']['avatar'] | undefined
    if (name !== undefined || avatar) p.profile = { displayName: name ?? '', avatar: avatar ?? sanitizeSynced('avatar', {}) as SettingsState['profile']['avatar'] }
  }
  if (isObj(raw.reminders)) {
    const r = raw.reminders
    const rem: Partial<SettingsState['reminders']> = {}
    for (const k of ['enabled', 'dailyStamp', 'tripCountdown', 'endOfDay', 'partner'] as const) if (typeof r[k] === 'boolean') rem[k] = r[k] as boolean
    for (const k of ['stampTime', 'endOfDayTime'] as const) if (isStr(r[k]) && TIME.test(r[k] as string)) rem[k] = r[k] as string
    if (Object.keys(rem).length) p.reminders = rem
  }
  return p
}

export function pickPrefs(s: SettingsState): Prefs {
  return {
    textSize: s.textSize, reduceMotion: s.reduceMotion, language: s.language, distance: s.distance,
    temperature: s.temperature, wheelSort: s.wheelSort, customColors: [...s.customColors],
    profile: { displayName: s.profile.displayName, avatar: { ...s.profile.avatar } }, reminders: { ...s.reminders },
  }
}

/** Backup preferences from the synced settings of the server copy (settings that were never changed are simply left out). */
export function prefsFromSynced(s: SyncedSettings): Partial<Prefs> {
  const v = s.values
  const p: Partial<Prefs> = parsePrefs({ textSize: v.textSize, reduceMotion: v.reduceMotion, language: v.language, distance: v.distance, temperature: v.temperature, wheelSort: v.wheelSort, customColors: v.customColors, reminders: v.reminders })
  if (v.displayName !== undefined || v.avatar !== undefined) p.profile = parsePrefs({ profile: { displayName: v.displayName, avatar: v.avatar } }).profile
  return p
}

export function buildBackup(trips: Trip[], prefs: Partial<Prefs>, now = new Date(), pool: PoolIdea[] = [], photos: PhotoRecord[] = []): BackupFile {
  return { app: 'travelogue', format: BACKUP_FORMAT, exportedAt: now.toISOString(), trips: JSON.parse(JSON.stringify(trips)), pool: JSON.parse(JSON.stringify(pool)), prefs, ...(photos.length ? { photos: photos.map(({ id, tripId, activityId, addedAt, data }) => ({ id, tripId, activityId, addedAt, data })) } : {}) }
}

/** A damaged photo entry is left out, it does not fail the import. */
function parsePhotos(raw: unknown): PhotoRecord[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((o) => (isObj(o) && isStr(o.id) && o.id && isStr(o.tripId) && isStr(o.activityId) && isNum(o.addedAt) && isStr(o.data) && o.data.startsWith('data:image/')
    ? [{ id: o.id, tripId: o.tripId, activityId: o.activityId, addedAt: o.addedAt, data: o.data }] : []))
}

export const serializeBackup = (file: BackupFile): string => JSON.stringify(file, null, 2)

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `travelogue-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`
}

/** Strictly validates file content. File name and type are deliberately ignored (other apps rename files). */
export function parseBackup(text: string): ParseResult {
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, error: 'empty' }
  if (text.length > MAX_BACKUP_CHARS) return { ok: false, error: 'too-large' }
  let json: unknown
  try { json = JSON.parse(text.replace(/^﻿/, '')) } catch { return { ok: false, error: 'json' } }
  if (!isObj(json) || json.app !== 'travelogue') return { ok: false, error: 'shape', detail: 'not a Travelogue backup' }
  if (!isNum(json.format)) return { ok: false, error: 'shape', detail: 'format' }
  if (json.format > BACKUP_FORMAT) return { ok: false, error: 'version' }
  if (!Array.isArray(json.trips)) return { ok: false, error: 'shape', detail: 'trips' }
  try {
    const trips = json.trips.map(parseTrip)
    need(new Set(trips.map((t) => t.id)).size === trips.length, 'duplicate trip ids')
    const pool = parsePool(json.pool)
    const photos = parsePhotos(json.photos)
    return { ok: true, data: { app: 'travelogue', format: json.format, exportedAt: isStr(json.exportedAt) ? json.exportedAt : '', trips, pool, prefs: parsePrefs(json.prefs), ...(photos.length ? { photos } : {}) } }
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: 'shape', detail: e.message }
    throw e
  }
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function restore(storage: StorageLike, key: string, previous: string | null) {
  try { if (previous === null) storage.removeItem(key); else storage.setItem(key, previous) } catch { /* nothing more we can do */ }
}

/**
 * Validates and writes an import. Order matters so data can never be lost:
 * 1. the current data is copied to BACKUP_KEY (if that does not fit, nothing is touched),
 * 2. the new data is written and read back (a quota failure restores the previous data and reports an error).
 * On success the caller updates the in-memory stores with the returned data.
 */
export function importBackup(text: string, storage: StorageLike, now = new Date()): ParseResult {
  const parsed = parseBackup(text)
  if (!parsed.ok) return parsed
  const { data } = parsed

  const prevTrips = storage.getItem(STORAGE_KEYS.trips)
  const prevSettings = storage.getItem(STORAGE_KEYS.settings)
  const prevBackup = storage.getItem(BACKUP_KEY)
  try {
    storage.setItem(BACKUP_KEY, JSON.stringify({ savedAt: now.toISOString(), trips: prevTrips, settings: prevSettings }))
  } catch { restore(storage, BACKUP_KEY, prevBackup); return { ok: false, error: 'storage' } }

  let currentSettings: Record<string, unknown> = {}
  try { const s = prevSettings ? JSON.parse(prevSettings) : {}; if (isObj(s)) currentSettings = s } catch { /* start from defaults */ }
  const nextTrips = JSON.stringify({ version: 1, trips: data.trips, pool: data.pool, selectedId: null })
  const nextSettings = JSON.stringify({ ...currentSettings, ...data.prefs })
  try {
    storage.setItem(STORAGE_KEYS.trips, nextTrips)
    storage.setItem(STORAGE_KEYS.settings, nextSettings)
    if (storage.getItem(STORAGE_KEYS.trips) !== nextTrips || storage.getItem(STORAGE_KEYS.settings) !== nextSettings) throw new Error('read-back mismatch')
  } catch {
    restore(storage, STORAGE_KEYS.trips, prevTrips)
    restore(storage, STORAGE_KEYS.settings, prevSettings)
    return { ok: false, error: 'storage' }
  }
  return parsed
}

/** Size of everything we keep in localStorage, in bytes (UTF-16, so 2 bytes per character). Fallback for the storage card. */
export function localStorageBytes(storage: Pick<Storage, 'length' | 'key' | 'getItem'> = localStorage): number {
  let chars = 0
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k && k.startsWith('travelogue')) chars += k.length + (storage.getItem(k)?.length ?? 0)
  }
  return chars * 2
}

export async function storageUsage(): Promise<{ used: number; quota: number | null }> {
  try {
    const est = await navigator.storage?.estimate?.()
    if (est && typeof est.usage === 'number') return { used: est.usage, quota: typeof est.quota === 'number' ? est.quota : null }
  } catch { /* fall through */ }
  return { used: localStorageBytes(), quota: null }
}

export function formatBytes(n: number): string {
  if (n <= 0) return '0 MB'
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(n / 1024))} KB`
}

/**
 * Must be called synchronously from a tap handler (iOS Safari only allows share/download as the direct result of a tap).
 * Touch devices that can share files get the share sheet (also needed in installed iOS apps); everything else downloads.
 */
export function deliverBackup(json: string, filename: string): 'shared' | 'downloaded' | 'cancelled' | Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([json], filename, { type: 'application/json' })
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  if (coarse && typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: filename }).then(
      () => 'shared' as const,
      (e: unknown) => (e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' as const : download(file)),
    )
  }
  return download(file)
}

/**
 * Same rules as deliverBackup, for several files (booklet images): touch devices get one share sheet with all files,
 * everything else downloads them one by one. Call synchronously from a tap.
 */
export function deliverFiles(files: File[], title: string): 'shared' | 'downloaded' | 'cancelled' | Promise<'shared' | 'downloaded' | 'cancelled'> {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  if (coarse && typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files })) {
    return navigator.share({ files, title }).then(
      () => 'shared' as const,
      (e: unknown) => (e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' as const : (files.forEach(download), 'downloaded' as const)),
    )
  }
  files.forEach(download)
  return 'downloaded'
}

function download(file: File): 'downloaded' {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url; a.download = file.name; a.rel = 'noopener'; a.style.display = 'none'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'downloaded'
}
