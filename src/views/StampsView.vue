<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhBookBookmark, PhStamp } from '@phosphor-icons/vue'
import { tripColor } from '@/utils/tripColor'
import { useTripsStore } from '@/stores/trips'
import { groupByDay, stampProgress, ordinalKey, formatDayLabel } from '@/utils/stamps'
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

// One list of every day, in date order: scroll to a day to stamp it or take a stamp off. Later days are grayed. The date is
// re-read when the app comes back to the front, so a trip kept open past midnight moves on to the next day.
const today = ref(todayISO())
const refreshToday = () => { today.value = todayISO() }
onMounted(() => document.addEventListener('visibilitychange', refreshToday))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', refreshToday))
// A trip can only be concluded once its dates are over.
const concludeOpen = computed(() => (trip.value ? canConclude(trip.value, today.value) : false))
const concludeFrom = computed(() => (trip.value ? formatDayMonth(addDays(trip.value.end, 1), locale.value) : ''))
const concludeLater = () => (trip.value?.undated ? t('stamps.concludeNoDates') : t('stamps.concludeLater', { date: concludeFrom.value }))
const days = computed(() => (trip.value ? groupByDay(trip.value, trip.value.activities) : []))
const reached = computed(() => days.value.filter((d) => d.date <= today.value))
const upcoming = computed(() => days.value.filter((d) => d.date > today.value))
const hasPlanned = computed(() => progress.value.total > 0)

const announcement = ref('')
const toast = useToastStore()
// Dock shortcut (hold Stamps, swipe up) = conclude the trip. Before the trip is over it says when that becomes possible.
useTripNavAction(() => {
  if (concludeOpen.value) conclude()
  else toast.show(concludeLater())
})

const onStamped = (a: Activity) => { announcement.value = t('stamps.announce', { title: a.title }) }
const onUnstamped = (a: Activity) => { announcement.value = t('stamps.announceUndone', { title: a.title }) }

// Earlier days sit above today, so bring today up when it would start out of sight.
let todaySection: HTMLElement | null = null
const setToday = (el: unknown) => { todaySection = el as HTMLElement | null }
onMounted(() => requestAnimationFrame(() => {
  if (todaySection && todaySection.getBoundingClientRect().top > window.innerHeight * 0.6) todaySection.scrollIntoView({ block: 'start' })
}))

const dayBadge = (n: number) => t(`stamps.dayBadge.${ordinalKey(n)}`, { n })
const dayTitle = (iso: string) => (trip.value?.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, iso) }) : formatDayLabel(iso, locale.value))
const conclude = () => router.push({ name: 'booklet-create', params: { id: props.id } })
</script>

<template>
  <main v-if="trip" tabindex="-1" class="flex flex-col gap-12 pb-40 pt-8 desktop:pb-16 outline-none roomy:grid roomy:grid-cols-[minmax(0,1fr)_360px] roomy:grid-rows-[auto_1fr] roomy:items-start roomy:gap-x-16 roomy:gap-y-6">

    <!-- desktop: main column = the days; right rail (360px) = progress, then "conclude" -->
    <section :aria-label="t('stamps.progressLabel')" class="flex flex-col gap-4 roomy:col-start-2 roomy:row-start-1 roomy:rounded-2xl roomy:bg-card roomy:p-6">
      <p class="text-base text-ink">{{ t('stamps.progress', { done: progress.done, total: progress.total }) }}</p>
      <div
        role="progressbar" :aria-label="t('stamps.progressLabel')" aria-valuemin="0" :aria-valuemax="progress.total" :aria-valuenow="progress.done"
        class="-mt-1 h-2 w-full overflow-hidden rounded-full bg-outline"
      >
        <div class="h-full rounded-full transition-[width] duration-300" :style="{ width: `${progress.ratio * 100}%`, background: color }" />
      </div>
    </section>

    <div class="contents roomy:col-start-1 roomy:row-span-2 roomy:row-start-1 roomy:flex roomy:flex-col roomy:gap-10">
    <EmptyStateCallout v-if="!hasPlanned" :icon="PhStamp" :title="t('stamps.empty.title')" :body="t('stamps.empty.body')" />

    <section
      v-for="day in reached" :key="day.date" :ref="day.date === today ? setToday : undefined"
      class="flex scroll-mt-4 flex-col gap-4"
    >
      <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" :color="trip.color" />
      <ul class="flex flex-col gap-3">
        <li v-for="a in day.activities" :key="a.id">
          <StampTicket :trip-id="trip.id" :activity="a" :color="color" @stamped="onStamped" @unstamped="onUnstamped" />
        </li>
      </ul>
    </section>

    <div v-if="upcoming.length" role="group" aria-labelledby="upcoming-h" class="flex flex-col gap-8">
      <div>
        <h2 id="upcoming-h" class="text-base text-ink">{{ t('stamps.upcoming.title') }}</h2>
        <p class="text-sm text-muted">{{ t('stamps.upcoming.hint') }}</p>
      </div>
      <section v-for="day in upcoming" :key="day.date" class="flex flex-col gap-4 opacity-60">
        <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" :color="trip.color" />
        <ul class="flex flex-col gap-3">
          <li v-for="a in day.activities" :key="a.id">
            <!-- a stamp that is already there can still be taken off; a new one has to wait for the day -->
            <StampTicket :trip-id="trip.id" :activity="a" :color="color" :disabled="!a.done" @stamped="onStamped" @unstamped="onUnstamped" />
          </li>
        </ul>
      </section>
    </div>

    <div v-if="hasPlanned && progress.done === progress.total" class="rounded-2xl bg-card px-6 py-8 text-center">
      <h2 class="text-xl">{{ t('stamps.allDone.title') }}</h2>
      <p class="mt-2 text-sm text-muted">{{ t('stamps.allDone.body') }}</p>
    </div>
    </div>

    <section v-if="hasPlanned" class="flex flex-col gap-3 roomy:col-start-2 roomy:row-start-2 roomy:justify-self-stretch">
      <ActionButton :disabled="!concludeOpen" aria-describedby="conclude-hint" @click="conclude">
        <template #icon><PhBookBookmark :size="24" /></template>
        {{ t('stamps.conclude') }}
      </ActionButton>
      <p id="conclude-hint" class="text-center text-xs text-muted">{{ concludeOpen ? t('stamps.concludeHint') : concludeLater() }}</p>
    </section>

    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

  </main>
</template>
