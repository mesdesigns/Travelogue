<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import { useSettingsStore } from '@/stores/settings'
import type { Currency } from '@/types'

const { t } = useI18n()
const settings = useSettingsStore()
const options = computed<{ value: Currency; label: string }[]>(() =>
  (['trip', 'EUR', 'USD', 'GBP', 'CHF', 'JPY'] as const).map((value) => ({ value, label: t(`settings.currency.${value}`) })))
</script>

<template>
  <SettingsPage :title="t('settings.currency.title')" back-to="/settings/language-units">
    <SettingsSection :note="t('settings.currency.note')">
      <SettingsRadioGroup v-model="settings.state.currency" :label="t('settings.currency.title')" :options="options" />
    </SettingsSection>
  </SettingsPage>
</template>
