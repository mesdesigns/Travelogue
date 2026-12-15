<script setup lang="ts">
// Figma: splash-welcome. Shown after a successful sign-in, then moves on to the home screen.
// Opening it without having signed in sends people to the start of onboarding.
import { onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import BrandSplash from '@/views/onboarding/BrandSplash.vue'

const WELCOME_MS = 1800
const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  if (!settings.state.onboarded) { router.replace({ name: 'splash' }); return }
  timer = setTimeout(() => router.replace({ name: 'home' }), WELCOME_MS)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <BrandSplash :title="t('onboarding.welcome')" />
</template>
