<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhGlobe, PhTag } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { useSettingsStore } from '@/stores/settings'

// Figma: language-units ("Region & units"): Language and Currency lead to their pickers, the 24-hour switch is right here.
const { t } = useI18n()
const settings = useSettingsStore()
const languageName = computed(() => t(`settings.language.${settings.state.language}`))
const currencyName = computed(() => (settings.state.currency === 'trip' ? t('settings.currency.perTrip') : settings.state.currency))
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
    </SettingsSection>
  </SettingsPage>
</template>
