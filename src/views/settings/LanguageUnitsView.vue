<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhGlobe, PhTag } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n()
const settings = useSettingsStore()
const languageName = computed(() => t(`settings.language.${settings.state.language}`))
const currencyName = computed(() => (settings.state.currency === 'trip' ? t('settings.currency.perTrip') : settings.state.currency))
const opts = <K extends string>(prefix: string, keys: readonly K[]) => keys.map((value) => ({ value, label: t(`${prefix}.${value}`) }))
const distance = computed(() => opts('settings.distance', ['km', 'mi'] as const))
const temperature = computed(() => opts('settings.temperature', ['c', 'f'] as const))
const weekStart = computed(() => opts('settings.weekStart', ['monday', 'sunday', 'saturday'] as const))
</script>

<template>
  <SettingsPage :title="t('settings.region.title')" back-to="/settings">
    <SettingsSection :label="t('settings.region.languageRegion')">
      <SettingsRow to="/settings/language" :value="languageName">
        <template #icon><PhGlobe :size="24" /></template>
        {{ t('settings.region.language') }}
      </SettingsRow>
      <SettingsRow to="/settings/currency" :value="currencyName">
        <template #icon><PhTag :size="24" /></template>
        {{ t('settings.region.currency') }}
      </SettingsRow>
    </SettingsSection>
    <SettingsSection :label="t('settings.region.timeDates')">
      <SettingsToggleRow v-model="settings.state.hour24" :label="t('settings.region.hour24')" :description="t('settings.region.hour24Desc')" />
      <SettingsRadioGroup v-model="settings.state.weekStart" :label="t('settings.region.weekStart')" :options="weekStart" />
    </SettingsSection>
    <SettingsSection :label="t('settings.region.units')">
      <SettingsRadioGroup v-model="settings.state.distance" :label="t('settings.region.distance')" :options="distance" />
      <SettingsRadioGroup v-model="settings.state.temperature" :label="t('settings.region.temperature')" :options="temperature" />
    </SettingsSection>
  </SettingsPage>
</template>
