<script setup lang="ts">
import { TRIP_COLORS } from '@/types'
// Figma: cover (160px, 2px grey border, 6px radius, photo cover-fit). Falls back to a trip-coloured block with
// the destination when the booklet has no photo, so the layout never collapses.
defineProps<{ src?: string; alt: string; label: string; colorIndex: number }>()
</script>

<template>
  <div class="relative h-40 w-full overflow-hidden rounded-md border-2 border-[#bdbdbd] bg-card-deep">
    <img v-if="src" :src="src" :alt="alt" class="absolute inset-0 size-full object-cover" draggable="false" />
    <div
      v-else
      class="absolute inset-0 flex items-center justify-center px-4 text-center font-display text-xl text-on-danger"
      :style="{ background: TRIP_COLORS[colorIndex % TRIP_COLORS.length] }"
      aria-hidden="true"
    >
      <span class="line-clamp-2 break-words">{{ label }}</span>
    </div>
    <slot />
  </div>
</template>
