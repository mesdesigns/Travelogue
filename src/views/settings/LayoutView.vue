<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import { useSettingsStore } from '@/stores/settings'
import { useDetectedLayout } from '@/composables/useLayout'
import { LAYOUT_MODES, type LayoutMode } from '@/utils/layout'

const { t } = useI18n()
const settings = useSettingsStore()
const detected = useDetectedLayout()
const options = computed<{ value: LayoutMode; label: string; hint?: string }[]>(() =>
  LAYOUT_MODES.map((value) => ({ value, label: t(`settings.layout.${value}`) })))
const description = computed(() => (settings.state.layoutMode === 'auto'
  ? t('settings.layout.autoDesc', { detected: t(`settings.layout.${detected.value}`) })
  : t(`settings.layout.${settings.state.layoutMode}Desc`)))
</script>

<template>
  <SettingsPage :title="t('settings.layout.title')" back-to="/settings">
    <SettingsSection :label="t('settings.layout.section')" :note="t('settings.layout.note')">
      <SettingsRadioGroup v-model="settings.state.layoutMode" :label="t('settings.layout.section')" :options="options" />
      <p class="px-3 pt-3 text-sm font-medium text-ink" data-testid="layout-description" aria-live="polite">{{ description }}</p>
    </SettingsSection>
  </SettingsPage>
</template>
