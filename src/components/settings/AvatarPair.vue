<script setup lang="ts">
import { computed } from 'vue'
import ProfileAvatar from './ProfileAvatar.vue'
import { useSettingsStore } from '@/stores/settings'

// You and your travel partner, overlapping, at any size. Used wherever something is shared (trip badge, top bar, share row).
// Renders nothing without a partner. Decorative: names sit next to it in text.
const props = withDefaults(defineProps<{ size?: number }>(), { size: 24 })
const settings = useSettingsStore()
const partner = computed(() => settings.state.partner)
const me = computed(() => settings.state.profile)
const myName = computed(() => me.value.displayName || settings.state.account?.name || '')
</script>

<template>
  <span v-if="partner" class="inline-flex shrink-0 items-center" aria-hidden="true" data-testid="avatar-pair">
    <span class="rounded-full bg-bg p-[1.5px]"><ProfileAvatar :avatar="me.avatar" :name="myName" :size="props.size" data-testid="avatar-me" /></span>
    <span class="rounded-full bg-bg p-[1.5px]" :style="{ marginLeft: `-${Math.round(props.size * 0.3)}px` }"><ProfileAvatar :avatar="{ image: partner.avatar ?? null }" :name="partner.name" :size="props.size" data-testid="partner-avatar-small" /></span>
  </span>
</template>
