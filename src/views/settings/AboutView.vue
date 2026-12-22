<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretDown } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { devMode } from '@/utils/mode'
import { createTapCounter } from '@/utils/devUnlock'
import { useToastStore } from '@/stores/toast'
import { haptic } from '@/utils/haptics'
import { APP_VERSION } from '@/utils/appInfo'

// Figma: about. Version, credits rows (open in place) and the wordmark.
const { t } = useI18n()
const open = ref<'designed' | 'icons' | null>(null)
// Hidden: tapping the version seven times unlocks Developer options (like the build number on a phone). Nothing hints at it before the 4th tap.
const toast = useToastStore()
const taps = createTapCounter()
function tapVersion() {
  if (devMode.value) { toast.show(t('settings.about.developerAlready'), { duration: 2000 }); return }
  const r = taps.tap()
  if (r.state === 'unlocked') { devMode.value = true; haptic(); toast.show(t('settings.about.developerOn')) }
  else if (r.hint) toast.show(r.left === 1 ? t('settings.about.developerOne') : t('settings.about.developerTaps', { n: r.left }), { duration: 1500 })
}
</script>

<template>
  <SettingsPage :title="t('settings.about.title')" back-to="/settings">
    <div class="flex flex-col">
      <SettingsRow :caret="false" :value="APP_VERSION" data-testid="version-row" @click="tapVersion">{{ t('settings.about.version') }}</SettingsRow>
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
    <p class="mt-8 text-center font-display text-5xl text-muted" aria-hidden="true">{{ t('settings.about.wordmark') }}</p>
  </SettingsPage>
</template>
