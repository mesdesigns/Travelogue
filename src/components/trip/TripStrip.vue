<script setup lang="ts">
import { computed } from 'vue'
import { PhBed, PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'

// The phone version of the trip ticket: one slim row (trip color + code, status, dates) that opens trip editing, with the
// accommodation link beside it. It is the same in view and edit mode, so switching mode never moves the day below it.
const props = defineProps<{ trip: Pick<Trip, 'code' | 'colorIndex' | 'color'>; title: string; subtitle: string; label: string; accommodationUrl?: string | null; accommodationLabel: string }>()
defineEmits<{ open: [] }>()
const bg = computed(() => tripColor(props.trip))
const fg = computed(() => onColor(bg.value))
</script>

<template>
  <div class="flex items-stretch gap-2" data-testid="trip-strip">
    <button
      type="button" :aria-label="label"
      class="press flex min-h-14 min-w-0 flex-1 items-stretch overflow-hidden rounded-2xl bg-card text-left shadow-[inset_0_0_0_1px_var(--color-line)] outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
      @click="$emit('open')"
    >
      <span class="flex w-16 shrink-0 items-center justify-center text-lg font-extrabold" :style="{ background: bg, color: fg }" aria-hidden="true">{{ trip.code }}</span>
      <span class="flex min-w-0 flex-1 flex-col justify-center px-3">
        <span class="truncate text-base leading-tight text-ink">{{ title }}</span>
        <span class="truncate text-xs text-muted">{{ subtitle }}</span>
      </span>
      <PhCaretRight :size="20" class="my-auto mr-3 shrink-0 text-ink" aria-hidden="true" />
    </button>
    <a
      v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="accommodationLabel" data-testid="accommodation-link"
      class="press flex size-14 shrink-0 items-center justify-center rounded-2xl bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-line)] outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
    ><PhBed :size="24" aria-hidden="true" /></a>
  </div>
</template>
