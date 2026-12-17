<script setup lang="ts">
import { computed } from 'vue'
import { TRIP_COLORS } from '@/types'
// Figma: date-destination-badge — coloured tile with 3-letter code and an inset bottom shade.
const props = withDefaults(defineProps<{ code: string; colorIndex: number; size?: number }>(), { size: 1 })
const bg = computed(() => TRIP_COLORS[props.colorIndex % TRIP_COLORS.length])
</script>

<template>
  <span
    class="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md font-extrabold text-on-danger"
    :style="{
      background: bg,
      width: `${69 * size}px`, height: `${58 * size}px`, fontSize: `${29 * size}px`,
      fontVariationSettings: '\'opsz\' 96, \'wdth\' 100',
    }"
    aria-hidden="true"
  >
    {{ code }}
    <span class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_-10px_10px_#0000002b,inset_0_-2px_5px_#00000033]" />
  </span>
</template>
