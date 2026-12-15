<script setup lang="ts">
// Figma: round-icon-button (64px circle, card background, pressed = deeper card).
defineProps<{ label: string }>()
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    class="flex size-16 shrink-0 items-center justify-center rounded-full bg-card p-2.5 transition-colors duration-100 active:bg-card-deep"
  >
    <slot />
  </button>
</template>
