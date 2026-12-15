<script setup lang="ts">
import { PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'

// Figma: trip-ticket-card — perforated ticket with the trip badge, status line and date range. Tap opens trip editing.
defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex'>; title: string; subtitle: string; label: string }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    class="relative block w-full overflow-hidden rounded-3xl bg-gradient-to-r from-card from-[38%] to-card-deep text-left shadow-[0_1px_1px_#0000000d,0_3px_1.5px_#0000000a,0_7px_2px_#00000005] transition-transform active:scale-[0.99]"
    @click="$emit('open')"
  >
    <span class="flex items-center gap-3 p-3">
      <TripCodeBadge :code="trip.code" :color-index="trip.colorIndex" />
      <span class="relative z-10 flex min-w-0 flex-1 flex-col pl-3">
        <span class="truncate text-base text-ink">{{ title }}</span>
        <span class="truncate text-sm text-stamp">{{ subtitle }}</span>
      </span>
      <span class="flex size-12 shrink-0 items-center justify-center" aria-hidden="true"><PhCaretRight :size="24" /></span>
    </span>
    <!-- perforation: dashed divider with a punched notch, as in the ticket artwork -->
    <span class="pointer-events-none absolute top-px left-[96px] h-[calc(100%-2px)] border-l-2 border-dashed border-line" aria-hidden="true" />
    <span class="pointer-events-none absolute top-[34px] left-[88px] size-4 rounded-full bg-card-deep/70" aria-hidden="true" />
  </button>
</template>
