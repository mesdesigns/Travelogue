<script setup lang="ts">
// Figma: text-link-go-back
defineProps<{ to?: string }>()
</script>

<template>
  <component :is="to ? 'RouterLink' : 'button'" :to="to" :type="to ? undefined : 'button'"
    class="inline-flex min-h-12 items-center justify-center self-center px-3 text-base underline underline-offset-4">
    <slot />
  </component>
</template>
