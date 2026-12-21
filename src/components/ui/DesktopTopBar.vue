<script setup lang="ts">
// Figma: desktop top bar. A 56px strip with the screen title on the left and, on trip screens, the tabs in the middle.
defineProps<{ title: string }>()
</script>

<template>
  <header class="sticky top-0 z-30 flex h-14 shrink-0 items-center border-b border-line bg-bg px-6">
    <slot name="start" />
    <h1 :key="title" class="bump min-w-0 max-w-[40%] truncate text-lg font-semibold text-ink">{{ title }}</h1>
    <div class="absolute inset-x-0 flex justify-center"><div class="pointer-events-auto"><slot /></div></div>
    <div class="ml-auto"><slot name="end" /></div>
  </header>
</template>
