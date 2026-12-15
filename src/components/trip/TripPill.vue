<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'
import { useTripsStore } from '@/stores/trips'
import { formatRange } from '@/utils/dates'

// Figma: trip-pill (ticket with perforated divider). Presentational: the wheel scales/rotates it.
const props = defineProps<{ trip: Trip }>()
const { t } = useI18n()
const trips = useTripsStore()

const status = computed(() => {
  const tr = props.trip
  if (trips.isOngoing(tr)) {
    const day = -trips.daysToGo(tr) + 1
    return trips.dayCount(tr) > 1 ? t('home.dayOf', { day, total: trips.dayCount(tr) }) : t('home.today')
  }
  const n = trips.daysToGo(tr)
  return n > 0 ? t('home.daysToGo', n) : t('home.ended')
})
const range = computed(() => formatRange(props.trip.start, props.trip.end))
defineExpose({ status, range })
</script>

<template>
  <div class="relative flex min-h-[82px] w-full items-center gap-5 overflow-hidden rounded-3xl bg-[linear-gradient(to_right,var(--color-card)_37.8%,var(--color-card-deep)_151%)] p-3">
    <TripCodeBadge :code="trip.code" :color-index="trip.colorIndex" />
    <!-- perforation -->
    <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-[96px] border-l-2 border-dashed border-line" />
    <span aria-hidden="true" class="pointer-events-none absolute left-[87px] top-1/2 h-4 w-[18px] -translate-y-1/2 rounded-full bg-card-deep/60" />
    <span class="ml-3 flex min-w-0 flex-1 flex-col justify-center gap-1 text-left">
      <span class="truncate text-base leading-tight text-ink">{{ status }}</span>
      <span class="truncate text-sm leading-tight text-stamp">{{ range }}</span>
    </span>
    <PhCaretRight :size="24" class="shrink-0 text-ink" aria-hidden="true" />
  </div>
</template>
