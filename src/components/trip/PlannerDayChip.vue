<script setup lang="ts">
// Figma: planner-day-chip (56x71). Selected = dark brown, idle = beige. Doubles as a drop target for dragging.
import { haptic } from '@/utils/haptics'

defineProps<{
  top: string // "Sun" or "Ideas"
  value: string | number // day of month or idea count
  selected?: boolean
  label: string
  dropDate?: string // set on day chips so drag & drop can find them
  dropIdeas?: boolean
  over?: boolean
}>()
</script>

<template>
  <button
    type="button"
    :aria-pressed="selected"
    :aria-label="label"
    :data-drop-date="dropDate"
    :data-drop-ideas="dropIdeas ? '' : undefined"
    class="press pop-selected relative flex h-[71px] w-14 shrink-0 flex-col items-center rounded-xl pt-2 transition-[box-shadow] duration-[250ms] ease-emphasized"
    :class="[selected ? 'bg-[#33302e] text-[#cfc8bd]' : 'bg-[#e3ddd5] text-ink', over ? 'scale-105 ring-2 ring-ink' : '']"
    @click="haptic('tick')"
  >
    <span class="text-sm leading-tight">{{ top }}</span>
    <span
      class="mt-[7px] flex size-8 items-center justify-center rounded-sm text-base shadow-[inset_0_3px_3px_#00000036,inset_0_1px_2px_#0000003d]"
      :class="selected ? 'bg-accent text-[#cfc8bd]' : 'bg-[#2b241c1a] text-ink'"
    >{{ value }}</span>
  </button>
</template>
