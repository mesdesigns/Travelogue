<script setup lang="ts">
import { TRIP_COLORS } from '@/types'
// Figma: trip-day-header — date heading with a trip-coloured pill ("1st day", "Day 3", "Today").
defineProps<{ title: string; badge?: string; colorIndex: number }>()
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <h2 class="text-base text-ink">{{ title }}</h2>
    <span v-if="badge" class="shrink-0 rounded-full px-3 py-1 text-sm font-extrabold text-on-danger" :style="{ background: TRIP_COLORS[colorIndex % TRIP_COLORS.length] }">{{ badge }}</span>
  </div>
</template>
