<script setup lang="ts">
// Figma: trip-badge (pill with name + year) — NOT the coloured date-destination badge (see TripCodeBadge).
defineProps<{ label: string }>()
</script>

<template>
  <span class="inline-flex min-w-0 max-w-[42vw] items-center justify-center rounded-full bg-card-deep px-2 py-1 text-base text-ink"><span class="truncate">{{ label }}</span></span>
</template>
