<script setup lang="ts">
import { PhBed } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import TripTicket from './TripTicket.vue'

// Days screen on phones and tablets: the same ticket as on the trips page (its slim size), with the accommodation link inside
// its right end (a sibling laid over it, so no link sits inside a button).
defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex' | 'color'>; title: string; subtitle: string; label: string; accommodationUrl?: string | null; accommodationLabel: string }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <div class="relative flex" data-testid="trip-strip">
    <button type="button" :aria-label="label" class="press flex min-w-0 flex-1 rounded-3xl text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="$emit('open')">
      <TripTicket slim :trip="trip" :title="title" :subtitle="subtitle" :plain="!!accommodationUrl" :end-space="!!accommodationUrl" />
    </button>
    <a
      v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="accommodationLabel" data-testid="accommodation-link"
      class="state absolute inset-y-0 right-3 my-auto flex size-11 items-center justify-center rounded-full bg-card-deep text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
    ><PhBed :size="22" aria-hidden="true" /></a>
  </div>
</template>
