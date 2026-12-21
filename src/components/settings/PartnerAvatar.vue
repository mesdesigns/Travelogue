<script setup lang="ts">
import { computed } from 'vue'
import ProfileAvatar from './ProfileAvatar.vue'
import { useSettingsStore } from '@/stores/settings'

// The linked travel partner's picture (or their first letter) at any size. Renders nothing without a partner.
// Decorative: the name always sits next to it in text.
const props = withDefaults(defineProps<{ size?: number }>(), { size: 24 })
const settings = useSettingsStore()
const partner = computed(() => settings.state.partner)
</script>

<template>
  <ProfileAvatar v-if="partner" :avatar="{ image: partner.avatar ?? null }" :name="partner.name" :size="props.size" data-testid="partner-avatar-small" />
</template>
