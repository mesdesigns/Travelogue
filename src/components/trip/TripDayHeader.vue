<script setup lang="ts">
import TripTicket from './TripTicket.vue'
// Figma: trip-day-header — the Home ticket again, per day: trip-colored stub with the day ("1st day", "Day 3", "Today"), the date beside it.
const props = defineProps<{ title: string; badge?: string; colorIndex: number; color?: string }>()
</script>

<template>
  <TripTicket v-if="badge" :trip="{ code: badge, colorIndex: props.colorIndex, color: props.color }" :title="title" slim plain heading data-testid="day-ticket" />
  <h2 v-else class="text-base text-ink">{{ title }}</h2>
</template>
