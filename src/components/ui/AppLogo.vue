<script setup lang="ts">
import { computed } from 'vue'
import { readableOn, SURFACE, UMBRELLA_PATH } from '@/utils/brand'
import { useTripsStore } from '@/stores/trips'

// The umbrella logo in the colour of the soonest trip, on a cream tile so every trip colour stays readable.
withDefaults(defineProps<{ size?: number }>(), { size: 128 })
const trips = useTripsStore()
const fill = computed(() => readableOn(trips.brandColor, SURFACE)) // light tiles need a darker shade of pale trip colours
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" class="shrink-0 rounded-[22%] bg-surface" data-testid="app-logo" :data-color="trips.brandColor">
    <path :fill="fill" :d="UMBRELLA_PATH" transform="translate(-4.8 -4.8) scale(1.3)" />
  </svg>
</template>
