<script setup lang="ts">
// Figma: splash-travelogue. Shows the brand briefly, then moves on to onboarding-start.
// Already-onboarded people who open /splash go straight home.
import { onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import BrandSplash from '@/views/onboarding/BrandSplash.vue'

const SPLASH_MS = 1600
const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  if (settings.state.onboarded) { router.replace({ name: 'home' }); return }
  // replace: Back from onboarding must not return to the splash
  timer = setTimeout(() => router.replace({ name: 'onboarding' }), SPLASH_MS)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <BrandSplash :title="t('onboarding.title')" />
</template>
