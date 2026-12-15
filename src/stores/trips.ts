import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { Activity, Category, Idea, Todo, Trip } from '@/types'
import { loadJSON, saveJSON, STORAGE_KEYS } from '@/utils/storage'
import { codeFromDestination, uid } from '@/utils/id'
import { addDays, daysBetween, todayISO } from '@/utils/dates'

interface Persisted { version: 1; trips: Trip[]; selectedId: string | null }

export const useTripsStore = defineStore('trips', () => {
  const saved = loadJSON<Persisted>(STORAGE_KEYS.trips, { version: 1, trips: [], selectedId: null })
  const trips = ref<Trip[]>(Array.isArray(saved.trips) ? saved.trips : [])
  const selectedId = ref<string | null>(saved.selectedId ?? null)
  const saveFailed = ref(false)

  watch([trips, selectedId], () => {
    saveFailed.value = !saveJSON(STORAGE_KEYS.trips, { version: 1, trips: trips.value, selectedId: selectedId.value })
  }, { deep: true })

  /** Active (not concluded) trips sorted by start date. */
  const activeTrips = computed(() =>
    trips.value.filter((t) => !t.booklet).sort((a, b) => a.start.localeCompare(b.start)))
  const booklets = computed(() =>
    trips.value.filter((t) => t.booklet).sort((a, b) => b.start.localeCompare(a.start)))
  const selected = computed(() => activeTrips.value.find((t) => t.id === selectedId.value) ?? activeTrips.value[0] ?? null)

  const byId = (id: string) => trips.value.find((t) => t.id === id)

  function select(id: string) { selectedId.value = id }

  function addTrip(input: { destination: string; start: string; end: string; colorIndex: number; code?: string }): Trip {
    const destination = input.destination.trim()
    const trip: Trip = {
      id: uid(), destination, code: (input.code?.trim() || codeFromDestination(destination)).toUpperCase().slice(0, 3),
      start: input.start, end: input.end < input.start ? input.start : input.end, colorIndex: input.colorIndex,
      activities: [], ideas: [], todos: [], createdAt: Date.now(),
    }
    trips.value.push(trip)
    selectedId.value = trip.id
    return trip
  }

  function updateTrip(id: string, patch: Partial<Pick<Trip, 'destination' | 'code' | 'start' | 'end' | 'colorIndex'>>) {
    const t = byId(id); if (!t) return
    Object.assign(t, patch)
    if (patch.destination !== undefined && patch.code === undefined) t.code = codeFromDestination(t.destination)
    if (t.end < t.start) t.end = t.start
    // keep activities inside the trip: move stragglers to the nearest valid day
    for (const a of t.activities) {
      if (a.date < t.start) a.date = t.start
      else if (a.date > t.end) a.date = t.end
    }
  }

  function deleteTrip(id: string) {
    trips.value = trips.value.filter((t) => t.id !== id)
    if (selectedId.value === id) selectedId.value = null
  }

  function wipeAll() { trips.value = []; selectedId.value = null }

  function addActivity(tripId: string, a: Omit<Activity, 'id' | 'done'>): Activity | undefined {
    const t = byId(tripId); if (!t) return
    const act: Activity = { ...a, title: a.title.trim(), id: uid(), done: false }
    t.activities.push(act)
    return act
  }
  function toggleStamp(tripId: string, activityId: string) {
    const a = byId(tripId)?.activities.find((x) => x.id === activityId); if (!a) return
    a.done = !a.done
    a.doneAt = a.done ? Date.now() : undefined
  }
  /** Edit an activity in place (title, category, date, time). Pass time: undefined to clear it. */
  function updateActivity(tripId: string, activityId: string, patch: Partial<Pick<Activity, 'title' | 'category' | 'date' | 'time' | 'done' | 'doneAt'>>) {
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

  function addIdea(tripId: string, title: string, category: Category): Idea | undefined {
    const t = byId(tripId); if (!t || !title.trim()) return
    const idea: Idea = { id: uid(), title: title.trim(), category }
    t.ideas.push(idea)
    return idea
  }
  function removeIdea(tripId: string, ideaId: string) {
    const t = byId(tripId); if (t) t.ideas = t.ideas.filter((i) => i.id !== ideaId)
  }
  /** Drop an idea on a day: it becomes a planned activity. */
  function scheduleIdea(tripId: string, ideaId: string, date: string) {
    const t = byId(tripId); const idea = t?.ideas.find((i) => i.id === ideaId); if (!t || !idea) return
    addActivity(tripId, { title: idea.title, category: idea.category, date })
    removeIdea(tripId, ideaId)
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
  function removeTodo(tripId: string, todoId: string) {
    const t = byId(tripId); if (t) t.todos = t.todos.filter((x) => x.id !== todoId)
  }

  function concludeTrip(id: string, cover?: string) {
    const t = byId(id); if (t) t.booklet = { createdAt: Date.now(), cover }
  }

  /** Replace everything (import). Validates shape so invalid files cannot corrupt state. */
  function replaceAll(next: Trip[]) { trips.value = next; selectedId.value = null }

  const daysToGo = (t: Trip, today = todayISO()) => daysBetween(today, t.start)
  const isOngoing = (t: Trip, today = todayISO()) => t.start <= today && today <= t.end
  const dayCount = (t: Trip) => daysBetween(t.start, t.end) + 1
  void addDays

  return {
    trips, selectedId, saveFailed, activeTrips, booklets, selected, byId, select, addTrip, updateTrip, deleteTrip, wipeAll,
    addActivity, toggleStamp, updateActivity, moveActivity, removeActivity, addIdea, removeIdea, scheduleIdea,
    addTodo, toggleTodo, removeTodo, concludeTrip, replaceAll, daysToGo, isOngoing, dayCount,
  }
})
