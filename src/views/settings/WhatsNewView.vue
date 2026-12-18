<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import SettingsPage from '@/components/settings/SettingsPage.vue'
import { CHANGELOG } from '@/utils/changelog'
import { APP_VERSION } from '@/utils/appInfo'

// Release notes, newest first. Content lives in src/utils/changelog.ts.
const { t, locale } = useI18n()
const fmt = (iso: string) => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
</script>

<template>
  <SettingsPage :title="t('settings.whatsNew.title')" back-to="/settings">
    <ol class="flex flex-col gap-6">
      <li v-for="e in CHANGELOG" :key="e.version">
        <section :aria-labelledby="`wn-${e.version}`">
          <h2 :id="`wn-${e.version}`" class="flex flex-wrap items-baseline gap-x-2 px-3 text-base font-medium text-ink">
            {{ t('settings.whatsNew.version', { version: e.version }) }}
            <span v-if="e.version === APP_VERSION" class="rounded-full bg-accent px-2 py-0.5 text-xs text-on-accent">{{ t('settings.whatsNew.current') }}</span>
          </h2>
          <p class="px-3 pb-2 text-sm text-muted"><time :datetime="e.date">{{ fmt(e.date) }}</time></p>
          <ul class="list-disc border-t border-accent py-3 pl-8 pr-3 text-sm text-ink">
            <li v-for="c in e.changes" :key="c" class="py-1">{{ c }}</li>
          </ul>
        </section>
      </li>
    </ol>
  </SettingsPage>
</template>
