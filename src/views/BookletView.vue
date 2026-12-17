<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { TRIP_COLORS } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { formatRange } from '@/utils/dates'
import { groupByDay, stampProgress, ordinalKey, formatDayLabel } from '@/utils/stamps'
import BackButton from '@/components/ui/BackButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import BookletCover from '@/components/trip/BookletCover.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import StampTicket from '@/components/trip/StampTicket.vue'

// Figma: view-booklet (156:12051). Read-only: cover, stats and the stamped activities per day.
const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const store = useTripsStore()

const trip = computed(() => store.byId(props.id))
watchEffect(() => {
  if (!trip.value) void router.replace({ name: 'home' })
  else if (!trip.value.booklet) void router.replace({ name: 'today', params: { id: props.id } })
})

const title = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const color = computed(() => TRIP_COLORS[(trip.value?.colorIndex ?? 0) % TRIP_COLORS.length])
const range = computed(() => (trip.value ? formatRange(trip.value.start, trip.value.end, locale.value) : ''))
const progress = computed(() => stampProgress(trip.value?.activities ?? []))
const days = computed(() => (trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => a.done)) : []))
const dayCount = computed(() => (trip.value ? store.dayCount(trip.value) : 0))
const stats = computed(() => [
  { key: 'stamped', value: progress.value.done, label: t('booklets.view.stampedStat') },
  { key: 'skipped', value: trip.value?.booklet?.skipped ?? progress.value.skipped, label: t('booklets.view.skippedStat') },
  { key: 'days', value: dayCount.value, label: t('booklets.view.daysStat') },
])
const goHome = () => router.push({ name: 'home' })
</script>

<template>
  <main v-if="trip?.booklet" class="flex min-h-dvh flex-col gap-4 px-8 pb-32 pt-16">
    <header class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <BackButton @click="goHome" />
        <h1 class="min-w-0 break-words font-display text-[clamp(1.75rem,8.5vw,2.25rem)] leading-tight text-black">{{ title }}</h1>
      </div>
      <p class="sr-only">{{ t('booklets.view.subtitle', { range }) }}</p>
    </header>

    <BookletCover :src="trip.booklet.cover" :alt="t('booklets.view.coverAlt', { title })" :label="trip.destination" :color-index="trip.colorIndex" />

    <dl class="grid grid-cols-3 gap-3 text-[#d6cec4]" :aria-label="t('booklets.view.stats')">
      <div v-for="s in stats" :key="s.key" class="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-[#2b241d] p-4">
        <dt class="order-2 text-xs">{{ s.label }}</dt>
        <dd class="order-1 text-[30px] font-semibold leading-tight">{{ s.value }}</dd>
      </div>
    </dl>

    <EmptyStateCallout v-if="!days.length" :title="t('booklets.view.empty')" />
    <section v-for="day in days" :key="day.date" class="mt-2 flex flex-col gap-3">
      <TripDayHeader
        :title="formatDayLabel(day.date, locale)"
        :badge="t(`stamps.dayBadge.${ordinalKey(day.dayNumber)}`, { n: day.dayNumber })"
        :color-index="trip.colorIndex"
      />
      <ul class="flex flex-col gap-2">
        <li v-for="a in day.activities" :key="a.id">
          <StampTicket :trip-id="trip.id" :activity="a" :color="color" readonly />
        </li>
      </ul>
    </section>
  </main>
</template>
