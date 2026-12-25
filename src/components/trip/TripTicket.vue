<script setup lang="ts">
import { computed } from 'vue'
import { PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'

// One ticket design for the Home wheel and the Today screen. The left stub is filled with the trip color and carries the
// trip code and the trip dates; a perforation with real punched notches (cut out with a mask, so whatever is behind shows
// through) separates it from the status line.
const props = defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex' | 'color'>; title: string; subtitle?: string; detail?: string; slim?: boolean; plain?: boolean; heading?: boolean; endSpace?: boolean }>()
const bg = computed(() => tripColor(props.trip))
const fg = computed(() => onColor(bg.value)) // white on dark colors, dark brown on the pale ones
</script>

<template>
  <span class="block w-full drop-shadow-[0_2px_3px_rgba(43,36,29,0.12)]">
    <span class="ticket relative flex w-full items-stretch overflow-hidden rounded-3xl bg-card text-left" :class="slim ? 'min-h-[72px]' : 'min-h-[92px]'">
      <!-- stub: trip color, code and dates -->
      <span class="relative flex w-[124px] shrink-0 flex-col items-center justify-center gap-1 px-2 py-3 text-center" :style="{ background: bg, color: fg }">
        <span class="font-extrabold leading-none" :class="slim ? 'text-2xl' : 'text-[1.75rem]'" style="font-variation-settings: 'opsz' 96, 'wdth' 100">{{ trip.code }}</span>
        <span v-if="subtitle" class="text-xs leading-tight">{{ subtitle }}</span>
        <span class="pointer-events-none absolute inset-0 shadow-[inset_0_-12px_16px_-8px_#00000026]" aria-hidden="true" />
      </span>
      <!-- perforation -->
      <span class="pointer-events-none absolute inset-y-3 left-[124px] border-l-2 border-dashed" :style="{ borderColor: fg === '#ffffff' ? '#ffffff80' : '#2b241d59' }" aria-hidden="true" />
      <!-- main -->
      <span class="flex min-w-0 flex-1 items-center gap-2 py-3 pl-5" :class="endSpace ? 'pr-14' : 'pr-3'">
        <span class="flex min-w-0 flex-1 flex-col"><span class="text-lg leading-tight text-ink" :role="heading ? 'heading' : undefined" :aria-level="heading ? 2 : undefined">{{ title }}</span><span v-if="detail" class="text-sm text-muted">{{ detail }}</span></span>
        <PhCaretRight v-if="!plain" :size="22" class="shrink-0 text-ink" aria-hidden="true" />
      </span>
    </span>
  </span>
</template>

<style scoped>
/* punched notches where the perforation meets the top and bottom edge */
.ticket {
  --notch: 9px;
  --x: 124px;
  -webkit-mask:
    radial-gradient(circle var(--notch) at var(--x) 0, #0000 calc(var(--notch) - 0.5px), #000 var(--notch)) top / 100% 51% no-repeat,
    radial-gradient(circle var(--notch) at var(--x) 100%, #0000 calc(var(--notch) - 0.5px), #000 var(--notch)) bottom / 100% 51% no-repeat;
  mask:
    radial-gradient(circle var(--notch) at var(--x) 0, #0000 calc(var(--notch) - 0.5px), #000 var(--notch)) top / 100% 51% no-repeat,
    radial-gradient(circle var(--notch) at var(--x) 100%, #0000 calc(var(--notch) - 0.5px), #000 var(--notch)) bottom / 100% 51% no-repeat;
}
</style>
