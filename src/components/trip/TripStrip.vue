<script setup lang="ts">
import { PhBed } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import TripTicketCard from './TripTicketCard.vue'

// The phone version of the trip header: the same ticket as on Home (trip color + code and dates, status line) that opens trip
// editing, with the accommodation link as a full-width row under it. Same in view and edit mode, so switching mode never moves the day below.
defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex' | 'color'>; title: string; subtitle: string; label: string; accommodationUrl?: string | null; accommodationLabel: string; accommodationText: string }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <div class="flex flex-col gap-3" data-testid="trip-strip">
    <TripTicketCard :trip="trip" :title="title" :subtitle="subtitle" :label="label" @open="$emit('open')" />
    <a
      v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="accommodationLabel" data-testid="accommodation-link"
      class="state flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-card px-3 text-base text-ink outline-offset-2 transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-card-deep focus-visible:outline-2 focus-visible:outline-ink"
    ><PhBed :size="24" aria-hidden="true" />{{ accommodationText }}</a>
  </div>
</template>
