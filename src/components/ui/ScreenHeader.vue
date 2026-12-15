<script setup lang="ts">
import BackButton from './BackButton.vue'
import TripBadge from './TripBadge.vue'
// Figma: screen-header — back button, title (Yeseva One 36), trip badge.
defineProps<{ title: string; badge?: string }>()
defineEmits<{ back: [] }>()
</script>

<template>
  <header class="flex items-center justify-between gap-2">
    <BackButton @click="$emit('back')" />
    <h1 class="min-w-0 flex-1 truncate text-center font-display leading-none text-black" style="font-size: clamp(24px, 7.6vw, 36px)">{{ title }}</h1>
    <TripBadge v-if="badge" :label="badge" class="shrink-0" />
    <span v-else class="w-14" aria-hidden="true" />
  </header>
</template>
