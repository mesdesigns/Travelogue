<script setup lang="ts">
import { PhInfo } from '@phosphor-icons/vue'
// Figma: empty-state-callout (Style=Default | Dashed): info icon + two-line message.
withDefaults(defineProps<{ title: string; body?: string; dashed?: boolean }>(), { dashed: true })
</script>

<template>
  <div
    class="flex w-full items-center gap-2.5 rounded-lg px-3 py-8 text-[#494541]"
    :class="dashed ? 'border border-dashed border-accent' : 'bg-card'"
  >
    <PhInfo :size="32" weight="regular" class="shrink-0 text-muted" aria-hidden="true" />
    <p class="min-w-0 text-base">
      {{ title }}
      <span v-if="body" class="block text-[0.9375rem] text-ink">{{ body }}</span>
    </p>
  </div>
</template>
