<script setup lang="ts">
import { useI18n } from 'vue-i18n'

// The one line at the top of the ideas tray / panel. It says what the tray is doing: holding ideas, waiting for a spot
// for the picked one, or ready to take an activity back.
defineProps<{ count: number; picked?: string; accepting?: boolean }>()
const emit = defineEmits<{ details: []; cancel: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex min-h-11 min-w-0 flex-1 items-center gap-2">
    <template v-if="accepting">
      <p class="min-w-0 flex-1 text-center text-sm font-medium">{{ t('planner.drawer.keep') }}</p>
    </template>
    <template v-else-if="picked">
      <p role="status" class="line-clamp-2 min-w-0 flex-1 text-sm">{{ t('planner.drawer.picked', { title: picked }) }}</p>
      <button type="button" class="press min-h-11 shrink-0 rounded-full px-3 text-sm font-medium underline underline-offset-4 outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-on-accent" @pointerdown.stop @click="emit('details')">{{ t('planner.drawer.details') }}</button>
      <button type="button" class="press min-h-11 shrink-0 rounded-full bg-on-accent px-4 text-sm font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-on-accent" @pointerdown.stop @click="emit('cancel')">{{ t('planner.drawer.cancel') }}</button>
    </template>
    <template v-else>
      <h2 class="font-display text-2xl leading-none text-on-accent">{{ t('planner.drawer.title') }}</h2>
      <span v-if="count" class="rounded-full bg-accent px-2.5 py-0.5 text-sm tabular-nums text-on-dark" data-testid="ideas-count">{{ count }}</span>
      <p class="line-clamp-2 min-w-0 flex-1 text-right text-xs text-on-dark-muted">{{ t('planner.drawer.hint') }}</p>
    </template>
  </div>
</template>
