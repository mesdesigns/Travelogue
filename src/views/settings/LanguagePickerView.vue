<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import { useSettingsStore } from '@/stores/settings'
import type { Language } from '@/types'

const { t, locale, availableLocales } = useI18n()
const settings = useSettingsStore()
const options = computed<{ value: Language; label: string }[]>(() => (['system', 'en', 'de', 'fr', 'ja'] as const).map((value) => {
  // Only English exists so far; the rest stay visible but cannot be chosen yet.
  const soon = value !== 'system' && value !== 'en'
  return { value, label: t(`settings.language.${value}`), disabled: soon, hint: soon ? t('settings.comingSoon') : undefined }
}))

/** Applies the choice. Only English messages exist, so every other choice falls back to English text. */
function apply(lang: Language) {
  const wanted = lang === 'system' ? (navigator.language || 'en').slice(0, 2) : lang
  locale.value = availableLocales.includes(wanted) ? wanted : 'en'
}
watch(() => settings.state.language, apply)
</script>

<template>
  <SettingsPage :title="t('settings.language.title')" back-to="/settings/language-units">
    <SettingsSection :note="t('settings.language.note')">
      <SettingsRadioGroup v-model="settings.state.language" :label="t('settings.language.title')" :options="options" />
    </SettingsSection>
  </SettingsPage>
</template>
