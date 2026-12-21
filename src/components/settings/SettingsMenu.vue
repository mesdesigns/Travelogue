<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhSuitcaseSimple, PhTextAa, PhGlobe, PhBell, PhShieldCheck, PhQuestion, PhInfo, PhUsers, PhArrowsClockwise, PhSparkle, PhDevices } from '@phosphor-icons/vue'
import SettingsSection from './SettingsSection.vue'
import SettingsRow from './SettingsRow.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import { useSettingsStore } from '@/stores/settings'

// The settings menu groups. Shown on the You page (phone, tablet) and as the second column of the desktop shell.
defineProps<{ caret?: boolean; pills?: boolean }>()
const { t } = useI18n()
const settings = useSettingsStore()
const account = computed(() => settings.state.account)

const groups = computed(() => [
  { label: t('settings.sections.trips'), items: [
    ...(account.value ? [{ to: '/settings/partner', icon: PhUsers, text: t('settings.menu.partner') }] : []),
    { to: '/settings/trips', icon: PhSuitcaseSimple, text: t('settings.menu.trips') },
  ] },
  { label: t('settings.sections.app'), items: [
    { to: '/settings/accessibility', icon: PhTextAa, text: t('settings.menu.accessibility') },
    { to: '/settings/layout', icon: PhDevices, text: t('settings.menu.layout'), beta: true },
    { to: '/settings/language', icon: PhGlobe, text: t('settings.menu.region') },
    { to: '/settings/reminders', icon: PhBell, text: t('settings.menu.reminders'), beta: true },
  ] },
  { label: t('settings.sections.data'), items: [
    ...(account.value ? [{ to: '/settings/sync', icon: PhArrowsClockwise, text: t('settings.menu.sync') }] : []),
    { to: '/settings/privacy', icon: PhShieldCheck, text: t('settings.menu.privacy') },
  ] },
  { label: t('settings.sections.support'), items: [
    { to: '/settings/help', icon: PhQuestion, text: t('settings.menu.help') },
    { to: '/settings/whats-new', icon: PhSparkle, text: t('settings.menu.whatsNew') },
    { to: '/settings/about', icon: PhInfo, text: t('settings.menu.about') },
  ] },
])
</script>

<template>
  <div class="flex flex-col gap-6" :class="pills && 'menu-pills'">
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
.menu-pills .settings-menu-row { border-radius: 12px; border-bottom-color: transparent; }
.menu-pills .settings-menu-row.router-link-active { background-color: var(--color-card-deep); }
@media (hover: hover) {
  .menu-pills .settings-menu-row:not(.router-link-active):hover { --state-o: 0; background-color: color-mix(in srgb, var(--color-card-deep) 50%, transparent); }
}
</style>
