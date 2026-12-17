<script setup lang="ts">
import type { Trip } from '@/types'
import TripTicket from './TripTicket.vue'

// Today's ticket: status line and the trip dates (with the year). Tap opens trip editing.
defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex' | 'color'>; title: string; subtitle: string; label: string }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <button type="button" :aria-label="label" class="block w-full rounded-3xl text-left transition-transform active:scale-[0.99]" @click="$emit('open')">
    <TripTicket :trip="trip" :title="title" :subtitle="subtitle" />
  </button>
</template>
