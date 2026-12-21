<script setup lang="ts">
import PartnerAvatar from '@/components/settings/PartnerAvatar.vue'
// Figma: trip-badge (pill with name + year) — NOT the colored date-destination badge (see TripCodeBadge).
// `shared`: the trip is shared with the travel partner, so their picture sits in the pill.
defineProps<{ label: string; shared?: boolean }>()
</script>

<template>
  <span class="inline-flex min-w-0 max-w-[42vw] items-center justify-center gap-1.5 rounded-full bg-card-deep py-1 pr-2 text-base text-ink" :class="shared ? 'pl-1' : 'pl-2'">
    <PartnerAvatar v-if="shared" :size="24" /><span class="truncate">{{ label }}</span>
  </span>
</template>
