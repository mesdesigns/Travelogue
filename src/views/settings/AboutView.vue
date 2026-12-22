<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretDown } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { debugMode, isDemo } from '@/utils/mode'
import { APP_VERSION } from '@/utils/appInfo'

// Figma: about. Version, credits rows (open in place) and the wordmark.
const { t } = useI18n()
const open = ref<'designed' | 'icons' | null>(null)
</script>

<template>
  <SettingsPage :title="t('settings.about.title')" back-to="/settings">
    <div class="flex flex-col">
      <SettingsRow tag="div" :caret="false" :value="APP_VERSION">{{ t('settings.about.version') }}</SettingsRow>
      <SettingsRow :caret="false" :expanded="open === 'designed'" @click="open = open === 'designed' ? null : 'designed'">
        {{ t('settings.about.designed') }}
        <template #trailing><PhCaretDown :size="24" class="caret-flip shrink-0" :data-open="open === 'designed'" aria-hidden="true" /></template>
      </SettingsRow>
      <div class="expand" :data-open="open === 'designed'" :inert="open !== 'designed' || undefined">
        <div class="expand-inner"><p class="border-b border-accent px-3 py-3 text-sm text-ink">{{ t('settings.about.designedText') }}</p></div>
      </div>
      <SettingsRow :caret="false" :expanded="open === 'icons'" :value="t('settings.about.iconsValue')" @click="open = open === 'icons' ? null : 'icons'">
        {{ t('settings.about.icons') }}
        <template #trailing><PhCaretDown :size="24" class="caret-flip shrink-0" :data-open="open === 'icons'" aria-hidden="true" /></template>
      </SettingsRow>
      <div class="expand" :data-open="open === 'icons'" :inert="open !== 'icons' || undefined">
        <div class="expand-inner"><p class="border-b border-accent px-3 py-3 text-sm text-ink">{{ t('settings.about.iconsText') }}</p></div>
      </div>
    </div>
    <SettingsToggleRow v-model="debugMode" :label="t('settings.about.debugMode')" :description="t('settings.about.debugModeDesc')" :disabled="isDemo" data-testid="debug-toggle" />
    <p class="mt-8 text-center font-display text-5xl text-muted" aria-hidden="true">{{ t('settings.about.wordmark') }}</p>
  </SettingsPage>
</template>
