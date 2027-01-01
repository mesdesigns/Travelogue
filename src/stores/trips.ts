import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { Activity, Booklet, Category, Idea, PoolIdea, Price, Todo, Trip } from '@/types'
import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { codeFromDestination, uid } from '@/utils/id'
import { addDays, canConclude, daysBetween, todayISO, UNDATED_END, UNDATED_START } from '@/utils/dates'
import { canStampOn, keptInBooklet } from '@/utils/stamps'
import { usePhotosStore } from '@/stores/photos'
import { migrateTripCategories, migratePoolCategories } from '@/utils/categories'
import { isValidTime } from '@/utils/planner'
import { isValidPlace } from '@/utils/places'
import { priceFields } from '@/utils/money'
import { DEFAULT_BRAND } from '@/utils/brand'
import { colorFields, colorKey, normalizeHex, sameColor, tripColor, type ColorFields } from '@/utils/tripColor'
import type { SyncSnapshot } from '@/utils/syncMerge'

/** The trips part of what sync carries (profile and settings come from the settings store). */
export type TripsSnapshot = Omit<SyncSnapshot, 'settings'>

interface Persisted { version: 1; trips: Trip[]; selectedId: string | null; pool?: PoolIdea[]; poolUpdatedAt?: number; deleted?: Record<string, number>; sharedRevs?: Record<string, number>; sharedDeletes?: string[] }

export const useTripsStore = defineStore('trips', () => {
  const saved = loadJSON<Persisted>(STORAGE_KEYS.trips, { version: 1, trips: [], selectedId: null })
  const trips = ref<Trip[]>(Array.isArray(saved.trips) ? saved.trips.map(migrateTripCategories) : [])
  const selectedId = ref<string | null>(saved.selectedId ?? null)
  /** Ideas waiting for the next trip of their color (skipped activities and unplanned ideas of concluded trips). */
  const pool = ref<PoolIdea[]>(Array.isArray(saved.pool) ? migratePoolCategories(saved.pool) : [])
  const saveFailed = ref(false)

  // Sync bookkeeping: when each trip / the pool last changed, and which trips were deleted (see utils/syncMerge.ts).
  const poolUpdatedAt = ref(typeof saved.poolUpdatedAt === 'number' ? saved.poolUpdatedAt : 0)
  const deleted = ref<Record<string, number>>(saved.deleted && typeof saved.deleted === 'object' ? { ...saved.deleted } : {})
  /** Shared trips: the server revision this device last saw per trip, and trips whose sharing must still be ended on the server. */
  const sharedRevs = ref<Record<string, number>>(saved.sharedRevs && typeof saved.sharedRevs === 'object' ? { ...saved.sharedRevs } : {})
  const sharedDeletes = ref<string[]>(Array.isArray(saved.sharedDeletes) ? [...saved.sharedDeletes] : [])
  // To-dos that stay on this device are not part of the trip's "last edit": ticking one must not make this copy win over another device's.
  const privateList = (t: Trip) => !!t.shared && !t.todosShared // to-dos that sync between your devices only, apart from the trip
  const sigOf = (t: Trip) => JSON.stringify({ ...t, updatedAt: undefined, todosUpdatedAt: undefined, todos: privateList(t) ? undefined : t.todos })
  const todoSigs = new Map<string, string>(trips.value.filter(privateList).map((t) => [t.id, JSON.stringify(t.todos)]))
  const todosAt = (t: Trip) => t.todosUpdatedAt ?? t.updatedAt ?? t.createdAt
  const sigs = new Map<string, string>(trips.value.map((t) => [t.id, sigOf(t)]))
  let poolSig = JSON.stringify(pool.value)

  /** Stamps trips (and the pool) that changed since the last call. Runs on every change and right before a sync. */
  function stampChanges() {
    const now = Date.now()
    for (const t of trips.value) {
      const sig = sigOf(t)
      if (sigs.get(t.id) !== sig) { sigs.set(t.id, sig); t.updatedAt = Math.max(now, (t.updatedAt ?? 0) + 1, (deleted.value[t.id] ?? 0) + 1) } // every edit is strictly newer than the version before it and than any delete marker
    }
    for (const t of trips.value) {
      if (!privateList(t)) { todoSigs.delete(t.id); continue }
      const sig = JSON.stringify(t.todos)
      if (todoSigs.get(t.id) !== sig) { todoSigs.set(t.id, sig); t.todosUpdatedAt = Math.max(now, (t.todosUpdatedAt ?? 0) + 1) }
    }
    const ps = JSON.stringify(pool.value)
    if (ps !== poolSig) { poolSig = ps; poolUpdatedAt.value = now }
  }
  const markDeleted = (ids: string[]) => {
    const now = Date.now()
    for (const id of ids) {
      if (trips.value.find((t) => t.id === id)?.shared && !sharedDeletes.value.includes(id)) sharedDeletes.value.push(id) // the partner keeps their copy
      deleted.value[id] = now; sigs.delete(id)
    }
  }

  watch([trips, selectedId, pool, poolUpdatedAt, deleted, sharedRevs, sharedDeletes], () => {
    stampChanges()
    saveFailed.value = !saveJSON(STORAGE_KEYS.trips, {
      version: 1, trips: trips.value, selectedId: selectedId.value, pool: pool.value,
      poolUpdatedAt: poolUpdatedAt.value, deleted: deleted.value, sharedRevs: sharedRevs.value, sharedDeletes: sharedDeletes.value,
    })
  }, { deep: true })

  /** What goes to the travel partner: to-dos only when the trip's to-dos are shared with them. */
  const outbound = (t: Trip): Trip => (t.todosShared ? t : { ...t, todos: [] })
  /** A copy from the partner, or from a cloud copy an older version wrote (it stripped to-dos): to-dos not in it stay as they are here. */
  function withLocalTodos(incoming: Trip, local?: Trip): Trip {
    if (!incoming.todosShared) return { ...incoming, todos: local?.todos ?? [], todosUpdatedAt: local?.todosUpdatedAt } // the sender's private list and its time are not ours
    if (local && !local.todosShared) { const have = new Set(incoming.todos.map((x) => x.id)); return { ...incoming, todos: [...incoming.todos, ...local.todos.filter((x) => !have.has(x.id))] } }
    return incoming
  }

  /** The part of the data that is shared between devices. */
  function snapshot(): TripsSnapshot {
    stampChanges()
    const privateTodos: TripsSnapshot['privateTodos'] = {}
    for (const t of trips.value) if (privateList(t) && t.todos.length) privateTodos[t.id] = { at: todosAt(t), todos: t.todos }
    return {
      version: 1, trips: trips.value.filter((t) => !t.shared).map((t) => ({ ...t, todosSynced: true })), // to-dos sync between your own devices
      pool: pool.value, poolUpdatedAt: poolUpdatedAt.value, deleted: deleted.value, privateTodos,
    }
  }
  /** Takes over a merged snapshot from sync. Does not count as a local edit (no new timestamps). */
  function applySnapshot(next: TripsSnapshot) {
    const mine = trips.value.filter((t) => t.shared) // shared trips travel through their own channel
    const mineIds = new Set(mine.map((t) => t.id))
    const before = new Map(trips.value.map((t) => [t.id, t]))
    const incoming = next.trips.filter((t) => !mineIds.has(t.id)).map(({ todosSynced, ...t }) => (todosSynced ? t : withLocalTodos(t, before.get(t.id))))
    sigs.clear()
    for (const t of [...incoming, ...mine]) sigs.set(t.id, sigOf(t))
    poolSig = JSON.stringify(next.pool)
    trips.value = [...incoming.map(migrateTripCategories), ...mine]
    pool.value = migratePoolCategories(next.pool)
    poolUpdatedAt.value = next.poolUpdatedAt
    deleted.value = { ...next.deleted }
    for (const t of mine.filter(privateList)) { // private to-dos of shared trips come from your other devices
      const r = next.privateTodos?.[t.id]
      const neverHadTodos = t.todosUpdatedAt === undefined && t.todos.length === 0 // e.g. a partner's copy just arrived: nothing here to lose, whatever its edit time
      if (r && (neverHadTodos || r.at > todosAt(t))) { t.todos = r.todos; t.todosUpdatedAt = r.at; todoSigs.set(t.id, JSON.stringify(r.todos)) }
    }
    if (selectedId.value && !trips.value.some((t) => t.id === selectedId.value)) selectedId.value = null
  }

  /**
   * Starts or ends sharing a trip with the travel partner. Ending keeps this device's copy (the partner keeps theirs too).
   * A shared trip leaves the personal copy (a delete marker keeps other devices from re-adding it) until sharing ends.
   */
  function setShared(id: string, on: boolean) {
    const t = byId(id); if (!t || !!t.shared === on) return
    if (on) {
      t.shared = true
      deleted.value[id] = Date.now()
      sharedDeletes.value = sharedDeletes.value.filter((x) => x !== id)
    } else {
      t.shared = undefined
      delete sharedRevs.value[id]
      if (!sharedDeletes.value.includes(id)) sharedDeletes.value.push(id)
    }
  }
  /**
   * Sync: the server holds this trip for both partners now. Not an edit, so nothing gets a new time: the delete marker that takes it
   * out of the personal copy carries the trip's own time, and a newer edit still waiting on another of your devices beats it.
   */
  function markShared(id: string) {
    const t = byId(id); if (!t || t.shared) return
    stampChanges() // edits not stamped yet still count as edits
    if (t.todos.length) t.todosUpdatedAt = todosAt(t)
    t.shared = true
    deleted.value[id] = t.updatedAt ?? t.createdAt ?? 0
    sigs.set(id, sigOf(t))
    if (privateList(t)) todoSigs.set(id, JSON.stringify(t.todos))
  }
  /** Sync: takes a partner's copy (new or newer) without counting it as a local edit. */
  function adoptSharedTrip(remote: Trip) {
    stampChanges()
    const next = migrateTripCategories({ ...withLocalTodos(remote, byId(remote.id)), shared: true })
    const i = trips.value.findIndex((t) => t.id === next.id)
    if (i >= 0) trips.value[i] = next; else trips.value.push(next)
    sigs.set(next.id, sigOf(next))
    if (privateList(next)) todoSigs.set(next.id, JSON.stringify(next.todos)) // an empty list that just arrived must not count as newer than your own
    delete deleted.value[next.id]
  }
  /** Sync: the sharing of this trip ended on the other side (or the server forgot it); keep the trip as a personal one. */
  function unshareLocal(id: string) {
    const t = byId(id); if (t) t.shared = undefined
    delete sharedRevs.value[id]
    delete deleted.value[id]
  }
  const sharedTrips = computed(() => trips.value.filter((t) => t.shared))

  /** Active (not concluded) trips sorted by start date. */
  const activeTrips = computed(() =>
    trips.value.filter((t) => !t.booklet).sort((a, b) => a.start.localeCompare(b.start)))
  /** The trip that is running or starts next (not concluded, not over): the logo and favicon wear its color. */
  const soonest = computed(() => activeTrips.value.find((t) => t.end >= todayISO()) ?? null)
  const brandColor = computed(() => (soonest.value ? tripColor(soonest.value) : DEFAULT_BRAND))
  const booklets = computed(() =>
    trips.value.filter((t) => t.booklet).sort((a, b) => b.start.localeCompare(a.start)))
  const selected = computed(() => activeTrips.value.find((t) => t.id === selectedId.value) ?? activeTrips.value[0] ?? null)

  const byId = (id: string) => trips.value.find((t) => t.id === id)

  function select(id: string) { selectedId.value = id }

  function addTrip(input: { destination: string; accommodationLink?: string; start?: string; end?: string; undated?: boolean; colorIndex: number; color?: string; code?: string }): Trip {
    const destination = input.destination.trim()
    const undated = !!input.undated || !input.start || !input.end
    const start = undated ? UNDATED_START : input.start!
    const end = undated ? UNDATED_END : input.end! < start ? start : input.end!
    const trip: Trip = {
      id: uid(), destination, code: (input.code?.trim() || codeFromDestination(destination)).toUpperCase().slice(0, 3),
      start, end, ...(undated ? { undated: true } : {}), ...(input.accommodationLink ? { accommodationLink: input.accommodationLink } : {}), colorIndex: input.colorIndex,
      ...(normalizeHex(input.color) ? colorFields(input.color!) : {}),
      activities: [], ideas: [], todos: [], createdAt: Date.now(),
    }
    trips.value.push(trip)
    selectedId.value = trip.id
    adoptPool(trip)
    return trip
  }

  /** A trip takes over the ideas waiting in the pool of its color. */
  function adoptPool(trip: Trip) {
    const mine = pool.value.filter((i) => sameColor(i, trip))
    if (!mine.length) return
    for (const { colorIndex: _c, color: _k, from: _f, ...idea } of mine) trip.ideas.push(idea)
    pool.value = pool.value.filter((i) => !sameColor(i, trip))
  }

  function updateTrip(id: string, patch: Partial<Pick<Trip, 'destination' | 'code' | 'start' | 'end' | 'colorIndex' | 'color' | 'accommodationLink'>>) {
    const t = byId(id); if (!t) return
    const before = colorKey(t)
    if (t.undated && patch.start && patch.end) { // real dates arrive: day N of the placeholder week becomes day N of the trip
      const shift = daysBetween(t.start, patch.start)
      for (const a of t.activities) a.date = addDays(a.date, shift)
      t.undated = undefined
    }
    Object.assign(t, patch)
    if ('color' in patch || patch.colorIndex !== undefined) { // a preset has no custom color; a custom color keeps its nearest preset
      const fields: ColorFields = 'color' in patch && patch.color ? colorFields(patch.color) : { colorIndex: t.colorIndex }
      t.colorIndex = fields.colorIndex; t.color = fields.color
    }
    const recolored = colorKey(t) !== before
    if (recolored && !t.booklet) adoptPool(t)
    if (patch.destination !== undefined && patch.code === undefined) t.code = codeFromDestination(t.destination)
    if (t.end < t.start) t.end = t.start
    // keep activities inside the trip: move stragglers to the nearest valid day
    for (const a of t.activities) {
      if (a.date < t.start) a.date = t.start
      else if (a.date > t.end) a.date = t.end
    }
  }

  /** Settings -> Your colors: a color was changed. Every trip (also concluded ones) and waiting idea wearing `from` moves to `to`.
   *  `undo` puts back exactly what this call touched, so trips that already wore `to` stay as they are. */
  function recolor(from: string, to: string): { count: number; undo: () => void } {
    const n = normalizeHex(to); if (!n || normalizeHex(from) === n) return { count: 0, undo: () => {} }
    const worn = trips.value.filter((t) => colorKey(t) === from).map((t) => ({ id: t.id, colorIndex: t.colorIndex, color: t.color }))
    const waiting = pool.value.map((i) => ({ ...i }))
    for (const { id } of worn) updateTrip(id, { color: n })
    if (pool.value.some((i) => colorKey(i) === from)) {
      const fields = colorFields(n)
      pool.value = pool.value.map((i) => (colorKey(i) === from ? { ...i, colorIndex: fields.colorIndex, color: fields.color } : i))
    }
    const undo = () => {
      // Set directly, not through updateTrip: going back must not make a trip take ideas from the pool.
      for (const w of worn) { const t = byId(w.id); if (t) { t.colorIndex = w.colorIndex; t.color = w.color } }
      // Ideas that are still waiting get their old color back; ideas a trip picked up (and still holds as ideas) return to the pool.
      const old = new Map(waiting.map((i) => [i.id, i]))
      const restored = pool.value.map((i) => { const was = old.get(i.id); return was ? { ...i, colorIndex: was.colorIndex, color: was.color } : i })
      for (const w of worn) {
        const t = byId(w.id); if (!t) continue
        for (const idea of t.ideas) { const was = old.get(idea.id); if (was) restored.push(was) }
        t.ideas = t.ideas.filter((i) => !old.has(i.id))
      }
      pool.value = restored
    }
    return { count: worn.length, undo }
  }

  function deleteTrip(id: string) {
    markDeleted([id])
    trips.value = trips.value.filter((t) => t.id !== id)
    if (selectedId.value === id) selectedId.value = null
  }

  function wipeAll() { markDeleted(trips.value.map((t) => t.id)); trips.value = []; selectedId.value = null; pool.value = [] }

  /** `id` keeps an item's identity when it moves between plan and ideas: its photos hang on it. */
  function addActivity(tripId: string, a: Omit<Activity, 'id' | 'done'>, id?: string): Activity | undefined {
    const t = byId(tripId); if (!t) return
    const act: Activity = { ...a, title: a.title.trim(), id: id ?? uid(), done: false }
    t.activities.push(act)
    return act
  }
  /** Stamps or un-stamps. A day that has not started yet cannot be stamped; returns whether anything changed. */
  function toggleStamp(tripId: string, activityId: string): boolean {
    const a = byId(tripId)?.activities.find((x) => x.id === activityId); if (!a) return false
    if (!a.done && !canStampOn(a.date, todayISO())) return false
    a.done = !a.done
    a.doneAt = a.done ? Date.now() : undefined
    return true
  }
  /** Edit an activity in place (title, category, date, time). Pass time: undefined to clear it. */
  function updateActivity(tripId: string, activityId: string, patch: Partial<Pick<Activity, 'title' | 'category' | 'date' | 'time' | 'done' | 'doneAt' | 'link' | 'photo' | 'price' | 'currency'>>) {
    const t = byId(tripId); const a = t?.activities.find((x) => x.id === activityId); if (!t || !a) return
    Object.assign(a, patch)
    if (patch.title !== undefined) a.title = patch.title.trim()
    if (a.date < t.start) a.date = t.start
    else if (a.date > t.end) a.date = t.end
  }
  function moveActivity(tripId: string, activityId: string, date: string) {
    const a = byId(tripId)?.activities.find((x) => x.id === activityId); if (a) a.date = date
  }
  function removeActivity(tripId: string, activityId: string) {
    const t = byId(tripId); if (t) t.activities = t.activities.filter((a) => a.id !== activityId)
  }

  function addIdea(tripId: string, title: string, category: Category, time?: string, cost: Price = {}, id?: string): Idea | undefined {
    const t = byId(tripId); if (!t || !title.trim()) return
    const idea: Idea = { id: id ?? uid(), title: title.trim(), category, ...(time && isValidTime(time) ? { time } : {}), ...priceFields(cost) }
    t.ideas.push(idea)
    return idea
  }
  function removeIdea(tripId: string, ideaId: string) {
    const t = byId(tripId); if (t) t.ideas = t.ideas.filter((i) => i.id !== ideaId)
  }
  /** Drop an idea on a day: it becomes a planned activity. */
  function scheduleIdea(tripId: string, ideaId: string, date: string) {
    const t = byId(tripId); const idea = t?.ideas.find((i) => i.id === ideaId); if (!t || !idea) return
    addActivity(tripId, { title: idea.title, category: idea.category, date, ...priceFields(idea) }, idea.id)
    removeIdea(tripId, ideaId)
  }

  /** Switches whether a shared trip's to-dos go to the travel partner too. Off keeps them on your own devices. */
  function setTodosShared(id: string, on: boolean) {
    const t = byId(id); if (!t || !!t.todosShared === on) return
    t.todosShared = on || undefined
  }
  function addTodo(tripId: string, title: string): Todo | undefined {
    const t = byId(tripId); if (!t || !title.trim()) return
    const todo: Todo = { id: uid(), title: title.trim(), done: false }
    t.todos.push(todo)
    return todo
  }
  function toggleTodo(tripId: string, todoId: string) {
    const td = byId(tripId)?.todos.find((x) => x.id === todoId); if (td) td.done = !td.done
  }
  function renameTodo(tripId: string, todoId: string, title: string) {
    const td = byId(tripId)?.todos.find((x) => x.id === todoId); const next = title.trim()
    if (td && next) td.title = next
  }
  /** Puts a to-do back at its old place (undo of a delete). */
  function insertTodo(tripId: string, todo: Todo, index: number) {
    const t = byId(tripId); if (!t || t.todos.some((x) => x.id === todo.id)) return
    t.todos.splice(Math.max(0, Math.min(index, t.todos.length)), 0, { ...todo })
  }
  function removeTodo(tripId: string, todoId: string) {
    const t = byId(tripId); if (t) t.todos = t.todos.filter((x) => x.id !== todoId)
  }

  /** Turns a finished trip into a booklet. A trip whose dates are not over yet is left alone (returns false). */
  function concludeTrip(id: string, cover?: string): boolean {
    const t = byId(id); if (!t || !canConclude(t)) return false
    const photos = usePhotosStore()
    const kept = (a: Activity) => keptInBooklet(a, photos.forActivity(a.id).length > 0)
    const skipped = t.activities.filter((a) => !kept(a))
    const leftovers: Idea[] = [
      ...skipped.map((a) => ({ id: a.id, title: a.title, category: a.category, ...(a.time ? { time: a.time } : {}), ...priceFields(a) })),
      ...t.ideas,
    ]
    // The booklet keeps what was stamped or has a photo; everything else waits for the next trip of this color.
    t.activities = t.activities.filter(kept)
    t.ideas = []
    t.booklet = { createdAt: Date.now(), cover, skipped: skipped.length }
    carryOver(t, leftovers)
    return true
  }
  /**
   * Brings a concluded trip back as a live, editable trip (the booklet is dropped; the activities that moved to the pool stay there).
   * Returns the booklet it had, so the caller can offer Undo; undefined when there was nothing to restore.
   */
  function restoreTrip(id: string): Booklet | undefined {
    const t = byId(id); const booklet = t?.booklet
    if (!t || !booklet) return undefined
    t.booklet = undefined
    selectedId.value = t.id
    return booklet
  }
  /** Pins a trip to a spot on the travel map; without a place it goes back to the one its destination name stands for. */
  function setPlace(id: string, place: { lat: number; lon: number } | undefined) {
    const t = byId(id); if (!t) return
    t.place = place && isValidPlace(place) ? { lat: Math.round(place.lat * 100) / 100, lon: Math.round(place.lon * 100) / 100 } : undefined
  }
  function setBooklet(id: string, booklet: Booklet | undefined) { const t = byId(id); if (t) t.booklet = booklet }
  /** Leftovers go straight into a trip of the same color that is still to come; otherwise they wait in the pool. */
  function carryOver(from: Trip, ideas: Idea[]) {
    if (!ideas.length) return
    const next = activeTrips.value.find((x) => x.id !== from.id && sameColor(x, from) && x.end >= todayISO())
    if (next) { next.ideas.push(...ideas); return }
    const label = `${from.destination.trim() || from.code} ${from.start.slice(0, 4)}`
    pool.value.push(...ideas.map((i) => ({ ...i, colorIndex: from.colorIndex, ...(from.color ? { color: from.color } : {}), from: label })))
  }

  function removePoolIdea(id: string): PoolIdea | undefined {
    const found = pool.value.find((i) => i.id === id)
    if (found) pool.value = pool.value.filter((i) => i.id !== id)
    return found
  }
  /** Removes every waiting idea of one color (or all); returns them so the caller can offer undo. */
  function clearPool(color?: number | string): PoolIdea[] { // a preset index, or a color key (see colorKey)
    const key = typeof color === 'number' ? colorKey({ colorIndex: color }) : color
    const gone = pool.value.filter((i) => key === undefined || colorKey(i) === key)
    pool.value = pool.value.filter((i) => !gone.includes(i))
    return gone
  }
  function restorePoolIdeas(items: PoolIdea[]) {
    const have = new Set(pool.value.map((i) => i.id))
    pool.value.push(...items.filter((i) => !have.has(i.id)))
  }

  /** Replace everything (import). Validates shape so invalid files cannot corrupt state. */
  function replaceAll(next: Trip[], nextPool: PoolIdea[] = []) {
    const keep = new Set(next.map((t) => t.id))
    markDeleted(trips.value.filter((t) => !keep.has(t.id)).map((t) => t.id))
    trips.value = next; selectedId.value = null; pool.value = nextPool }

  const daysToGo = (t: Trip, today = todayISO()) => daysBetween(today, t.start)
  const isOngoing = (t: Trip, today = todayISO()) => t.start <= today && today <= t.end
  const dayCount = (t: Trip) => daysBetween(t.start, t.end) + 1

  return {
    trips, pool, deleted, selectedId, saveFailed, activeTrips, soonest, brandColor, booklets, selected, byId, select, addTrip, updateTrip, recolor, deleteTrip, wipeAll,
    addActivity, toggleStamp, updateActivity, moveActivity, removeActivity, addIdea, removeIdea, scheduleIdea,
    outbound, setTodosShared, addTodo, toggleTodo, renameTodo, removeTodo, insertTodo, concludeTrip, restoreTrip, setPlace, setBooklet, removePoolIdea, clearPool, restorePoolIdeas, replaceAll, snapshot, applySnapshot, setShared, markShared, adoptSharedTrip, unshareLocal, sharedTrips, sharedRevs, sharedDeletes, daysToGo, isOngoing, dayCount,
  }
})
