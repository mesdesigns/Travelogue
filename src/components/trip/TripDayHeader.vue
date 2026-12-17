<script setup lang="ts">
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
// Figma: trip-day-header — date heading with a trip-coloured pill ("1st day", "Day 3", "Today").
const props = defineProps<{ title: string; badge?: string; colorIndex: number; color?: string }>()
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <h2 class="text-base text-ink">{{ title }}</h2>
    <span v-if="badge" class="shrink-0 rounded-full px-3 py-1 text-sm font-extrabold" :style="{ background: tripColor(props), color: onColor(tripColor(props)) }">{{ badge }}</span>
  </div>
</template>
