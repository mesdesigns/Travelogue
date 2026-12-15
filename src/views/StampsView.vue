<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhBookBookmark } from '@phosphor-icons/vue'
import { TRIP_COLORS } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { groupByDay, stampProgress, ordinalKey, formatDayLabel } from '@/utils/stamps'
import ActionButton from '@/components/ui/ActionButton.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import StampTicket from '@/components/trip/StampTicket.vue'
import AddActivitySheet from '@/components/trip/AddActivitySheet.vue'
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

const color = computed(() => TRIP_COLORS[(trip.value?.colorIndex ?? 0) % TRIP_COLORS.length])
const badge = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const progress = computed(() => stampProgress(trip.value?.activities ?? []))

// Tickets that were just stamped stay in the "planned" list until their animation has finished.
const lingering = ref(new Set<string>())
const pendingDays = computed(() =>
  trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => !a.done || lingering.value.has(a.id))) : [])
const stampedDays = computed(() =>
  trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => a.done && !lingering.value.has(a.id))) : [])
const stampedCount = computed(() => stampedDays.value.reduce((n, d) => n + d.activities.length, 0))
const hasPlanned = computed(() => progress.value.total > 0)

const announcement = ref('')
const main = ref<HTMLElement | null>(null)
const addOpen = ref(false)
useTripNavAction(() => { addOpen.value = true })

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
const dayTitle = (iso: string) => formatDayLabel(iso, locale.value)
const conclude = () => router.push({ name: 'booklet-create', params: { id: props.id } })
</script>

<template>
  <main v-if="trip" ref="main" tabindex="-1" class="flex flex-col gap-10 pb-36 pt-10 outline-none">

    <section :aria-label="t('stamps.progressLabel')" class="flex flex-col gap-6">
      <p class="text-base text-black">{{ t('stamps.progress', { done: progress.done, total: progress.total }) }}</p>
      <div
        role="progressbar" :aria-label="t('stamps.progressLabel')" aria-valuemin="0" :aria-valuemax="progress.total" :aria-valuenow="progress.done"
        class="-mt-4 h-2 w-full overflow-hidden rounded-full bg-[#aaa]"
      >
        <div class="h-full rounded-full transition-[width] duration-300" :style="{ width: `${progress.ratio * 100}%`, background: color }" />
      </div>
    </section>

    <div v-if="!hasPlanned" class="rounded-2xl bg-card px-6 py-8 text-center">
      <h2 class="text-xl">{{ t('stamps.empty.title') }}</h2>
      <p class="mt-2 text-sm text-muted">{{ t('stamps.empty.body') }}</p>
    </div>
    <div v-else-if="!pendingDays.length" class="rounded-2xl bg-card px-6 py-8 text-center">
      <h2 class="text-xl">{{ t('stamps.allDone.title') }}</h2>
      <p class="mt-2 text-sm text-muted">{{ t('stamps.allDone.body') }}</p>
    </div>

    <section v-for="day in pendingDays" :key="day.date" class="flex flex-col gap-3">
      <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" />
      <ul class="flex flex-col gap-2">
        <li v-for="a in day.activities" :key="a.id">
          <StampTicket :trip-id="trip.id" :activity="a" :color="color" @stamped="onStamped" @unstamped="onUnstamped" @settled="onSettled" />
        </li>
      </ul>
    </section>

    <details v-if="stampedCount" class="group rounded-2xl">
      <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-xl text-base marker:hidden [&::-webkit-details-marker]:hidden">
        <span>{{ t('stamps.stampedSection', { n: stampedCount }) }}</span>
        <span aria-hidden="true" class="text-muted transition-transform group-open:rotate-180">▾</span>
      </summary>
      <p class="mb-3 text-sm text-muted">{{ t('stamps.stampedSectionHint') }}</p>
      <section v-for="day in stampedDays" :key="day.date" class="mb-6 flex flex-col gap-3">
        <TripDayHeader :title="dayTitle(day.date)" :badge="dayBadge(day.dayNumber)" :color-index="trip.colorIndex" />
        <ul class="flex flex-col gap-2">
          <li v-for="a in day.activities" :key="a.id">
            <StampTicket :trip-id="trip.id" :activity="a" :color="color" @unstamped="onUnstamped" @settled="onSettled" />
          </li>
        </ul>
      </section>
    </details>

    <section v-if="hasPlanned" class="flex flex-col gap-2">
      <ActionButton @click="conclude">
        <template #icon><PhBookBookmark :size="24" /></template>
        {{ t('stamps.conclude') }}
      </ActionButton>
      <p class="text-center text-xs text-muted">{{ t('stamps.concludeHint') }}</p>
    </section>

    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>


    <AddActivitySheet :open="addOpen" :trip-id="trip.id" mode="add" @close="addOpen = false" />
  </main>
</template>
