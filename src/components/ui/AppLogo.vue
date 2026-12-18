<script setup lang="ts">
import { DEFAULT_BRAND, UMBRELLA_PATH } from '@/utils/brand'

// The umbrella logo, always in the brand colors (dark brown on beige), whatever trip is next.
withDefaults(defineProps<{ size?: number }>(), { size: 128 })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" class="shrink-0 rounded-[22%] bg-surface" data-testid="app-logo" :data-color="DEFAULT_BRAND">
    <path :fill="DEFAULT_BRAND" :d="UMBRELLA_PATH" transform="translate(-4.8 -4.8) scale(1.3)" />
  </svg>
</template>
