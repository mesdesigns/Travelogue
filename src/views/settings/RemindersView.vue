<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhBellRinging, PhStamp, PhHourglassMedium, PhMoonStars, PhUsers, PhCheckCircle, PhCaretRight } from '@phosphor-icons/vue'
import { formatTime } from '@/utils/planner'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import { useSettingsStore } from '@/stores/settings'

const { t, locale } = useI18n()
const settings = useSettingsStore()
const r = computed(() => settings.state.reminders)
const timeRows = computed(() => ([
  { key: 'stampTime', icon: PhCheckCircle, label: t('settings.reminders.stampTime') },
  { key: 'endOfDayTime', icon: PhMoonStars, label: t('settings.reminders.endOfDayTime') },
] as const).map((row) => ({ ...row, shown: formatTime(r.value[row.key], settings.state.hour24, locale.value) })))
</script>

<template>
  <SettingsPage :title="t('settings.reminders.title')" back-to="/settings">
    <SettingsSection :label="t('settings.reminders.notifications')" :note="r.enabled ? undefined : t('settings.reminders.masterOffNote')">
      <SettingsToggleRow v-model="r.enabled" :label="t('settings.reminders.master')" :description="t('settings.reminders.masterDesc')">
        <template #icon><PhBellRinging :size="24" /></template>
      </SettingsToggleRow>
    </SettingsSection>

    <template v-if="r.enabled">
      <SettingsSection :label="t('settings.reminders.about')">
        <SettingsToggleRow v-model="r.dailyStamp" :label="t('settings.reminders.dailyStamp')" :description="t('settings.reminders.dailyStampDesc')">
          <template #icon><PhStamp :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.tripCountdown" :label="t('settings.reminders.tripCountdown')" :description="t('settings.reminders.tripCountdownDesc')">
          <template #icon><PhHourglassMedium :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.endOfDay" :label="t('settings.reminders.endOfDay')" :description="t('settings.reminders.endOfDayDesc')">
          <template #icon><PhMoonStars :size="24" /></template>
        </SettingsToggleRow>
        <SettingsToggleRow v-model="r.partner" :label="t('settings.reminders.partner')" :description="t('settings.reminders.partnerDesc')">
          <template #icon><PhUsers :size="24" /></template>
        </SettingsToggleRow>
      </SettingsSection>

      <SettingsSection :label="t('settings.reminders.times')" :note="t('settings.reminders.timesNote')">
        <!-- The row shows the time in the chosen format; an invisible native time input on top gives the platform's own picker and keyboard
             support (16px, so iOS does not zoom). -->
        <label v-for="row in timeRows" :key="row.key" class="relative flex min-h-[66px] w-full cursor-pointer items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink">
          <component :is="row.icon" :size="24" class="shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-base font-medium text-ink">{{ row.label }}</span>
          <span class="shrink-0 text-sm font-normal text-muted" aria-hidden="true">{{ row.shown }}</span>
          <PhCaretRight :size="24" class="shrink-0" aria-hidden="true" />
          <input
            v-model="r[row.key]" type="time" required :aria-label="t('settings.reminders.timeLabel', { name: row.label, time: row.shown })"
            :data-testid="`time-${row.key}`" class="absolute inset-0 size-full cursor-pointer opacity-0" style="font-size: max(16px, 1rem)"
          />
        </label>
      </SettingsSection>
    </template>
  </SettingsPage>
</template>
