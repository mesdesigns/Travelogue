<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhQuestion, PhSuitcaseSimple, PhLightbulb, PhStamp, PhArchive, PhCaretDown, PhArrowFatLinesUp, PhCheckSquare, PhCloud } from '@phosphor-icons/vue'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'

// Figma: help. Rows are static in the design; topic rows open a short explanation in place (disclosure).
const { t } = useI18n()
const router = useRouter()
const topics = [
  { key: 'trips', icon: PhSuitcaseSimple }, { key: 'pool', icon: PhLightbulb }, { key: 'stamps', icon: PhStamp },
  { key: 'shortcuts', icon: PhArrowFatLinesUp }, { key: 'todos', icon: PhCheckSquare }, { key: 'sync', icon: PhCloud },
  { key: 'booklets', icon: PhArchive },
] as const
const open = ref<string | null>(null)
</script>

<template>
  <SettingsPage :title="t('settings.help.title')" back-to="/settings">
    <SettingsSection :label="t('settings.help.tour')">
      <SettingsRow @click="router.push('/onboarding')">
        <template #icon><PhQuestion :size="24" /></template>
        {{ t('settings.help.showTour') }}
      </SettingsRow>
    </SettingsSection>
    <SettingsSection :label="t('settings.help.how')">
      <template v-for="tp in topics" :key="tp.key">
        <SettingsRow :expanded="open === tp.key" :aria-controls="`help-${tp.key}`" :caret="false" @click="open = open === tp.key ? null : tp.key">
          <template #icon><component :is="tp.icon" :size="24" /></template>
          {{ t(`settings.help.${tp.key}`) }}
          <template #trailing><PhCaretDown :size="24" class="caret-flip shrink-0" :data-open="open === tp.key" aria-hidden="true" /></template>
        </SettingsRow>
        <div class="expand" :data-open="open === tp.key" :inert="open !== tp.key || undefined">
          <div class="expand-inner"><p :id="`help-${tp.key}`" class="border-b border-accent bg-bg px-3 py-3 text-sm text-ink">{{ t(`settings.help.${tp.key}Text`) }}</p></div>
        </div>
      </template>
    </SettingsSection>
  </SettingsPage>
</template>
