<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ProfileAvatar from '@/components/settings/ProfileAvatar.vue'
import PartnerAvatar from '@/components/settings/PartnerAvatar.vue'
import { useSettingsStore } from '@/stores/settings'
import SettingsMenu from '@/components/settings/SettingsMenu.vue'
import ShortcutsDialog from '@/components/ui/ShortcutsDialog.vue'
import { primaryShortcut, useShortcuts } from '@/composables/useShortcuts'
import { useTripsStore } from '@/stores/trips'
import { provideShellActions } from '@/composables/useShell'
import { orderTrips } from '@/utils/tripOrder'

// Desktop shell: no sidebar. Each screen renders DesktopTopBar (app name, title or trip switcher, tabs, shortcuts, settings); in settings a column under the bar holds the settings menu.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const trips = useTripsStore()
const settings = useSettingsStore()
const myName = computed(() => settings.state.profile.displayName || settings.state.account?.name || '')
const onProfile = computed(() => route.path === '/settings' || route.path === '/you')
const ordered = computed(() => orderTrips(trips.activeTrips, 'date'))
const inSettings = computed(() => route.path === '/you' || route.path.startsWith('/settings'))
const currentTripId = computed(() => (route.path.startsWith('/trip/') ? String(route.params.id ?? '') : ''))

// Keyboard shortcuts (listed in the dialog opened with ?). Tabs and trip switching only apply on a trip screen.
const helpOpen = ref(false)
provideShellActions({ openShortcuts: () => { helpOpen.value = true } })
const TABS = ['days', 'stamps'] as const
const tabName = computed(() => (TABS as readonly string[]).includes(String(route.name)) ? String(route.name) : 'days')
const goTab = (name: (typeof TABS)[number]) => { if (currentTripId.value) router.push({ name, params: { id: currentTripId.value } }) }
function goTrip(step: number) {
  const list = ordered.value
  if (!list.length) return
  const i = list.findIndex((x) => x.id === currentTripId.value)
  const next = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length]
  if (next.id !== currentTripId.value) router.push({ name: currentTripId.value ? tabName.value : 'days', params: { id: next.id } })
}
useShortcuts(() => ({
  '1': () => goTab('days'), '2': () => goTab('stamps'),
  '[': () => goTrip(-1), ']': () => goTrip(1),
  h: () => router.push('/'), ',': () => router.push('/settings'),
  n: () => primaryShortcut.value?.(),
  '?': () => { helpOpen.value = true },
}))
</script>

<template>
  <div class="flex min-h-dvh flex-col" data-testid="desktop-shell" :style="{ '--shell-inset': inSettings ? '300px' : '0px' }">
    <!-- In Settings the menu is a column under the top bar; screens add --shell-inset as left padding to their content. -->
    <div v-if="inSettings" class="fixed bottom-0 left-0 top-14 z-20 w-[300px] overflow-y-auto border-r border-line bg-bg px-4 pb-8 pt-4" data-testid="settings-column">
      <!-- your profile stays in view on every settings page; one click back to the profile page -->
      <RouterLink to="/settings" class="state mb-4 flex min-h-[64px] items-center gap-3 rounded-2xl bg-card px-3 py-2 no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" :class="onProfile && 'bg-card-deep'" :aria-current="onProfile ? 'page' : undefined" data-testid="settings-profile">
        <span class="inline-flex shrink-0 items-center">
          <ProfileAvatar :avatar="settings.state.profile.avatar" :name="myName" :size="44" />
          <PartnerAvatar v-if="settings.state.partner" :size="32" class="-ml-3" :outline="onProfile ? 'var(--color-card-deep)' : 'var(--color-card)'" :outline-width="2" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-base font-medium text-ink">{{ myName || t('shell.profile') }}</span>
          <span v-if="settings.state.partner" class="truncate text-xs text-muted">{{ settings.state.partner.name }}</span>
          <span v-else class="truncate text-xs text-muted">{{ t('shell.profile') }}</span>
        </span>
      </RouterLink>
      <h2 class="px-3 pb-2 font-display text-3xl leading-tight text-ink">{{ t('shell.settings') }}</h2>
      <SettingsMenu pills />
    </div>
    <div class="flex min-h-dvh min-w-0 flex-1 flex-col"><slot /></div>
    <ShortcutsDialog :open="helpOpen" @close="helpOpen = false" />
  </div>
</template>
