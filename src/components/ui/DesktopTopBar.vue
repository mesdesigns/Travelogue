<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhGearSix, PhKeyboard } from '@phosphor-icons/vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import PartnerAvatar from '@/components/settings/PartnerAvatar.vue'
import TripSwitcher from '@/components/ui/TripSwitcher.vue'
import { useShellActions } from '@/composables/useShell'
import { useTripsStore } from '@/stores/trips'

// Desktop top bar (replaces the sidebar). Left: app name (home) and the screen title; on a trip the title is the trip switcher.
// Middle: the tabs (slot). Right: screen actions (#end), keyboard shortcuts, settings.
defineProps<{ title: string }>()
const { t } = useI18n()
const route = useRoute()
const { openShortcuts } = useShellActions()
const onTrip = computed(() => route.path.startsWith('/trip/'))
const trips = useTripsStore()
const sharedTrip = computed(() => onTrip.value && !!trips.byId(String(route.params.id ?? ''))?.shared)
const inSettings = computed(() => route.path === '/you' || route.path.startsWith('/settings'))
const icon = 'press nudge-icon flex size-11 items-center justify-center rounded-full text-ink outline-offset-2 hover:bg-card-deep/60 focus-visible:outline-2 focus-visible:outline-ink'
</script>

<template>
  <header class="sticky top-0 z-30 grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border-b border-line bg-bg px-6">
    <div class="flex min-w-0 items-center gap-4">
      <RouterLink to="/" class="shrink-0 font-display text-[22px] leading-none text-ink no-underline outline-offset-4 focus-visible:outline-2 focus-visible:outline-ink" data-testid="topbar-home" :aria-label="t('shell.home')"><span class="flex items-center gap-2"><AppLogo :size="28" />{{ t('common.app.name') }}</span></RouterLink>
      <span class="h-5 w-px shrink-0 bg-line" aria-hidden="true" />
      <slot name="start" />
      <TripSwitcher v-if="onTrip" :title="title" />
      <PartnerAvatar v-if="sharedTrip" :size="28" class="-ml-2" />
      <h1 v-else :key="title" class="bump min-w-0 truncate text-lg font-semibold text-ink">{{ title }}</h1>
    </div>
    <div><slot /></div>
    <div class="flex items-center justify-end gap-1">
      <slot name="end" />
      <button type="button" :class="icon" :aria-label="t('shell.shortcuts.open')" data-testid="topbar-shortcuts" @click="openShortcuts()">
        <PhKeyboard :size="24" class="nudge nudge-up" aria-hidden="true" />
      </button>
      <RouterLink to="/settings" :class="[icon, inSettings && 'bg-card-deep/70']" :aria-label="t('shell.settings')" :aria-current="inSettings ? 'page' : undefined" data-testid="topbar-settings">
        <PhGearSix :size="24" class="nudge nudge-spin" aria-hidden="true" />
      </RouterLink>
    </div>
  </header>
</template>
