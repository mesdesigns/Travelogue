import { useI18n } from 'vue-i18n'
import type { Activity, Category, Idea } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { formatWeekdayDate } from '@/utils/dates'
import { priceFields } from '@/utils/money'
import { resolveDrop, type Period } from '@/utils/planner'

/** Planner/Today mutations with toasts + undo. All persistence goes through the trips store. */
export function usePlannerActions(tripId: () => string) {
  const store = useTripsStore()
  const toast = useToastStore()
  const { t, locale } = useI18n()
  const dayLabel = (iso: string) => formatWeekdayDate(iso, locale.value)

  function restoreActivity(a: Activity) {
    const { id, done, doneAt, ...fields } = a // everything it had comes back: link, photo, price
    const re = store.addActivity(tripId(), fields, id)
    if (re && done) store.updateActivity(tripId(), re.id, { done: true, doneAt })
  }

  function deleteActivity(a: Activity) {
    const snap = { ...a }
    store.removeActivity(tripId(), a.id)
    toast.show(t('planner.toast.activityDeleted', { title: snap.title }), { undo: () => restoreActivity(snap) })
  }
  function deleteIdea(i: Idea) {
    const snap = { ...i }
    store.removeIdea(tripId(), i.id)
    toast.show(t('planner.toast.ideaDeleted', { title: snap.title }), { undo: () => store.addIdea(tripId(), snap.title, snap.category, snap.time, snap, snap.id) })
  }

  /** Move an activity to a day (and part of the day). Undo restores date and time. */
  function moveActivity(a: Activity, date: string, period?: Period) {
    const before = { date: a.date, time: a.time }
    const next = resolveDrop(a, date, period)
    if (next.date === before.date && next.time === before.time) return
    store.updateActivity(tripId(), a.id, { date: next.date, time: next.time })
    toast.show(t('planner.toast.movedTo', { date: dayLabel(next.date) }), { undo: () => store.updateActivity(tripId(), a.id, before) })
  }

  /** Drop an idea on a day. */
  function scheduleIdea(i: Idea, date: string, period?: Period) {
    // An idea written with a time ("... at 17:30") keeps it when it lands in a matching part of the day.
    const { time } = resolveDrop({ date, time: i.time }, date, period)
    const act = store.addActivity(tripId(), { title: i.title, category: i.category, date, time, ...priceFields(i) }, i.id)
    store.removeIdea(tripId(), i.id)
    toast.show(t('planner.sheet.planned', { date: dayLabel(date) }), {
      undo: () => { if (act) store.removeActivity(tripId(), act.id); store.addIdea(tripId(), i.title, i.category, i.time, i, i.id) },
    })
  }

  /** Drop an activity on the Ideas chip: it goes back to the pool. */
  function activityToIdeas(a: Activity) {
    const snap = { ...a }
    store.removeActivity(tripId(), a.id)
    store.addIdea(tripId(), snap.title, snap.category, snap.time, snap, snap.id)
    toast.show(t('planner.toast.movedToIdeas'), {
      undo: () => {
        const ideas = store.byId(tripId())?.ideas
        const last = ideas?.[ideas.length - 1]
        if (last) store.removeIdea(tripId(), last.id)
        restoreActivity(snap)
      },
    })
  }

  function addIdea(title: string, category: Category, time?: string) {
    const idea = store.addIdea(tripId(), title, category, time)
    if (idea) toast.show(t('planner.drawer.added'))
    return idea
  }

  return { deleteActivity, deleteIdea, moveActivity, scheduleIdea, activityToIdeas, addIdea, restoreActivity, dayLabel }
}
