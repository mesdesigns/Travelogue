<script setup lang="ts">
import { useId } from 'vue'
// Figma: settings-section-label + a group of rows + optional settings-note.
defineProps<{ label?: string; note?: string }>()
const id = useId()
</script>

<template>
  <section :aria-labelledby="label ? id : undefined" class="flex w-full flex-col items-stretch">
    <h2 v-if="label" :id="id" class="px-3 pb-1 pt-3 text-sm font-medium text-muted">{{ label }}</h2>
    <slot />
    <p v-if="note" class="px-3 pb-3 pt-1 text-xs font-medium text-muted">{{ note }}</p>
  </section>
</template>
