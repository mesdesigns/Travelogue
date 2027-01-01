<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SettingsMenu from '@/components/settings/SettingsMenu.vue'
import DesktopTopBar from '@/components/ui/DesktopTopBar.vue'
import { useInShell } from '@/composables/useShell'
import BackButton from '@/components/ui/BackButton.vue'
import TextField from '@/components/ui/TextField.vue'
import BackupNotice from '@/components/settings/BackupNotice.vue'
import PassportCard from '@/components/settings/PassportCard.vue'
import PartnerAvatar from '@/components/settings/PartnerAvatar.vue'
import { PhCaretRight, PhUsers } from '@phosphor-icons/vue'
import ProfileAvatar from '@/components/settings/ProfileAvatar.vue'
import AvatarSheet from '@/components/settings/AvatarSheet.vue'
import { cleanDisplayName, DISPLAY_NAME_MAX } from '@/utils/avatar'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n()
const router = useRouter()
const inShell = useInShell()
const settings = useSettingsStore()

// The You page (the old Settings): profile card (passport map + account), your travel stats and the settings menu groups.
const account = computed(() => settings.state.account)
// The name people see is the profile's display name (it syncs); `account.name` stays the sign-in address.
const name = computed({
  get: () => settings.state.profile.displayName,
  set: (v: string) => { settings.state.profile.displayName = v.slice(0, DISPLAY_NAME_MAX) },
})
const tidyName = () => { settings.state.profile.displayName = cleanDisplayName(settings.state.profile.displayName) }
const pictureOpen = ref(false)
const avatarName = computed(() => settings.state.profile.displayName || account.value?.name || '')
function back() {
  if (window.history.state?.back) router.back()
  else router.push('/')
}
</script>

<template>
  <div class="flex min-h-dvh flex-col">
  <!-- Desktop: "Profile" top bar; the menu groups are the column to the left (see DesktopShell) -->
  <DesktopTopBar v-if="inShell" :title="t('shell.profile')" />
  <div class="flex flex-1 flex-col" style="padding-left: var(--shell-inset, 0px)">
  <main class="flex flex-col gap-8 bg-bg px-8" :class="inShell ? '@container mx-auto w-full max-w-[1040px] flex-1 py-10' : 'safe-top min-h-dvh pb-28'">
    <header v-if="!inShell" class="flex items-center">
      <BackButton @click="back" />
      <h1 class="min-w-0 flex-1 [overflow-wrap:anywhere] font-display text-[clamp(1.75rem,9vw,2.25rem)] leading-tight text-ink">{{ t('settings.title') }}</h1>
    </header>

    <!-- Desktop, wide enough: the passport card and the account card sit side by side (the map would be needlessly tall on its own). -->
    <div class="flex w-full flex-col @3xl:grid @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @3xl:gap-6" :class="account && 'gap-2'">
      <PassportCard :rounded="account ? 'all' : 'top'" class="@3xl:rounded-3xl" />
      <BackupNotice v-if="!account" class="@3xl:justify-center @3xl:rounded-3xl" />
      <div v-else class="flex flex-col gap-5 rounded-3xl bg-card-deep px-4 py-6">
       <div class="flex items-center gap-3">
        <button type="button" class="press relative shrink-0 rounded-full outline-offset-2 hover:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-ink)_12%,transparent)]" :aria-label="t('settings.profile.changePicture')" data-testid="avatar-button" @click="pictureOpen = true">
          <ProfileAvatar :avatar="settings.state.profile.avatar" :name="avatarName" :size="72" class="min-[390px]:hidden" />
          <ProfileAvatar :avatar="settings.state.profile.avatar" :name="avatarName" :size="94" class="max-[389px]:hidden" />
        </button>
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <TextField v-model="name" :label="t('settings.profile.username')" hide-label :placeholder="t('settings.profile.usernamePlaceholder')" :disabled="!account" :maxlength="DISPLAY_NAME_MAX" autocomplete="nickname" enterkeyhint="done" name="display-name" @focusout="tidyName" />
          <p class="flex h-10 items-center gap-[11px] rounded-[10px] bg-muted p-2.5 text-sm font-normal text-on-accent" :title="account?.server">
            <span class="min-w-0 flex-1 truncate opacity-90" data-testid="server-label">{{ account ? t('settings.profile.connectedToServer') : t('settings.profile.notConnected') }}</span>
            <span class="size-2.5 shrink-0 rounded-full" :class="account ? 'bg-trip-3' : 'bg-scrollbar'" role="img" :aria-label="account ? t('settings.profile.connected') : t('settings.profile.notConnected')" />
          </p>
        </div>
       </div>
        <!-- The travel partner lives in the profile card: their picture and status, one tap to the partner page -->
        <RouterLink to="/settings/partner" class="press flex min-h-[56px] items-center gap-3 rounded-2xl bg-card px-3 py-2" data-testid="partner-link">
          <PartnerAvatar v-if="settings.state.partner" :size="40" />
          <span v-else class="flex size-10 shrink-0 items-center justify-center rounded-full bg-card-deep" aria-hidden="true"><PhUsers :size="24" /></span>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-base font-medium text-ink">{{ settings.state.partner?.name || t('settings.menu.partner') }}</span>
            <span class="truncate text-xs font-medium text-muted">{{ settings.state.partner ? t('settings.partner.joined') : t('settings.partner.noneDesc') }}</span>
          </span>
          <PhCaretRight :size="20" class="shrink-0 text-muted" aria-hidden="true" />
        </RouterLink>
      </div>
    </div>

    <SettingsMenu v-if="!inShell" />
    <AvatarSheet :open="pictureOpen" @close="pictureOpen = false" />
  </main>
  </div>
  </div>
</template>
