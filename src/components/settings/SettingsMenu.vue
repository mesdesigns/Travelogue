<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhUserPlus, PhSuitcaseSimple, PhTextAa, PhGlobe, PhBell, PhShieldCheck, PhQuestion, PhInfo, PhArrowsClockwise, PhSparkle, PhTerminalWindow } from '@phosphor-icons/vue'
import SettingsSection from './SettingsSection.vue'
import SettingsRow from './SettingsRow.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import { useSettingsStore } from '@/stores/settings'
import { devMode, isSandbox } from '@/utils/mode'

// The settings menu groups. Shown on the You page (phone, tablet) and as the second column of the desktop shell.
defineProps<{ caret?: boolean; pills?: boolean }>()
const { t } = useI18n()
const settings = useSettingsStore()
const account = computed(() => settings.state.account)

type Item = { to: string; icon: Component; text: string; beta?: boolean }
const groups = computed<{ label: string; items: Item[] }[]>(() => [
  { label: t('settings.sections.trips'), items: [
    { to: '/settings/trips', icon: PhSuitcaseSimple, text: t('settings.menu.trips') },
  ] },
  { label: t('settings.sections.app'), items: [
    { to: '/settings/accessibility', icon: PhTextAa, text: t('settings.menu.accessibility') },
    { to: '/settings/language', icon: PhGlobe, text: t('settings.menu.region') },
    { to: '/settings/reminders', icon: PhBell, text: t('settings.menu.reminders'), beta: true },
  ] },
  { label: t('settings.sections.data'), items: [
    ...(account.value ? [{ to: '/settings/sync', icon: PhArrowsClockwise, text: t('settings.menu.sync') }] : [{ to: '/settings/account', icon: PhUserPlus, text: t('settings.menu.createAccount') }]),
    { to: '/settings/privacy', icon: PhShieldCheck, text: t('settings.menu.privacy') },
  ] },
  { label: t('settings.sections.support'), items: [
    { to: '/settings/help', icon: PhQuestion, text: t('settings.menu.help') },
    { to: '/settings/whats-new', icon: PhSparkle, text: t('settings.menu.whatsNew') },
    { to: '/settings/about', icon: PhInfo, text: t('settings.menu.about') },
    ...(devMode.value || isSandbox ? [{ to: '/settings/developer', icon: PhTerminalWindow, text: t('settings.menu.developer') }] : []),
  ] },
])
</script>

<template>
  <div class="flex flex-col" :class="pills ? 'menu-pills gap-6' : 'gap-10'">
    <SettingsSection v-for="g in groups" :key="g.label" :label="g.label">
      <SettingsRow v-for="i in g.items" :key="i.text" :to="i.to" :caret="false" class="settings-menu-row">
        <template #icon><component :is="i.icon" :size="24" /></template>
        {{ i.text }}
        <template v-if="i.beta" #trailing><BetaBadge /></template>
      </SettingsRow>
    </SettingsSection>
  </div>
</template>

<style scoped>
/* Desktop column (`pills`): rows are rounded tiles with no divider strokes. The current page is a card-deep tile, hover is a lighter tint of
   the same color, so stroke, fill and radius never fight. */
.menu-pills .settings-menu-row { min-height: 3.25rem; }
.menu-pills .settings-menu-row::after { opacity: 0; }
.menu-pills .settings-menu-row.router-link-active { background-color: var(--color-card-deep); }
@media (hover: hover) {
  .menu-pills .settings-menu-row:not(.router-link-active):hover { --state-o: 0; background-color: color-mix(in srgb, var(--color-card-deep) 50%, transparent); }
}
</style>
