<script setup lang="ts">
import { PhInfo } from '@phosphor-icons/vue'
// Figma: empty-state-callout — info icon and a message on a card.
defineProps<{ tight?: boolean; dashed?: boolean }>()
</script>

<template>
  <div class="flex w-full items-center gap-3 rounded-lg px-4" :class="[tight ? 'py-4' : 'py-8', dashed ? 'border border-dashed border-accent' : 'bg-card']">
    <PhInfo :size="32" class="shrink-0 text-muted" aria-hidden="true" />
    <p class="min-w-0 flex-1 text-base font-medium text-ink"><slot /></p>
  </div>
</template>
