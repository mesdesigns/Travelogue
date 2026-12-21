<script setup lang="ts">
// Figma: trip-day-header — plain heading text for a day: the day ("1st day", "Day 3", "Today") and the date.
defineProps<{ title: string; badge?: string; colorIndex?: number; color?: string }>()
</script>

<template>
  <h2 class="text-base text-ink"><span v-if="badge" class="font-extrabold">{{ badge }}</span><span v-if="badge" aria-hidden="true"> · </span><span v-if="badge" class="sr-only">, </span>{{ title }}</h2>
</template>
