<script setup lang="ts">
// Days: one screen on every layout, read like a quest log. Editing is there but faint until used: tap a line to edit or move it,
// hold (or mouse-drag) to pick it up, "+" on a part of the day to add. Layouts differ only in where things sit.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhPlus, PhCaretDown, PhLightbulb, PhBed, PhReceipt, PhMoon, PhSun, PhSunHorizon } from '@phosphor-icons/vue'
import type { Activity, Category, Idea } from '@/types'
import TripCover from '@/components/trip/TripCover.vue'
import QuestItem from '@/components/trip/QuestItem.vue'
import SlimTripRow from '@/components/trip/SlimTripRow.vue'
import SlotSheet from '@/components/trip/SlotSheet.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import PlannerDayChip from '@/components/trip/PlannerDayChip.vue'
import TodoItem from '@/components/trip/TodoItem.vue'
import IdeasDrawer from '@/components/trip/IdeasDrawer.vue'
import IdeasPanel from '@/components/trip/IdeasPanel.vue'
import AddActivitySheet from '@/components/trip/AddActivitySheet.vue'
import TripSheet from '@/components/trip/TripSheet.vue'
import DayDial from '@/components/trip/DayDial.vue'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { useSettingsStore } from '@/stores/settings'
import { useDragToDay, type DragKind, type DropTarget } from '@/composables/useDragToDay'
import { usePlannerActions } from '@/composables/usePlannerActions'
import { useKeyboardOpen } from '@/composables/useKeyboardOpen'
import { useHideDock } from '@/composables/useDockHidden'
import { useLayout } from '@/composables/useLayout'
import { useTripNavAction } from '@/composables/useTripNav'
import { useShortcutAction } from '@/composables/useShortcuts'
import { pullOf } from '@/composables/useDockPull'
import { scrollBehavior } from '@/utils/motion'
import { haptic } from '@/utils/haptics'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatRangeWithYear, formatWeekdayDate, todayISO } from '@/utils/dates'
import { safeLink } from '@/utils/links'
import { formatTotal } from '@/utils/money'
import { activitiesOn, DEFAULT_PERIOD_TIME, dayNumberOf, focusDay, groupByPeriod, periodOf, nextActivity, pad2, PERIODS, resolveDrop, tripDays, type Period } from '@/utils/planner'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const { isDesktop, isMobile: phone } = useLayout()
// Desktop: the ideas are a big drawer docked to the bottom edge (IdeasPanel). Phones and tablets use the bottom sheet (IdeasDrawer), bigger on tablets.
const docked = isDesktop
const store = useTripsStore()
const toast = useToastStore()
const settingsStore = useSettingsStore()
const actions = usePlannerActions(() => props.id)
const keyboardOpen = useKeyboardOpen()
const panel = ref<InstanceType<typeof IdeasPanel> | null>(null)
const ideasH = ref(0) // the tray's real height: the page keeps that much room below its content, so nothing hides behind it

const trip = computed(() => store.byId(props.id))
watchEffect(() => { if (trip.value) store.select(trip.value.id) })

const today = todayISO()
const focus = computed(() => (trip.value ? focusDay(trip.value, today) : null))
const days = computed(() => (trip.value ? tripDays(trip.value) : []))

// ---- the day
const selected = ref('')
function initialDay() {
  const q = typeof route.query.day === 'string' ? route.query.day : ''
  if (q && days.value.includes(q)) return q
  const f = focus.value
  if (f && days.value.includes(f.date)) return f.date
  return days.value[0] ?? ''
}
selected.value = initialDay()
watch(days, (d) => { if (!d.includes(selected.value)) selected.value = d[0] ?? '' })
const onFocusDay = computed(() => selected.value === focus.value?.date)
const dayActivities = computed(() => (trip.value ? activitiesOn(trip.value, selected.value) : []))
const periods = computed(() => groupByPeriod(dayActivities.value))
// what is planned costs, per day and for the whole trip (ideas are not planned, so they do not count)
const dayTotal = computed(() => formatTotal(dayActivities.value, locale.value))
const tripTotal = computed(() => formatTotal(trip.value?.activities ?? [], locale.value))

// ---- ideas: the drawer (phones, tablets) or the docked panel (desktop), opened by the Ideas chip, the dock shortcut, N or ?ideas=1
const ideasOpen = ref(route.query.ideas === '1')
watch(() => route.query.ideas, async (q) => {
  if (q !== '1') return
  ideasOpen.value = true
  await nextTick()
  panel.value?.focus()
})
function openIdeas() { if (ideasOpen.value) void closeIdeas(); else void openPlan() }
const openPlan = async () => {
  cancelMove()
  ideasOpen.value = true
  await nextTick()
  if (docked.value) panel.value?.focus()
}
const dropIdeasQuery = () => { if (route.query.ideas) void router.replace({ query: { ...route.query, ideas: undefined } }) }
async function closeIdeas() {
  ideasOpen.value = false
  dropIdeasQuery()
  await nextTick()
  document.querySelector<HTMLElement>('[data-testid="ideas-chip"]')?.focus()
}
// ---- headings
const heading = computed(() => (selected.value && trip.value ? (trip.value.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, selected.value) }) : formatWeekdayDate(selected.value, locale.value)) : ''))
const badge = computed(() => {
  if (!trip.value || !selected.value || trip.value.undated) return ''
  if (selected.value === todayISO()) return t('planner.dayBadge.today')
  if (selected.value === trip.value.start) return t('planner.dayBadge.first')
  if (selected.value === trip.value.end) return t('planner.dayBadge.last')
  return t('planner.dayBadge.n', { n: dayNumberOf(trip.value, selected.value) })
})
const accommodationUrl = computed(() => safeLink(trip.value?.accommodationLink))
const ticketTitle = computed(() => {
  const f = focus.value; if (!f) return ''
  if (trip.value?.undated) return t('home.noDates')
  if (f.phase === 'before') return f.daysToGo === 0 ? t('today.ticket.startsToday') : t('today.ticket.daysToGo', { n: f.daysToGo }, f.daysToGo)
  if (f.phase === 'during') return t('today.ticket.dayOf', { n: f.dayNumber, total: f.dayCount })
  return t('today.ticket.ended')
})
const ticketSubtitle = computed(() => (trip.value?.undated ? t('trips.addDates') : trip.value ? formatRangeWithYear(trip.value.start, trip.value.end, locale.value) : ''))

// ---- sheets: one sheet for adding and editing activities and for ideas
const sheet = reactive<{ open: boolean; mode: 'add' | 'edit' | 'idea'; activityId?: string; ideaId?: string; time?: string }>({ open: false, mode: 'add' })
const tripOpen = ref(false)
const openActivity = (id: string) => { if (!movingId.value) Object.assign(sheet, { open: true, mode: 'edit', activityId: id, ideaId: undefined }) }
const openIdea = (id: string) => Object.assign(sheet, { open: true, mode: 'idea', ideaId: id, activityId: undefined })
// ---- an idea picked up in the tray: the day shows where it can go
const pickedId = ref('')
const picked = computed(() => trip.value?.ideas.find((i) => i.id === pickedId.value))
const pickUp = (id: string) => { pickedId.value = pickedId.value === id ? '' : id }
function pickedDetails() { const id = pickedId.value; pickedId.value = ''; openIdea(id) }
watch(ideasOpen, (o) => { if (!o) pickedId.value = '' })
// When the tray comes up, the day moves up out of its way: dial at the top, then the three parts. Only ever towards the day.
const dialRow = ref<HTMLElement | null>(null)
let showDay = false
watch(ideasOpen, (o) => { showDay = o; if (!o) ideasH.value = 0 }, { immediate: true })
watch(ideasH, async (h) => {
  if (!h || !showDay || !dialRow.value) return
  showDay = false
  await nextTick()
  const bar = isDesktop.value ? 64 : 4 // the desktop top bar stays over the page
  const top = dialRow.value.getBoundingClientRect().top + window.scrollY - bar
  const last = root.value?.querySelector('[data-drop-period="evening"]')?.getBoundingClientRect().bottom ?? 0
  if (top > window.scrollY && last > window.innerHeight - h - 16) window.scrollTo({ top, behavior: scrollBehavior() })
})
useTripNavAction(() => { if (ideasOpen.value && !docked.value) ideasOpen.value = false; else void openPlan() })
useShortcutAction(() => { void openPlan() })

// ---- a line that was just added or moved lights up for a moment, so the eye finds it
const landedId = ref('')
let landTimer: ReturnType<typeof setTimeout> | undefined
function land(id?: string) {
  clearTimeout(landTimer)
  landedId.value = id ?? ''
  landTimer = setTimeout(() => { landedId.value = '' }, 1400)
}
onBeforeUnmount(() => clearTimeout(landTimer))
/** Runs a change that creates one activity and lights it up. */
function landingNew(change: () => void) {
  const before = new Set(trip.value?.activities.map((a) => a.id))
  change()
  land(trip.value?.activities.find((a) => !before.has(a.id))?.id)
}

// ---- drag & drop
const root = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const { drag, over, attach } = useDragToDay({
  root, ghost,
  ghostMax: () => (phone.value ? 240 : 320),
  onDrop(kind: DragKind, id: string, target: DropTarget) {
    const tr = trip.value; if (!tr) return
    if (kind === 'activity') {
      const a = tr.activities.find((x) => x.id === id); if (!a) return
      if (target.ideas) actions.activityToIdeas(a)
      else if (target.date) { actions.moveActivity(a, target.date, target.period as never); land(a.id) }
    } else {
      const i = tr.ideas.find((x) => x.id === id); if (!i || !target.date) return
      landingNew(() => actions.scheduleIdea(i, target.date!, target.period as never))
    }
  },
})
onMounted(() => {
  attach()
  nextTick(() => { if (route.query.ideas === '1') panel.value?.focus() })
})
// Hovering another day for half a second while dragging turns the dial to it.
const overDay = computed(() => (over.value && !over.value.ideas && !over.value.period ? over.value.date : undefined))
let dwell: ReturnType<typeof setTimeout> | undefined
watch(overDay, (d) => {
  clearTimeout(dwell)
  if (d && d !== selected.value) dwell = setTimeout(() => { selected.value = d }, 500)
})
const draggingActivity = computed(() => drag.value?.kind === 'activity')
// The "Move to ideas" tray takes the dock's place, unless the docked panel is open and is the drop spot itself.
const trayShown = computed(() => draggingActivity.value && !ideasOpen.value)
useHideDock(trayShown)
const dragged = computed(() => {
  if (!drag.value || !trip.value) return null
  return drag.value.kind === 'idea' ? trip.value.ideas.find((i) => i.id === drag.value!.id) : trip.value.activities.find((a) => a.id === drag.value!.id)
})
const isOver = (date?: string, period?: string) => !!over.value && !over.value.ideas && over.value.date === date && (period === undefined || over.value.period === period)

// ---- the day as a quest log. "Next" moves on by itself while the screen stays open.
const clock = () => { const d = new Date(); return { date: todayISO(), time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}` } }
const now = ref(clock())
const tick = setInterval(() => { now.value = clock() }, 30_000)
onBeforeUnmount(() => clearInterval(tick))
const nextId = computed(() => (trip.value ? nextActivity(trip.value, now.value)?.id : undefined))
const isPast = (a: Activity) => !trip.value?.undated && (a.date < now.value.date || (a.date === now.value.date && !!a.time && a.time < now.value.time))
// ---- add straight into a part of the day
const slot = reactive<{ open: boolean; period: Period }>({ open: false, period: 'morning' })
const openSlot = (p: Period) => Object.assign(slot, { open: true, period: p })
function addToSlot(title: string, category: Category, time?: string) {
  const act = store.addActivity(props.id, { title, category, date: selected.value, time })
  slot.open = false
  land(act?.id)
  if (act) toast.show(t('planner.sheet.added'), { undo: () => store.removeActivity(props.id, act.id) })
}
function pickIdea(i: Idea) {
  landingNew(() => actions.scheduleIdea(i, selected.value, slot.period))
  slot.open = false
}
async function slotDetails() {
  const time = DEFAULT_PERIOD_TIME[slot.period]
  slot.open = false
  await nextTick()
  Object.assign(sheet, { open: true, mode: 'add', activityId: undefined, ideaId: undefined, time })
}

// ---- pick an activity up, then tap where it goes (the dial still switches days)
const movingId = ref('')
const moving = computed(() => (movingId.value ? trip.value?.activities.find((a) => a.id === movingId.value) : undefined))
useHideDock(computed(() => !!moving.value))
/** While dragging: the time the thing would get if it were let go in this part of the day. */
const dragTime = (p: Period) => (drag.value && dragged.value ? resolveDrop({ date: selected.value, time: dragged.value.time }, selected.value, p).time : undefined)
const ZONE_ICONS = { morning: PhSunHorizon, afternoon: PhSun, evening: PhMoon }
const isHere = (p: Period) => !!moving.value && moving.value.date === selected.value && periodOf(moving.value.time) === p
/** What the activity will say after the move, only when its time changes: nothing happens to a time unannounced. */
function newTime(p: Period) {
  const a = moving.value; if (!a) return ''
  const next = resolveDrop(a, selected.value, p)
  return next.time === a.time ? '' : (next.time ?? t('days.move.noTime'))
}
const placeName = (p: Period) => [t(`planner.period.${p}`), newTime(p)].filter(Boolean).join(', ')
const focusActivity = (id: string) => document.querySelector<HTMLElement>(`[data-testid="days-view"] [data-id="${id}"]`)?.focus()
async function startMove(id: string) {
  sheet.open = false
  ideasOpen.value = false
  movingId.value = id
  await nextTick()
  document.querySelector<HTMLElement>('[data-move-here]')?.focus()
}
async function cancelMove() {
  const id = movingId.value; if (!id) return
  movingId.value = ''
  await nextTick()
  focusActivity(id)
}
async function placeIn(p: Period) {
  const a = moving.value; if (!a) return
  haptic('success')
  actions.moveActivity(a, selected.value, p)
  land(a.id)
  await cancelMove()
}
function moveToIdeas() {
  const a = moving.value; if (!a || a.done) return
  movingId.value = ''
  actions.activityToIdeas(a)
}
function onMoveKey(e: KeyboardEvent) { if (e.key === 'Escape' && !e.defaultPrevented && moving.value) void cancelMove() }
window.addEventListener('keydown', onMoveKey)
onBeforeUnmount(() => window.removeEventListener('keydown', onMoveKey))

// ---- put the picked idea where it was tapped
const placing = computed(() => !!moving.value || !!picked.value)
function ideaTime(p: Period) { const i = picked.value; return i ? resolveDrop({ date: selected.value, time: i.time }, selected.value, p).time : undefined }
function putIn(p: Period) {
  const i = picked.value; if (!i) return
  haptic('success')
  pickedId.value = ''
  landingNew(() => actions.scheduleIdea(i, selected.value, p))
}
const putName = (p: Period) => [t(`planner.period.${p}`), ideaTime(p)].filter(Boolean).join(', ')
watch(drag, (d) => { if (d) pickedId.value = '' })

/** Where a drop would land, and the time it would get. Written on the dragged card, which nothing covers. */
const dropLabel = computed(() => {
  const item = dragged.value, target = over.value
  if (!item || !target) return ''
  if (target.ideas) return t('days.drop.toIdeas')
  if (!target.date) return ''
  if (!target.period) return formatWeekdayDate(target.date, locale.value)
  const p = target.period as Period
  const time = resolveDrop({ date: target.date, time: item.time }, target.date, p).time
  return [t(`planner.period.${p}`), time === item.time ? '' : (time ?? t('days.move.noTime'))].filter(Boolean).join(' · ')
})

// ---- to-dos
const todoScope = computed(() => {
  const tr = trip.value
  if (tr?.shared) return t(tr.todosShared ? 'today.todo.scopeShared' : 'today.todo.scopeMine')
  return t(settingsStore.state.account ? 'today.todo.scopeDevices' : 'today.todo.scopeLocal')
})
const newTodo = ref('')
const showDone = ref(false)
const justDone = reactive(new Set<string>()) // ticked a moment ago: shown green, then gone
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const openTodos = computed(() => trip.value?.todos.filter((x) => !x.done || justDone.has(x.id)) ?? [])
const doneTodos = computed(() => trip.value?.todos.filter((x) => x.done && !justDone.has(x.id)) ?? [])
function addTodo() {
  if (!newTodo.value.trim()) return
  store.addTodo(props.id, newTodo.value)
  newTodo.value = ''
}
function removeTodo(id: string) {
  const list = trip.value?.todos; if (!list) return
  const index = list.findIndex((x) => x.id === id); if (index < 0) return
  const snapshot = { ...list[index] }
  clearTimeout(timers.get(id)); justDone.delete(id)
  store.removeTodo(props.id, id)
  toast.show(t('today.todo.removed', { title: snapshot.title }), { undo: () => store.insertTodo(props.id, snapshot, index) })
}
function toggleTodo(id: string) {
  const td = trip.value?.todos.find((x) => x.id === id); if (!td) return
  const wasDone = td.done
  store.toggleTodo(props.id, id)
  clearTimeout(timers.get(id))
  if (wasDone) { justDone.delete(id); return }
  justDone.add(id)
  timers.set(id, setTimeout(() => justDone.delete(id), 900))
  toast.show(t('today.todo.doneToast', { title: td.title }), { undo: () => { justDone.delete(id); if (trip.value?.todos.find((x) => x.id === id)?.done) store.toggleTodo(props.id, id) } })
}
</script>

<template>
  <main
    v-if="trip && focus" ref="root" data-testid="days-view"
    class="relative flex flex-col gap-6 pt-6 transition-[padding-bottom] duration-[320ms] ease-emphasized mobile:gap-4 mobile:pt-4 roomy:grid roomy:grid-cols-[minmax(0,1fr)_360px] roomy:grid-rows-[auto_1fr] roomy:items-start roomy:gap-x-12"
    :class="[drag ? 'select-none' : '', ideasOpen ? '' : 'pb-[200px] desktop:pb-16']"
    :style="ideasOpen ? { paddingBottom: `${ideasH + 32}px` } : undefined"
  >
    <!-- the trip: a ticket (desktop: the same cover as on Home). Wide layouts: it tops the right rail. -->
    <div class="flex min-w-0 flex-col gap-3 roomy:col-start-2 roomy:row-start-1">
      <div v-if="isDesktop" class="flex flex-col gap-3" data-testid="trip-cover-row">
        <button
          type="button" :aria-label="t('today.ticket.open')" data-testid="trip-cover"
          class="lift block h-[208px] w-full rounded-3xl text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="tripOpen = true"
        ><TripCover compact :trip="trip" :status="ticketTitle" /></button>
        <a
          v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="t('trips.accommodation.openLabel')" data-testid="accommodation-link"
          class="state flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-card px-3 text-base text-ink outline-offset-2 transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-card-deep focus-visible:outline-2 focus-visible:outline-ink"
        ><PhBed :size="24" aria-hidden="true" />{{ t('trips.accommodation.open') }}</a>
      </div>
      <SlimTripRow
        v-else :trip="trip" :title="ticketTitle" :subtitle="ticketSubtitle" :label="t('today.ticket.open')"
        :accommodation-url="accommodationUrl" :accommodation-label="t('trips.accommodation.openLabel')" @open="tripOpen = true"
      />
    </div>

    <!-- the day -->
    <section class="flex min-w-0 flex-col gap-6 mobile:gap-3 roomy:col-start-1 roomy:row-span-2 roomy:row-start-1" :aria-label="heading">
      <div ref="dialRow" class="-mb-7 flex items-start gap-3 mobile:-mb-7"> <!-- the dial's box is taller than its arc -->
        <PlannerDayChip
          :top="t('planner.ideasChip')" :value="trip.ideas.length" :selected="ideasOpen" :label="t('planner.ideasChipLabel', { n: trip.ideas.length })"
          drop-ideas data-drawer-ignore :over="!!over?.ideas" class="mt-4" data-testid="ideas-chip" @click="openIdeas"
        />
        <DayDial :trip="trip" :model-value="selected" :over-date="overDay" @update:model-value="selected = $event" />
      </div>

      <div class="flex min-h-11 items-center gap-3">
        <TripDayHeader class="min-w-0 flex-1" :title="heading" :badge="badge" :color-index="trip.colorIndex" :color="trip.color" />
      </div>

      <p v-if="trip.undated" class="-mt-3 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        {{ t('today.heading.noDate') }}
        <button type="button" data-testid="add-date" class="press inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" @click="tripOpen = true">{{ t('trips.addDates') }}</button>
      </p>
      <p v-if="drag" class="sr-only" aria-live="polite">{{ t('planner.drag.moved', { title: dragged?.title ?? '' }) }}</p>

      <!-- the quest log: three self-contained parts of the day; a thread only ties together activities of the same part -->
      <div class="flex flex-col" :class="drag ? 'quest-dragging' : ''" role="group" :aria-label="t('today.activities')">
        <section
          v-for="p in PERIODS" :key="p" :data-drop-date="selected" :data-drop-period="p" :aria-label="t(`planner.period.${p}`)"
          class="quest-zone flex flex-col rounded-2xl px-1" :class="[isOver(selected, p) ? 'is-over' : '', periods[p].length ? 'pb-2' : 'min-h-18 pb-1']"
        >
          <!-- headings start where the names do. On very narrow screens the move button drops under the heading rather than off the page. -->
          <div class="relative flex min-h-11 flex-wrap items-center justify-between gap-x-3 pl-24">
            <!-- while dragging each block has the same header: a sign for the part of the day in the time column, its name, its time -->
            <span v-if="drag" data-testid="zone-icon" class="absolute inset-y-0 left-2 flex w-11 items-center" :class="isOver(selected, p) ? 'text-ink' : 'text-muted'" aria-hidden="true"><component :is="ZONE_ICONS[p]" :size="20" :weight="isOver(selected, p) ? 'fill' : 'regular'" /></span>
            <h3 class="text-xs font-medium uppercase tracking-wider transition-colors" :class="isOver(selected, p) ? 'text-ink' : 'text-muted'">{{ t(`planner.period.${p}`) }}</h3>
            <!-- while dragging, the "+" steps aside; the heading row keeps its height, so nothing shifts under the finger -->
            <!-- One place for what a part of the day can do: "+" to add, or "here" while something is waiting for a spot.
                 Same row, same height, so nothing shifts. While dragging it steps aside. -->
            <span v-if="drag && dragTime(p)" data-testid="zone-time" class="mr-2 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums transition-colors" :class="isOver(selected, p) ? 'bg-ink text-on-accent' : 'bg-card-deep text-ink'">{{ dragTime(p) }}</span>
            <span v-else-if="drag" />
            <span v-else-if="moving && isHere(p)" class="ml-auto whitespace-nowrap pr-2 text-xs text-muted">{{ t('days.move.current') }}</span>
            <button
              v-else-if="placing" type="button" data-move-here :aria-label="picked ? t('days.slot.putLabel', { place: putName(p) }) : t('days.move.hereLabel', { place: placeName(p) })"
              class="press ml-auto flex min-h-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-dashed border-ink/50 px-3 text-sm font-medium text-ink outline-offset-[-2px] hover:bg-card focus-visible:outline-2 focus-visible:outline-ink" @click="picked ? putIn(p) : placeIn(p)"
            >{{ t('days.here') }}<span v-if="picked ? ideaTime(p) : newTime(p)" class="tabular-nums">· {{ picked ? ideaTime(p) : newTime(p) }}</span></button>
            <button
              v-else type="button" :aria-label="t('days.slot.addTo', { period: t(`planner.period.${p}`) })"
              class="press flex size-11 items-center justify-center rounded-full text-muted outline-offset-[-2px] hover:text-ink focus-visible:outline-2 focus-visible:outline-ink" @click="openSlot(p)"
            ><PhPlus :size="18" aria-hidden="true" /></button>
          </div>
          <!-- an empty part of the day asks for something, written where an activity would be, with an unfilled marker.
               A second way in for pointers only: keyboards and screen readers use the "+" above. While something is being
               dragged or placed it is only hidden, so nothing moves under the finger. -->
          <button
            v-if="!periods[p].length" type="button" tabindex="-1" aria-hidden="true" :data-testid="`slot-hint-${p}`"
            class="press flex min-h-11 items-center gap-3 rounded-2xl px-2 text-left text-sm text-muted" :class="drag || placing ? 'invisible' : ''" @click="openSlot(p)"
          >
            <span class="w-11 shrink-0" />
            <span class="flex w-5 shrink-0 justify-center"><span class="size-2.5 rounded-full border border-dashed border-stamp" /></span>
            <span class="min-w-0">{{ t(`days.slotHint.${p}`) }}</span>
          </button>
          <ul v-if="periods[p].length" class="flex flex-col" :aria-label="t(`planner.period.${p}`)">
            <li v-for="(a, j) in periods[p]" :key="a.id" class="rounded-2xl" :class="movingId === a.id ? 'ring-2 ring-ink' : ''">
              <QuestItem
                :activity="a" :next="a.id === nextId" :past="isPast(a)" :first="j === 0" :last="j === periods[p].length - 1"
                :draggable="!placing" :dragging="drag?.id === a.id" :landed="landedId === a.id" @open="openActivity(a.id)"
              />
            </li>
          </ul>
        </section>
      </div>
      <!-- what it adds up to, below a tear line: icon in the time column, labels under the names, amounts under the prices -->
      <div v-if="tripTotal" class="flex items-center border-t border-dashed border-line pb-2 pl-3 pr-[17px] pt-3 text-sm tabular-nums text-muted mobile:mb-2" data-testid="price-totals">
        <span class="flex w-11 shrink-0 justify-center" aria-hidden="true"><PhReceipt :size="18" /></span>
        <dl class="ml-11 flex min-w-0 flex-1 flex-col gap-1">
          <div v-if="dayTotal" class="flex justify-between gap-3 text-ink"><dt>{{ t('days.total.day') }}</dt><dd class="text-right" data-testid="day-total">{{ dayTotal }}</dd></div>
          <div class="flex justify-between gap-3"><dt>{{ t('days.total.trip') }}</dt><dd class="text-right" data-testid="trip-total">{{ tripTotal }}</dd></div>
        </dl>
      </div>
    </section>

    <!-- to-dos -->
    <section class="flex flex-col gap-3 roomy:col-start-2 roomy:row-start-2" aria-labelledby="todo-heading">
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <h2 id="todo-heading" class="text-base text-ink">{{ t('today.todo.title') }}</h2>
        <p class="text-xs text-muted" data-testid="todo-scope">{{ todoScope }}</p>
      </div>
      <!-- A row grows in / folds away (grid rows 0fr <-> 1fr), so the form and the "Completed" button below it glide instead of snapping by a row. -->
      <TransitionGroup tag="ul" :aria-label="t('today.todo.list')" class="flex flex-col gap-3" enter-active-class="transition-[grid-template-rows,margin,opacity,translate] duration-[350ms] ease-emphasized" enter-from-class="grid-rows-[0fr]! -mb-3 translate-y-2 opacity-0" leave-active-class="transition-[grid-template-rows,margin,opacity,translate] duration-300 ease-emphasized" leave-to-class="grid-rows-[0fr]! -mb-3 -translate-x-4 opacity-0" move-class="transition-transform duration-300">
        <li v-for="td in openTodos" :key="td.id" class="grid grid-rows-[1fr]"><TodoItem :todo="td" @toggle="toggleTodo(td.id)" @remove="removeTodo(td.id)" @rename="(v: string) => store.renameTodo(props.id, td.id, v)" /></li>
      </TransitionGroup>
      <form class="flex items-center gap-2" novalidate @submit.prevent="addTodo">
        <label class="min-w-0 flex-1">
          <span class="sr-only">{{ t('today.todo.label') }}</span>
          <input
            v-model="newTodo" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" :placeholder="t('today.todo.placeholder')"
            class="h-12 w-full rounded-[10px] border border-card-deep bg-card px-3 text-ink outline-none placeholder:text-[#7d746a] focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            style="font-size: max(16px, 1rem)"
          >
        </label>
        <button type="submit" :aria-label="t('today.todo.add')" class="press flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-card-deep text-ink transition-colors active:bg-line"><PhPlus :size="24" aria-hidden="true" /></button>
      </form>
      <button v-if="doneTodos.length" type="button" class="flex min-h-12 items-center gap-1 self-start text-sm text-muted underline underline-offset-4" :aria-expanded="showDone" @click="showDone = !showDone">
        <PhCaretDown :size="16" class="transition-transform" :class="showDone ? 'rotate-180' : ''" aria-hidden="true" />
        {{ showDone ? t('today.todo.hideCompleted') : t('today.todo.completed', { n: doneTodos.length }) }}
      </button>
      <ul v-if="showDone && doneTodos.length" class="flex flex-col gap-3"><li v-for="td in doneTodos" :key="td.id"><TodoItem :todo="td" @toggle="toggleTodo(td.id)" @remove="removeTodo(td.id)" @rename="(v: string) => store.renameTodo(props.id, td.id, v)" /></li></ul>
    </section>

    <IdeasPanel
      v-if="docked && ideasOpen" ref="panel" @size="ideasH = $event" @close="closeIdeas"
      :ideas="trip.ideas" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :picked-id="pickedId" :sunk="!!drag" :over="!!over?.ideas" :accepting="draggingActivity"
      @add="(title, c, time) => actions.addIdea(title, c, time)" @pick="pickUp" @details="pickedDetails" @unpick="pickedId = ''"
    />
    <IdeasDrawer
      v-if="!docked"
      :open="ideasOpen" :ideas="trip.ideas" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :picked-id="pickedId" :sunk="!!drag" :over="!!over?.ideas" :accepting="draggingActivity" :keyboard-open="keyboardOpen" :pull="pullOf('days')"
      @size="ideasH = $event" @close="ideasOpen = false; dropIdeasQuery()" @add="(title, c, time) => actions.addIdea(title, c, time)" @pick="pickUp" @details="pickedDetails" @unpick="pickedId = ''"
    />

    <AddActivitySheet
      :open="sheet.open" :trip-id="trip.id" :mode="sheet.mode" :activity-id="sheet.activityId" :idea-id="sheet.ideaId"
      :default-date="selected" :default-time="sheet.mode === 'add' ? sheet.time : undefined" movable @move="startMove" @close="sheet.open = false"
    />
    <SlotSheet
      :open="slot.open" :date="selected" :day-label="heading" :period="slot.period" :ideas="trip.ideas"
      @close="slot.open = false" @add="addToSlot" @pick="pickIdea" @details="slotDetails"
    />
    <TripSheet :open="tripOpen" mode="edit" :trip-id="trip.id" @close="tripOpen = false" />

    <Teleport to="body">
      <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="translate-y-6 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-6 opacity-0">
        <div v-if="moving" class="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] px-4" style="padding-bottom: max(16px, env(safe-area-inset-bottom))">
          <div data-testid="move-bar" role="region" :aria-label="t('days.move.moving', { title: moving.title })" class="flex items-center gap-2 rounded-2xl bg-ink p-3 pl-4 text-on-accent shadow-2xl">
            <p role="status" class="min-w-0 flex-1 truncate text-sm">{{ t('days.move.moving', { title: moving.title }) }}<span class="sr-only">. {{ t('days.move.hint') }}</span></p>
            <button v-if="!moving.done" type="button" class="press min-h-11 shrink-0 rounded-full bg-on-accent/15 px-3 text-sm font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-on-accent" @click="moveToIdeas">{{ t('days.move.toIdeas') }}</button>
            <button type="button" class="press min-h-11 shrink-0 rounded-full bg-on-accent px-4 text-sm font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-on-accent" @click="cancelMove">{{ t('days.move.cancel') }}</button>
          </div>
        </div>
      </Transition>
      <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="translate-y-6 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-6 opacity-0">
        <div v-if="trayShown" class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] mx-auto w-full max-w-[480px] px-8" style="padding-bottom: max(20px, env(safe-area-inset-bottom))">
          <div
            data-drop-ideas data-testid="ideas-tray" aria-hidden="true"
            class="pointer-events-auto flex h-14 items-center justify-center gap-3 rounded-2xl px-4 text-base shadow-lg transition-[transform,background-color,color,box-shadow] duration-200 ease-spring-soft"
            :class="over?.ideas ? 'scale-[1.03] bg-accent text-on-accent shadow-2xl ring-2 ring-inset ring-on-accent' : 'bg-ink text-on-accent'"
          >
            <PhLightbulb :size="22" aria-hidden="true" />{{ t('days.drop.toIdeas') }}
          </div>
        </div>
      </Transition>
      <Transition leave-active-class="ghost-leave-active" leave-to-class="ghost-leave-to">
        <div v-if="drag && dragged" ref="ghost" aria-hidden="true" class="drag-ghost pointer-events-none fixed left-0 top-0 z-[70] flex items-center gap-3 rounded-2xl bg-card px-4 py-2.5 ring-1 ring-line will-change-transform"
          :style="{ translate: `${drag.x - drag.offX}px ${drag.y - drag.offY}px`, width: `${Math.min(drag.w, phone ? 240 : 320)}px`, rotate: '-1.5deg' }">
          <span class="size-2.5 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[dragged.category] }" />
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-base text-ink">{{ dragged.title }}</span>
            <span class="truncate text-sm" :class="dropLabel ? 'font-medium text-ink' : 'text-muted'">{{ dropLabel ? `→ ${dropLabel}` : t(`planner.categories.${dragged.category}`) }}</span>
          </span>
        </div>
      </Transition>
    </Teleport>
  </main>
</template>
