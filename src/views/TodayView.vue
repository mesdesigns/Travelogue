<script setup lang="ts">
import { computed, reactive, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhPlus, PhCaretDown, PhBed } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import TripTicketCard from '@/components/trip/TripTicketCard.vue'
import ActivityPill from '@/components/trip/ActivityPill.vue'
import TodoItem from '@/components/trip/TodoItem.vue'
import AddActivitySheet from '@/components/trip/AddActivitySheet.vue'
import TripSheet from '@/components/trip/TripSheet.vue'
import DayDial from '@/components/trip/DayDial.vue'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { useSettingsStore } from '@/stores/settings'
import { useWideScreen } from '@/composables/useWideScreen'
import { useTripNavAction } from '@/composables/useTripNav'
import { useInShell } from '@/composables/useShell'
import { useShortcutAction } from '@/composables/useShortcuts'
import { pullOf } from '@/composables/useDockPull'
import { formatRangeWithYear, formatWeekdayDate, todayISO } from '@/utils/dates'
import { safeLink } from '@/utils/links'
import { activitiesOn, dayNumberOf, focusDay, periodOf, tripDays, DEFAULT_PERIOD_TIME } from '@/utils/planner'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const wide = useWideScreen()
const inShell = useInShell()
const store = useTripsStore()
const toast = useToastStore()

const trip = computed(() => store.byId(props.id))
const settingsStore = useSettingsStore()
/** Where this trip's to-dos live: your devices always, the travel partner only when switched on. */
const todoScope = computed(() => {
  const tr = trip.value
  if (tr?.shared) return t(tr.todosShared ? 'today.todo.scopeShared' : 'today.todo.scopeMine')
  return t(settingsStore.state.account ? 'today.todo.scopeDevices' : 'today.todo.scopeLocal')
})
watchEffect(() => { if (trip.value) store.select(trip.value.id) })

const today = todayISO()
const focus = computed(() => (trip.value ? focusDay(trip.value, today) : null))
// Desktop: the day dial can show another day of the trip; without it (or after turning back) it is the focus day.
const picked = ref<string | null>(null)
const date = computed(() => (trip.value && picked.value && tripDays(trip.value).includes(picked.value) ? picked.value : (focus.value?.date ?? '')))
const onFocusDay = computed(() => date.value === focus.value?.date)
const activities = computed(() => (trip.value && focus.value ? activitiesOn(trip.value, date.value) : []))
const accommodationUrl = computed(() => safeLink(trip.value?.accommodationLink))
const dateLabel = computed(() => (focus.value && trip.value ? (trip.value.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, date.value) }) : formatWeekdayDate(date.value, locale.value)) : ''))
const headerBadge = computed(() => (trip.value?.undated ? t('today.badgeUndated', { destination: trip.value.destination }) : trip.value ? t('today.badge', { destination: trip.value.destination, year: trip.value.start.slice(0, 4) }) : ''))

const ticketTitle = computed(() => {
  const f = focus.value; if (!f) return ''
  if (trip.value?.undated) return t('home.noDates')
  if (f.phase === 'before') return f.daysToGo === 0 ? t('today.ticket.startsToday') : t('today.ticket.daysToGo', { n: f.daysToGo }, f.daysToGo)
  if (f.phase === 'during') return t('today.ticket.dayOf', { n: f.dayNumber, total: f.dayCount })
  return t('today.ticket.ended')
})
const ticketSubtitle = computed(() => (trip.value?.undated ? t('trips.addDates') : trip.value ? formatRangeWithYear(trip.value.start, trip.value.end, locale.value) : ''))
const sectionTitle = computed(() => {
  const f = focus.value; if (!f || !trip.value) return ''
  if (!onFocusDay.value) return t('planner.dayBadge.n', { n: dayNumberOf(trip.value, date.value) })
  if (f.phase === 'during') return t('today.heading.today')
  if (trip.value.undated) return t('today.heading.planned')
  if (f.phase === 'before') return f.date === trip.value.start ? t('today.heading.first') : t('today.heading.planned')
  return t('today.heading.last')
})

// ---- sheets
const addOpen = ref(false)
const editOpen = ref(false)
const tripOpen = ref(false)
const activityId = ref<string | undefined>()
const sheetMode = ref<'add' | 'edit'>('add')
// Something concrete you want to do soon: on a trip day it starts in the current part of the day (settings live on Home).
const addTime = ref<string | undefined>()
const openAdd = () => {
  const now = new Date()
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  addTime.value = focus.value?.phase === 'during' && onFocusDay.value ? DEFAULT_PERIOD_TIME[periodOf(clock)] : undefined
  sheetMode.value = 'add'; activityId.value = undefined; addOpen.value = true
}
useTripNavAction(openAdd) // round nav button = add activity
useShortcutAction(openAdd) // desktop: N
const openEdit = (id: string) => { sheetMode.value = 'edit'; activityId.value = id; editOpen.value = true }

// ---- to-dos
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
/** Swipe / Delete: removes the to-do and offers undo, which puts it back in the same place with the same state. */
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
  <main v-if="trip && focus" class="relative flex flex-col gap-6 pb-[140px] pt-6 desktop:pb-12 roomy:grid roomy:grid-cols-[minmax(0,1fr)_360px] roomy:grid-rows-[auto_1fr] roomy:items-start roomy:gap-x-12">

    <div class="flex flex-col gap-3 roomy:col-start-2 roomy:row-start-1">
      <TripTicketCard :trip="trip" :title="ticketTitle" :subtitle="ticketSubtitle" :label="t('today.ticket.open')" @open="tripOpen = true" />
      <a
        v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="t('trips.accommodation.openLabel')" data-testid="accommodation-link"
        class="state flex h-[66px] min-h-[48px] items-center justify-center gap-3 rounded-xl bg-card p-3 text-base text-ink transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-card-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      ><PhBed :size="24" aria-hidden="true" />{{ t('trips.accommodation.open') }}</a>
      <ActionButton @click="router.push({ name: 'planner', params: { id: trip.id }, query: { ideas: '1' } })">
        <template #icon><PhPlus :size="24" /></template>{{ wide ? t('today.addIdeasWide') : t('today.addIdeas') }}
      </ActionButton>
    </div>

    <!-- desktop: main column = the day; right rail (360px, same on every trip tab) = ticket, ideas shortcut, to-dos -->
    <section class="flex flex-col gap-6 roomy:col-start-1 roomy:row-span-2 roomy:row-start-1" :aria-labelledby="'today-heading'">
      <DayDial v-if="inShell" :trip="trip" :model-value="date" @update:model-value="picked = $event" />
      <div class="flex flex-col">
        <h2 id="today-heading" class="text-base text-ink">{{ sectionTitle }}</h2>
        <p class="text-sm text-muted">{{ dateLabel }}</p>
        <p v-if="trip.undated" class="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {{ t('today.heading.noDate') }}
          <button type="button" data-testid="add-date" class="press inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" @click="tripOpen = true">{{ t('trips.addDates') }}</button>
        </p>
        <p v-else-if="onFocusDay && focus.phase === 'before' && focus.daysToGo > 0" class="text-sm text-muted">{{ t('today.heading.startsIn', { n: focus.daysToGo }, focus.daysToGo) }}</p>
        <p v-else-if="onFocusDay && focus.phase === 'after'" class="text-sm text-muted">{{ t('today.heading.ended') }}</p>
      </div>
      <div v-if="activities.length" class="flex flex-col gap-3">
        <ol class="flex flex-col gap-3" :aria-label="t('today.activities')">
          <li v-for="(a, i) in activities" :key="a.id"><ActivityPill :activity="a" :number="i + 1" show-link @open="openEdit(a.id)" /></li>
        </ol>
        <ActionButton @click="openAdd">
          <template #icon><PhPlus :size="24" /></template>{{ t('today.empty.add') }}
        </ActionButton>
      </div>
      <div v-else class="flex flex-col gap-3">
        <EmptyStateCallout :title="t('today.empty.title')" :body="t('today.empty.body')" />
        <div class="flex flex-wrap gap-3">
          <ActionButton class="min-w-0 flex-1" @click="openAdd">{{ t('today.empty.add') }}</ActionButton>
          <ActionButton class="min-w-0 flex-1" @click="router.push({ name: 'planner', params: { id: trip.id } })">{{ t('today.empty.planner') }}</ActionButton>
        </div>
      </div>
    </section>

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


    <AddActivitySheet :open="addOpen" :trip-id="trip.id" mode="add" :default-date="date" :default-time="addTime" :pull="pullOf('today')" @close="addOpen = false" />
    <AddActivitySheet :open="editOpen" :trip-id="trip.id" :mode="sheetMode === 'edit' ? 'edit' : 'add'" :activity-id="activityId" @close="editOpen = false" />
    <TripSheet :open="tripOpen" mode="edit" :trip-id="trip.id" @close="tripOpen = false" />
  </main>
</template>
