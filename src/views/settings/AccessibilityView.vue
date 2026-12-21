<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRadioGroup from '@/components/settings/SettingsRadioGroup.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { useSettingsStore } from '@/stores/settings'
import type { TextSize } from '@/types'
import { useDetectedLayout } from '@/composables/useLayout'
import { LAYOUT_MODES, type LayoutMode } from '@/utils/layout'

const { t } = useI18n()
const settings = useSettingsStore()
const sizes = computed<{ value: TextSize; label: string }[]>(() => (['small', 'default', 'large', 'largest'] as const).map((value) => ({ value, label: t(`settings.accessibility.${value}`) })))
const detected = useDetectedLayout()
const layoutOptions = computed<{ value: LayoutMode; label: string }[]>(() =>
  LAYOUT_MODES.map((value) => ({ value, label: t(`settings.layout.${value}`) })))
const layoutDescription = computed(() => (settings.state.layoutMode === 'auto'
  ? t('settings.layout.autoDesc', { detected: t(`settings.layout.${detected.value}`) })
  : t(`settings.layout.${settings.state.layoutMode}Desc`)))
</script>

<template>
  <SettingsPage :title="t('settings.accessibility.title')" back-to="/settings">
    <SettingsSection :label="t('settings.accessibility.textSize')">
      <SettingsRadioGroup v-model="settings.state.textSize" :label="t('settings.accessibility.textSize')" :options="sizes" />
      <div class="mt-4 flex flex-col gap-1 rounded-3xl bg-card-deep p-4 font-medium">
        <p class="text-xs text-muted">{{ t('settings.accessibility.preview') }}</p>
        <p class="text-base text-ink">{{ t('settings.accessibility.previewText') }}</p>
      </div>
      <p class="px-3 pb-3 pt-1 text-xs font-medium text-muted">{{ t('settings.accessibility.textNote') }}</p>
    </SettingsSection>
    <SettingsSection :label="t('settings.accessibility.motion')">
      <SettingsToggleRow v-model="settings.state.reduceMotion" :label="t('settings.accessibility.reduceMotion')" :description="t('settings.accessibility.reduceMotionDesc')" />
    </SettingsSection>
    <SettingsSection :label="t('settings.layout.section')" :note="t('settings.layout.note')">
      <SettingsRadioGroup v-model="settings.state.layoutMode" :label="t('settings.layout.section')" :options="layoutOptions" />
      <p class="px-3 pt-3 text-sm font-medium text-ink" data-testid="layout-description" aria-live="polite">{{ layoutDescription }}</p>
    </SettingsSection>
    <SettingsSection :label="t('settings.startup.title')">
      <SettingsToggleRow v-model="settings.state.reopenLast" :label="t('settings.startup.reopenLast')" :description="t('settings.startup.reopenLastDesc')" />
    </SettingsSection>
  </SettingsPage>
</template>
