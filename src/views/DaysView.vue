<script setup lang="ts">
// EXPERIMENT (branch experiment/merged-days): Today and Planner as one screen.
//  - view mode  = the old Today: calm, one day, trip ticket, to-dos. Nothing can be dragged by accident.
//  - edit mode  = the old Planner: day dial you can drop on, period drop zones, ideas drawer / panel.
// Which mode it opens in depends on the trip's timing (before / undated = edit, during / after = view); the "Edit plan" button always wins.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhPlus, PhCaretDown, PhLightbulb, PhPencilSimple, PhCheck } from '@phosphor-icons/vue'
import TripStrip from '@/components/trip/TripStrip.vue'
import TripCover from '@/components/trip/TripCover.vue'
import { PhBed } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import PlannerDayChip from '@/components/trip/PlannerDayChip.vue'
import ActivityPill from '@/components/trip/ActivityPill.vue'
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
import { useWideScreen } from '@/composables/useWideScreen'
import { useLayout } from '@/composables/useLayout'
import { daysMode, useTripNavAction } from '@/composables/useTripNav'
import { useShortcutAction } from '@/composables/useShortcuts'
import { pullOf } from '@/composables/useDockPull'
import { haptic } from '@/utils/haptics'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatRangeWithYear, formatWeekdayDate, todayISO } from '@/utils/dates'
import { safeLink } from '@/utils/links'
import type { Category } from '@/types'
import { activitiesOn, dayNumberOf, focusDay, groupByPeriod, opensInEditMode, PERIODS, tripDays } from '@/utils/planner'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const wide = useWideScreen()
const { isDesktop } = useLayout()
const store = useTripsStore()
const toast = useToastStore()
const settingsStore = useSettingsStore()
const actions = usePlannerActions(() => props.id)
const keyboardOpen = useKeyboardOpen()
const panel = ref<InstanceType<typeof IdeasPanel> | null>(null)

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
const numberOf = (id: string) => dayActivities.value.findIndex((a) => a.id === id) + 1

// ---- mode: decided once when the screen opens, never flipped under your finger afterwards
function defaultEditing() {
  if (route.query.edit === '1' || route.query.ideas === '1') return true // old planner links and "add ideas"
  const tr = trip.value
  return tr ? opensInEditMode(tr, todayISO()) : false
}
const editing = ref(defaultEditing())
const ideasOpen = ref(route.query.ideas === '1')
watch(editing, (e) => {
  daysMode.value = e ? 'edit' : 'view'
  if (!e) ideasOpen.value = false
}, { immediate: true })
onBeforeUnmount(() => { daysMode.value = 'view' })
function toggleEditing() {
  haptic('tick')
  if (!editing.value) { void openPlan(); return } // Edit plan: edit mode and the plan drawer open together
  editing.value = false

  // Done also drops ?edit=1 / ?ideas=1 from the address, so a reload does not put you back in edit mode.
  if (!editing.value && (route.query.edit || route.query.ideas)) void router.replace({ query: { ...route.query, edit: undefined, ideas: undefined } })
}
// A link to the old planner address (?edit=1) or to the ideas (?ideas=1) while you are already on Days switches the mode too.
watch(() => [route.query.edit, route.query.ideas], async ([edit, ideas]) => {
  if (edit !== '1' && ideas !== '1') return
  editing.value = true
  if (ideas !== '1') return
  await nextTick()
  if (wide.value) panel.value?.focus(); else ideasOpen.value = true
})
/** The Ideas chip (phones) and "Plan ideas": from view mode they switch to edit mode and open the drawer in one go. */
async function openIdeas() {
  const wasEditing = editing.value
  editing.value = true
  await nextTick()
  if (wide.value) panel.value?.focus(); else ideasOpen.value = wasEditing ? !ideasOpen.value : true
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
/** Adding an activity and the idea drawer are one drawer now: it opens in edit mode (bottom drawer on phones, the permanent panel on wide screens). */
const openPlan = async () => {
  editing.value = true
  await nextTick()
  if (wide.value) panel.value?.focus(); else ideasOpen.value = true
}
const openAdd = openPlan
/** The drawer's "Add to <day>": the sentence becomes an activity on the shown day (a time in it, like "at 17:30", is kept). */
function addActivityHere(title: string, category: Category, time?: string) {
  if (!selected.value) return
  store.addActivity(props.id, { title, category, date: selected.value, time })
  toast.show(t('planner.sheet.added'))
}
const openActivity = (id: string) => Object.assign(sheet, { open: true, mode: 'edit', activityId: id, ideaId: undefined })
const openIdea = (id: string) => Object.assign(sheet, { open: true, mode: 'idea', ideaId: id, activityId: undefined })
// The dock shortcut and desktop "N" follow the mode: view = add an activity, edit = the ideas.
useTripNavAction(() => { if (editing.value && !wide.value && ideasOpen.value) ideasOpen.value = false; else void openPlan() })
useShortcutAction(() => { void openPlan() })

// ---- drag & drop (edit mode only: nothing is draggable in view mode)
const root = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const { drag, over, attach } = useDragToDay({
  root, ghost,
  onDrop(kind: DragKind, id: string, target: DropTarget) {
    const tr = trip.value; if (!tr) return
    if (kind === 'activity') {
      const a = tr.activities.find((x) => x.id === id); if (!a) return
      if (target.ideas) actions.activityToIdeas(a)
      else if (target.date) actions.moveActivity(a, target.date, target.period as never)
    } else {
      const i = tr.ideas.find((x) => x.id === id); if (!i || !target.date) return
      actions.scheduleIdea(i, target.date, target.period as never)
    }
  },
})
onMounted(() => {
  attach()
  nextTick(() => { if (wide.value && route.query.ideas === '1') panel.value?.focus() })
})
// Hovering another day for half a second while dragging turns the dial to it.
const overDay = computed(() => (over.value && !over.value.ideas && !over.value.period ? over.value.date : undefined))
let dwell: ReturnType<typeof setTimeout> | undefined
watch(overDay, (d) => {
  clearTimeout(dwell)
  if (d && d !== selected.value) dwell = setTimeout(() => { selected.value = d }, 500)
})
const draggingActivity = computed(() => drag.value?.kind === 'activity')
const trayShown = computed(() => draggingActivity.value && !wide.value)
useHideDock(trayShown)
const dragged = computed(() => {
  if (!drag.value || !trip.value) return null
  return drag.value.kind === 'idea' ? trip.value.ideas.find((i) => i.id === drag.value!.id) : trip.value.activities.find((a) => a.id === drag.value!.id)
})
const isOver = (date?: string, period?: string) => !!over.value && !over.value.ideas && over.value.date === date && (period === undefined || over.value.period === period)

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
    v-if="trip && focus" ref="root" data-testid="days-view" :data-mode="editing ? 'edit' : 'view'"
    class="relative flex flex-col gap-6 pb-[200px] pt-6 desktop:pb-16 roomy:grid roomy:grid-cols-[minmax(0,1fr)_360px] roomy:grid-rows-[auto_1fr] roomy:items-start roomy:gap-x-12" :class="drag ? 'select-none' : ''"
  >
    <p class="sr-only" aria-live="polite">{{ editing ? `${t('days.modeEdit')} ${t('days.editHint')}` : t('days.modeView') }}</p>

    <!-- the trip strip is the same on every layout and in both modes, so switching mode never moves what is below it.
         Wide layouts: it tops the right rail, and edit mode stacks the ideas panel under it. -->
    <div class="flex min-w-0 flex-col gap-3 roomy:col-start-2 roomy:row-start-1">
      <!-- desktop: the same cover the trip has on Home; the accommodation link is a full-width row under it, same width as everything in the rail -->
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
      <TripStrip
        v-else :trip="trip" :title="ticketTitle" :subtitle="ticketSubtitle" :label="t('today.ticket.open')"
        :accommodation-url="accommodationUrl" :accommodation-label="t('trips.accommodation.openLabel')" :accommodation-text="t('trips.accommodation.open')" @open="tripOpen = true"
      />
      <IdeasPanel
        v-if="wide && editing" ref="panel"
        :ideas="trip.ideas" :day-label="heading" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :over="!!over?.ideas" :accepting="draggingActivity"
        @add="(title, c, text) => actions.addIdea(title, c, text)" @add-activity="addActivityHere" @open-idea="openIdea"
      />
    </div>

    <!-- the day -->
    <section class="flex min-w-0 flex-col gap-6 roomy:col-start-1 roomy:row-span-2 roomy:row-start-1" :aria-label="heading">
      <div class="-mb-7 flex items-start gap-3"> <!-- the dial's box is taller than its arc -->
        <PlannerDayChip
          v-if="!wide" :top="t('planner.ideasChip')" :value="trip.ideas.length" :selected="ideasOpen" :label="t('planner.ideasChipLabel', { n: trip.ideas.length })"
          :drop-ideas="editing" data-drawer-ignore :over="!!over?.ideas" class="mt-4" data-testid="ideas-chip" @click="openIdeas"
        />
        <DayDial :trip="trip" :model-value="selected" :over-date="overDay" @update:model-value="selected = $event" />
      </div>

      <!-- The list leads: nothing in the heading row asks to be pressed. -->
      <div class="flex min-h-11 items-center gap-3">
        <TripDayHeader class="min-w-0 flex-1" :title="heading" :badge="badge" :color-index="trip.colorIndex" :color="trip.color" />
      </div>
      <p class="-mt-3 text-sm" :class="editing ? 'font-medium text-ink' : 'text-muted'" data-testid="day-count">{{ editing ? `${t('days.editing')} · ` : '' }}{{ t('days.count', { n: dayActivities.length }, dayActivities.length) }}</p>

      <p v-if="trip.undated" class="-mt-3 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        {{ t('today.heading.noDate') }}
        <button type="button" data-testid="add-date" class="press inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" @click="tripOpen = true">{{ t('trips.addDates') }}</button>
      </p>
      <p v-if="drag" class="sr-only" aria-live="polite">{{ t('planner.drag.moved', { title: dragged?.title ?? '' }) }}</p>

      <!-- view mode: the day as a calm list, grouped by part of the day, nothing to drag -->
      <template v-if="!editing">
        <div v-if="dayActivities.length" class="flex flex-col gap-6" role="group" :aria-label="t('today.activities')">
          <section v-for="p in PERIODS.filter((x) => periods[x].length)" :key="p" class="flex flex-col gap-3" :aria-label="t(`planner.period.${p}`)">
            <h3 class="text-base text-ink">{{ t(`planner.period.${p}`) }}</h3>
            <ul class="flex flex-col gap-3">
              <li v-for="a in periods[p]" :key="a.id"><ActivityPill :activity="a" :number="numberOf(a.id)" show-link @open="openActivity(a.id)" /></li>
            </ul>
          </section>
        </div>
        <EmptyStateCallout v-else :title="t('today.empty.title')" :body="t('today.empty.body')" />
        <ActionButton data-testid="add-activity" @click="openAdd"><template #icon><PhPlus :size="24" /></template>{{ t('today.empty.add') }}</ActionButton>
      </template>

      <!-- edit mode: the old Planner day -->
      <template v-else>
        <template v-for="p in PERIODS" :key="p">
          <div
            v-if="periods[p].length || drag"
            :data-drop-date="selected" :data-drop-period="p"
            class="drop-zone dashed-frame flex flex-col gap-6 rounded-2xl"
            :class="[drag ? 'is-dragging' : '', isOver(selected, p) ? 'is-over' : '']"
          >
            <h3 class="text-base text-ink">{{ t(`planner.period.${p}`) }}</h3>
            <ul v-if="periods[p].length" class="flex flex-col gap-3" :aria-label="t(`planner.period.${p}`)">
              <li v-for="a in periods[p]" :key="a.id"><ActivityPill :activity="a" :number="numberOf(a.id)" draggable show-link :dragging="drag?.id === a.id" @open="openActivity(a.id)" /></li>
            </ul>
            <div v-else class="flex min-h-[78px] items-center justify-center rounded-2xl bg-ink/[0.03] px-3 text-center text-base text-muted">
              {{ t('planner.dropHere', { period: t(`planner.period.${p}`).toLowerCase() }) }}
            </div>
          </div>
        </template>
        <div v-if="!dayActivities.length && !drag" :data-drop-date="selected">
          <EmptyStateCallout :title="t('planner.emptyDay')" :body="t('planner.emptyDayHint')" />
        </div>
        <ActionButton v-if="!drag" data-testid="add-activity" @click="openAdd"><template #icon><PhPlus :size="24" /></template>{{ t('today.empty.add') }}</ActionButton>
      </template>

      <!-- One control for both directions, at the end of the list: a quiet text row at rest, a filled Done while editing.
           It is the same element in both modes, so focus and scroll position stay exactly where they were. -->
      <button
        type="button" data-testid="toggle-edit"
        class="press -mt-2 flex min-h-11 items-center gap-2 self-center rounded-full px-4 text-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
        :class="editing ? 'bg-ink px-5 font-medium text-on-accent' : 'text-muted underline underline-offset-4 hover:text-ink'" @click="toggleEditing()"
      ><component :is="editing ? PhCheck : PhPencilSimple" :size="18" aria-hidden="true" />{{ editing ? t('days.done') : t('days.edit') }}</button>
    </section>

    <!-- to-dos: the same place in both modes -->
    <section class="flex flex-col gap-3 roomy:col-start-2 roomy:row-start-2" aria-labelledby="todo-heading">
      <div class="mb-1 flex items-baseline justify-between gap-3">
        <h2 id="todo-heading" class="text-base text-ink">{{ t('today.todo.title') }}</h2>
        <p class="text-xs text-muted" data-testid="todo-scope">{{ todoScope }}</p>
      </div>
      <TransitionGroup tag="ul" :aria-label="t('today.todo.list')" class="flex flex-col gap-3" enter-active-class="transition-all duration-300 ease-emphasized-decelerate" enter-from-class="translate-y-2 opacity-0" leave-active-class="transition-all duration-300 ease-in" leave-to-class="-translate-x-4 opacity-0" move-class="transition-transform duration-300">
        <li v-for="td in openTodos" :key="td.id"><TodoItem :todo="td" @toggle="toggleTodo(td.id)" @remove="removeTodo(td.id)" @rename="(v: string) => store.renameTodo(props.id, td.id, v)" /></li>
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

    <IdeasDrawer
      v-if="editing && !wide"
      :open="ideasOpen && !draggingActivity" :ideas="trip.ideas" :day-label="heading" :dimmed="!!drag" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :keyboard-open="keyboardOpen" :pull="pullOf('days')"
      @close="ideasOpen = false" @add="(title, c, time) => actions.addIdea(title, c, time)" @add-activity="addActivityHere" @open-idea="openIdea"
    />

    <AddActivitySheet
      :open="sheet.open" :trip-id="trip.id" :mode="sheet.mode" :activity-id="sheet.activityId" :idea-id="sheet.ideaId"
      :default-date="selected" :default-time="sheet.mode === 'add' ? sheet.time : undefined" :pull="!editing && sheet.mode === 'add' ? pullOf('days') : 0" @close="sheet.open = false"
    />
    <TripSheet :open="tripOpen" mode="edit" :trip-id="trip.id" @close="tripOpen = false" />

    <Teleport to="body">
      <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="translate-y-6 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-6 opacity-0">
        <div v-if="trayShown" class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] mx-auto w-full max-w-[480px] px-8" style="padding-bottom: max(20px, env(safe-area-inset-bottom))">
          <div
            data-drop-ideas data-testid="ideas-tray" aria-hidden="true"
            class="dashed-frame pointer-events-auto flex h-[76px] items-center justify-center gap-3 rounded-2xl bg-card px-4 text-base text-ink shadow-lg transition-[transform,background-color,color,box-shadow] duration-200 ease-spring-soft [--frame-inset:6px] [--frame-radius:12px]"
            :class="over?.ideas ? 'scale-[1.03] bg-ink text-on-accent shadow-2xl [--frame-color:var(--color-on-accent)]' : ''"
          >
            <PhLightbulb :size="28" aria-hidden="true" />{{ t('planner.drag.toIdeas') }}
          </div>
        </div>
      </Transition>
      <Transition leave-active-class="ghost-leave-active" leave-to-class="ghost-leave-to">
        <div v-if="drag && dragged" ref="ghost" aria-hidden="true" class="drag-ghost pointer-events-none fixed left-0 top-0 z-[70] flex flex-col rounded-2xl bg-card px-3 py-2 ring-1 ring-line will-change-transform"
          :style="{ transform: `translate3d(${drag.x - drag.offX}px, ${drag.y - drag.offY}px, 0)`, width: `${Math.min(drag.w, 320)}px`, rotate: '-1.5deg' }">
          <span class="truncate text-base text-ink">{{ dragged.title }}</span>
          <span class="flex items-center gap-1.5 text-sm text-muted">
            <span class="size-2 rounded-full" :style="{ background: CATEGORY_COLORS[dragged.category] }" />{{ t(`planner.categories.${dragged.category}`) }}
          </span>
        </div>
      </Transition>
    </Teleport>
  </main>
</template>
