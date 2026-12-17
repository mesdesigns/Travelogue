<script setup lang="ts">
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
// Figma: cover (160px, 2px grey border, 6px radius, photo cover-fit). Falls back to a trip-coloured block with
// the destination when the booklet has no photo, so the layout never collapses.
const props = defineProps<{ src?: string; alt: string; label: string; colorIndex: number; color?: string }>()
</script>

<template>
  <div class="relative h-40 w-full overflow-hidden rounded-md border-2 border-line bg-card-deep">
    <img v-if="src" :src="src" :alt="alt" class="absolute inset-0 size-full object-cover" draggable="false" />
    <div
      v-else
      class="absolute inset-0 flex items-center justify-center px-4 text-center font-display text-xl"
      :style="{ background: tripColor(props), color: onColor(tripColor(props)) }"
      aria-hidden="true"
    >
      <span class="line-clamp-2 break-words">{{ label }}</span>
    </div>
    <slot />
  </div>
</template>
