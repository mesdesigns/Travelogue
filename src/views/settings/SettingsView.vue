<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhSuitcaseSimple, PhTextAa, PhGlobe, PhBell, PhShieldCheck, PhQuestion, PhInfo, PhUsers, PhArrowsClockwise } from '@phosphor-icons/vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import BackButton from '@/components/ui/BackButton.vue'
import TextField from '@/components/ui/TextField.vue'
import BackupNotice from '@/components/settings/BackupNotice.vue'
import worldMap from '@/assets/settings/world-map.svg'
import avatarShape from '@/assets/settings/avatar-shape.svg'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()

// Figma: settings. Profile card (passport map + account) and the menu groups.
const account = computed(() => settings.state.account)
const name = computed({
  get: () => account.value?.name ?? '',
  set: (v: string) => { if (account.value) account.value.name = v },
})
function back() {
  if (window.history.state?.back) router.back()
  else router.push('/')
}

const groups = computed(() => [
  { label: t('settings.sections.trips'), items: [
    ...(account.value ? [{ to: '/settings/partner', icon: PhUsers, text: t('settings.menu.partner') }] : []),
    { to: '/settings/trips', icon: PhSuitcaseSimple, text: t('settings.menu.trips') },
  ] },
  { label: t('settings.sections.app'), items: [
    { to: '/settings/accessibility', icon: PhTextAa, text: t('settings.menu.accessibility') },
    { to: '/settings/language', icon: PhGlobe, text: t('settings.menu.region') },
    // Not built yet (needs the server): shown, but not a link.
    { to: '', icon: PhBell, text: t('settings.menu.reminders'), soon: true },
  ] },
  { label: t('settings.sections.data'), items: [
    ...(account.value ? [{ to: '/settings/sync', icon: PhArrowsClockwise, text: t('settings.menu.sync') }] : []),
    { to: '/settings/privacy', icon: PhShieldCheck, text: t('settings.menu.privacy') },
  ] },
  { label: t('settings.sections.support'), items: [
    { to: '/settings/help', icon: PhQuestion, text: t('settings.menu.help') },
    { to: '/settings/about', icon: PhInfo, text: t('settings.menu.about') },
  ] },
])
</script>

<template>
  <main class="safe-top flex min-h-dvh flex-col gap-6 bg-bg px-8 pb-28">
    <header class="flex items-center">
      <BackButton @click="back" />
      <h1 class="min-w-0 flex-1 font-display text-[clamp(28px,9vw,36px)] leading-tight text-black">{{ t('settings.title') }}</h1>
    </header>

    <div class="flex w-full flex-col">
      <div class="flex h-[257px] items-center justify-center overflow-hidden bg-accent px-4" :class="account ? 'rounded-3xl' : 'rounded-t-3xl'" aria-hidden="true">
        <img :src="worldMap" alt="" width="318" height="205" class="h-auto w-full max-w-[318px]" />
      </div>
      <BackupNotice v-if="!account" />
      <div v-else class="flex items-center gap-3 rounded-3xl bg-card-deep px-3 py-5">
        <img :src="avatarShape" alt="" width="94" height="94" class="size-[72px] shrink-0 min-[390px]:size-[94px]" />
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <TextField v-model="name" :label="t('settings.profile.username')" hide-label :placeholder="t('settings.profile.usernamePlaceholder')" :disabled="!account" :maxlength="40" autocomplete="nickname" />
          <p class="flex h-10 items-center gap-[11px] rounded-[10px] bg-muted p-2.5 text-sm font-normal text-on-accent">
            <span class="min-w-0 flex-1 truncate opacity-90">{{ account?.server || t('settings.profile.notConnected') }}</span>
            <span class="size-2.5 shrink-0 rounded-full" :class="account ? 'bg-trip-3' : 'bg-scrollbar'" role="img" :aria-label="account ? t('settings.profile.connected') : t('settings.profile.notConnected')" />
          </p>
        </div>
      </div>
    </div>

    <SettingsSection v-for="g in groups" :key="g.label" :label="g.label">
      <SettingsRow v-for="i in g.items" :key="i.text" :to="i.soon ? undefined : i.to" :tag="i.soon ? 'div' : 'button'" :value="i.soon ? t('settings.comingSoon') : undefined" :caret="false">
        <template #icon><component :is="i.icon" :size="24" /></template>
        {{ i.text }}
      </SettingsRow>
    </SettingsSection>
  </main>
</template>
