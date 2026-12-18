<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { PhSuitcaseSimple, PhTextAa, PhGlobe, PhBell, PhShieldCheck, PhQuestion, PhInfo, PhUsers, PhArrowsClockwise, PhCloud, PhSparkle } from '@phosphor-icons/vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import BackButton from '@/components/ui/BackButton.vue'
import TextField from '@/components/ui/TextField.vue'
import BackupNotice from '@/components/settings/BackupNotice.vue'
import TravelMap from '@/components/settings/TravelMap.vue'
import ProfileAvatar from '@/components/settings/ProfileAvatar.vue'
import AvatarSheet from '@/components/settings/AvatarSheet.vue'
import { shortServer } from '@/utils/server'
import { cleanDisplayName, DISPLAY_NAME_MAX } from '@/utils/avatar'
import { useSettingsStore } from '@/stores/settings'
import { cloud } from '@/services/config'

const { t } = useI18n()
const router = useRouter()
const settings = useSettingsStore()

// Figma: settings. Profile card (passport map + account) and the menu groups.
const account = computed(() => settings.state.account)
// The name people see is the profile's display name (it syncs); `account.name` stays the sign-in address.
const name = computed({
  get: () => settings.state.profile.displayName,
  set: (v: string) => { settings.state.profile.displayName = v.slice(0, DISPLAY_NAME_MAX) },
})
const tidyName = () => { settings.state.profile.displayName = cleanDisplayName(settings.state.profile.displayName) }
const pictureOpen = ref(false)
const server = computed(() => shortServer(account.value?.server ?? ''))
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
    ...(account.value && cloud.enabled ? [{ to: '/settings/cloud', icon: PhCloud, text: t('settings.menu.cloud') }] : []),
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
  <main class="safe-top flex min-h-dvh flex-col gap-6 bg-bg px-8 pb-28">
    <header class="flex items-center">
      <BackButton @click="back" />
      <h1 class="min-w-0 flex-1 [overflow-wrap:anywhere] font-display text-[clamp(1.75rem,9vw,2.25rem)] leading-tight text-ink">{{ t('settings.title') }}</h1>
    </header>

    <div class="flex w-full flex-col" :class="account && 'gap-2'">
      <TravelMap :rounded="account ? 'all' : 'top'" />
      <BackupNotice v-if="!account" />
      <div v-else class="flex items-center gap-3 rounded-3xl bg-card-deep px-3 py-5">
        <button type="button" class="press relative shrink-0 rounded-full outline-offset-2" :aria-label="t('settings.profile.changePicture')" data-testid="avatar-button" @click="pictureOpen = true">
          <ProfileAvatar :avatar="settings.state.profile.avatar" :size="72" class="min-[390px]:hidden" />
          <ProfileAvatar :avatar="settings.state.profile.avatar" :size="94" class="max-[389px]:hidden" />
        </button>
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <TextField v-model="name" :label="t('settings.profile.username')" hide-label :placeholder="t('settings.profile.usernamePlaceholder')" :disabled="!account" :maxlength="DISPLAY_NAME_MAX" autocomplete="nickname" enterkeyhint="done" name="display-name" @focusout="tidyName" />
          <p class="flex h-10 items-center gap-[11px] rounded-[10px] bg-muted p-2.5 text-sm font-normal text-on-accent" :title="account?.server">
            <span class="min-w-0 flex-1 truncate opacity-90" data-testid="server-label" :aria-hidden="account?.server ? true : undefined">{{ server || t('settings.profile.notConnected') }}</span>
            <span v-if="account?.server" class="sr-only">{{ t('settings.profile.serverLabel', { server: account.server }) }}</span>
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
    <AvatarSheet :open="pictureOpen" @close="pictureOpen = false" />
  </main>
</template>
