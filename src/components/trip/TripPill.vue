<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import TripTicket from './TripTicket.vue'
import { useTripsStore } from '@/stores/trips'
import { formatRangeWithYear } from '@/utils/dates'

// The Home wheel's ticket. Presentational: the wheel scales/rotates it.
const props = defineProps<{ trip: Trip }>()
const { t } = useI18n()
const trips = useTripsStore()

const status = computed(() => {
  const tr = props.trip
  if (tr.undated) return t('home.noDates')
  if (trips.isOngoing(tr)) {
    const day = -trips.daysToGo(tr) + 1
    return trips.dayCount(tr) > 1 ? t('home.dayOf', { day, total: trips.dayCount(tr) }) : t('home.today')
  }
  const n = trips.daysToGo(tr)
  return n > 0 ? t('home.daysToGo', n) : t('home.ended')
})
const range = computed(() => (props.trip.undated ? t('trips.noDates') : formatRangeWithYear(props.trip.start, props.trip.end)))
defineExpose({ status, range })
</script>

<template>
  <TripTicket :trip="trip" :title="status" :subtitle="range" />
</template>
