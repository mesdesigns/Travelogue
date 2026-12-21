<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhBookBookmark, PhCaretDown } from '@phosphor-icons/vue'
import { tripColor } from '@/utils/tripColor'
import { useTripsStore } from '@/stores/trips'
import { groupByDay, stampProgress, ordinalKey, formatDayLabel, splitByStampDay } from '@/utils/stamps'
import { dayNumberOf } from '@/utils/planner'
import { addDays, canConclude, formatDayMonth, todayISO } from '@/utils/dates'
import ActionButton from '@/components/ui/ActionButton.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import StampTicket from '@/components/trip/StampTicket.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import { useToastStore } from '@/stores/toast'
import { useTripNavAction } from '@/composables/useTripNav'
import type { Activity } from '@/types'

// Figma: stamps (9:9940). Planned activities per day as stamp-tickets; tapping one stamps it.
const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const store = useTripsStore()

const trip = computed(() => store.byId(props.id))
watchEffect(() => {
  if (!trip.value) void router.replace({ name: 'home' })
  else if (trip.value.booklet) void router.replace({ name: 'booklet', params: { id: props.id } })
})

const color = computed(() => tripColor(trip.value ?? { colorIndex: 0 }))
const badge = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const progress = computed(() => stampProgress(trip.value?.activities ?? []))

// Tickets that were just stamped stay in the "planned" list until their animation has finished.
const lingering = ref(new Set<string>())
const pendingDays = computed(() =>
  trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => !a.done || lingering.value.has(a.id))) : [])
// Today's list is open, earlier days are catch-up lists, later days are visible but grayed. The date is re-read when the
// app comes back to the front, so a trip kept open past midnight moves on to the next day.
const today = ref(todayISO())
const refreshToday = () => { today.value = todayISO() }
onMounted(() => document.addEventListener('visibilitychange', refreshToday))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', refreshToday))
// A trip can only be concluded once its dates are over.
const concludeOpen = computed(() => (trip.value ? canConclude(trip.value, today.value) : false))
const concludeFrom = computed(() => (trip.value ? formatDayMonth(addDays(trip.value.end, 1), locale.value) : ''))
const concludeLater = () => (trip.value?.undated ? t('stamps.concludeNoDates') : t('stamps.concludeLater', { date: concludeFrom.value }))
const days = computed(() => splitByStampDay(pendingDays.value, today.value))
const toStamp = (list: { done: boolean }[]) => list.filter((a) => !a.done).length
const stampedDays = computed(() =>
  trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => a.done && !lingering.value.has(a.id))) : [])
const stampedCount = computed(() => stampedDays.value.reduce((n, d) => n + d.activities.length, 0))
const hasPlanned = computed(() => progress.value.total > 0)

const announcement = ref('')
const main = ref<HTMLElement | null>(null)
const toast = useToastStore()
// Dock shortcut (hold Stamps, swipe up) = conclude the trip. Before the trip is over it says when that becomes possible.
useTripNavAction(() => {
  if (concludeOpen.value) conclude()
  else toast.show(concludeLater())
})

function onStamped(a: Activity) {
  lingering.value = new Set(lingering.value).add(a.id)
  announcement.value = t('stamps.announce', { title: a.title })
}
function onUnstamped(a: Activity) {
  const next = new Set(lingering.value); next.delete(a.id); lingering.value = next
  announcement.value = t('stamps.announceUndone', { title: a.title })
}
async function onSettled(id: string) {
  const next = new Set(lingering.value); next.delete(id); lingering.value = next
  await nextTick()
  // The focused ticket just left the DOM: keep keyboard users in the list instead of dropping to <body>.
  if (!document.activeElement || document.activeElement === document.body) {
    const target = main.value?.querySelector<HTMLElement>('[data-stamp-ticket] button:not([tabindex="-1"])') ?? main.value
    target?.focus()
  }
}

const dayBadge = (n: number) => t(`stamps.dayBadge.${ordinalKey(n)}`, { n })
const dayTitle = (iso: string) => (trip.value?.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, iso) }) : formatDayLabel(iso, locale.value))
const conclude = () => router.push({ name: 'booklet-create', params: { id: props.id } })
</script>

<template>
  <main v-if="trip" ref="main" tabindex="-1" class="flex flex-col gap-10 pb-36 pt-10 desktop:pb-16 outline-none desktop:grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] desktop:items-start desktop:gap-x-14 desktop:gap-y-8">

    <!-- wide (Figma desktop/stamps): progress on the left, "conclude" on the right, the days below in one panel with three columns -->
    <section :aria-label="t('stamps.progressLabel')" class="flex flex-col gap-6 desktop:col-start-1 desktop:row-start-1">
      <p class="text-base text-ink">{{ t('stamps.progress', { done: progress.done, total: progress.total }) }}</p>
      <div
        role="progressbar" :aria-label="t('stamps.progressLabel')" aria-valuemin="0" :aria-valuemax="progress.total" :aria-valuenow="progress.done"
        class="-mt-4 h-2 w-full overflow-hidden rounded-full bg-outline"
      >
        <div class="h-full rounded-full transition-[width] duration-300" :style="{ width: `${progress.ratio * 100}%`, background: color }" />
      </div>
    </section>

    <div class="contents desktop:col-span-2 desktop:row-start-2 desktop:block desktop:columns-3 desktop:gap-x-6 desktop:rounded-3xl desktop:bg-line desktop:p-6 desktop:[&>*]:mb-8 desktop:[&>*:last-child]:mb-0">
    <EmptyStateCallout v-if="!hasPlanned" :title="t('stamps.empty.title')" :body="t('stamps.empty.body')" />
    <div v-else-if="!pendingDays.length" class="rounded-2xl bg-card px-6 py-8 text-center">
      <h2 class="text-xl">{{ t('stamps.allDone.title') }}</h2>
      <p class="mt-2 text-sm text-muted">{{ t('stamps.allDone.body') }}</p>
    </div>

    <section v-if="days.today" class="flex flex-col gap-3 desktop:break-inside-avoid">
      <TripDayHeader :title="dayTitle(days.today.date)" :badge="dayBadge(days.today.dayNumber)" :color-index="trip.colorIndex" :color="trip.color" />
      <ul class="flex flex-col gap-2">
        <li v-for="a in days.today.activities" :key="a.id">
          <StampTicket :trip-id="trip.id" :activity="a" :color="color" @stamped="onStamped" @unstamped="onUnstamped" @settled="onSettled" />
        </li>
      </ul>
    </section>

    <div v-if="days.earlier.length" role="group" aria-labelledby="earlier-h" class="flex flex-col gap-2">
      <div class="desktop:break-after-avoid-column">
        <h2 id="earlier-h" class="text-base text-ink">{{ t('stamps.earlier.title') }}</h2>
        <p class="text-sm text-muted">{{ t('stamps.earlier.hint') }}</p>
      </div>
      <details v-for="day in days.earlier" :key="day.date" class="group rounded-2xl bg-card desktop:break-inside-avoid">
        <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-2 text-base marker:hidden [&::-webkit-details-marker]:hidden">
          <span class="min-w-0 flex-1">{{ dayTitle(day.date) }}</span>
          <span class="shrink-0 whitespace-nowrap text-sm text-muted">{{ t('stamps.earlier.toStamp', { n: toStamp(day.activities) }) }}</span>
          <PhCaretDown :size="16" aria-hidden="true" class="shrink-0 text-muted transition-transform duration-300 ease-emphasized group-open:rotate-180" />
        </summary>
        <ul class="flex flex-col gap-2 px-2 pb-3">
          <li v-for="a in day.activities" :key="a.id">
            <StampTicket :trip-id="trip.id" :activity="a" :color="color" @stamped="onStamped" @unstamped="onUnstamped" @settled="onSettled" />
          </li>
        </ul>
      </details>
    </div>

    <div v-if="days.upcoming.length" role="group" aria-labelledby="upcoming-h" class="flex flex-col gap-4">
      <div class="desktop:break-after-avoid-column">
        <h2 id="upcoming-h" class="text-base text-ink">{{ t('stamps.upcoming.title') }}</h2>
        <p class="text-sm text-muted">{{ t('stamps.upcoming.hint') }}</p>
      </div>
      <section v-for="day in days.upcoming" :key="day.date" class="flex flex-col gap-3 opacity-60 desktop:break-inside-avoid">
        <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" :color="trip.color" />
        <ul class="flex flex-col gap-2">
          <li v-for="a in day.activities" :key="a.id">
            <StampTicket :trip-id="trip.id" :activity="a" :color="color" disabled />
          </li>
        </ul>
      </section>
    </div>
    </div>

    <details v-if="stampedCount" class="group rounded-2xl desktop:col-span-2 desktop:row-start-3">
      <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-xl text-base marker:hidden [&::-webkit-details-marker]:hidden">
        <span>{{ t('stamps.stampedSection', { n: stampedCount }) }}</span>
        <PhCaretDown :size="16" aria-hidden="true" class="shrink-0 text-muted transition-transform duration-300 ease-emphasized group-open:rotate-180" />
      </summary>
      <p class="mb-3 text-sm text-muted">{{ t('stamps.stampedSectionHint') }}</p>
      <section v-for="day in stampedDays" :key="day.date" class="mb-6 flex flex-col gap-3">
        <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" :color="trip.color" />
        <ul class="flex flex-col gap-2">
          <li v-for="a in day.activities" :key="a.id">
            <StampTicket :trip-id="trip.id" :activity="a" :color="color" @unstamped="onUnstamped" @settled="onSettled" />
          </li>
        </ul>
      </section>
    </details>

    <section v-if="hasPlanned" class="flex flex-col gap-2 desktop:col-start-2 desktop:row-start-1 desktop:justify-self-stretch">
      <ActionButton :disabled="!concludeOpen" aria-describedby="conclude-hint" @click="conclude">
        <template #icon><PhBookBookmark :size="24" /></template>
        {{ t('stamps.conclude') }}
      </ActionButton>
      <p id="conclude-hint" class="text-center text-xs text-muted">{{ concludeOpen ? t('stamps.concludeHint') : concludeLater() }}</p>
    </section>

    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

  </main>
</template>
