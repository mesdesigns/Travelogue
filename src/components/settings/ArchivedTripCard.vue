<script setup lang="ts">
import { ref } from 'vue'
import { PhArrowCounterClockwise, PhBookOpen, PhTrash } from '@phosphor-icons/vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useI18n } from 'vue-i18n'
import { TRIP_COLORS } from '@/types'
import { useHold } from './useHold'
// Figma: archived-trip-card — colour dot, destination, dates, a Restore button and a hold-to-delete bin.
const props = defineProps<{ name: string; dates: string; colorIndex: number }>()
const emit = defineEmits<{ view: []; restore: []; delete: [] }>()
const { t } = useI18n()
const asking = ref(false)
const { progress, holding, begin, stop } = useHold(() => 1000, () => { asking.value = true })
function accept() { asking.value = false; emit('delete') }
</script>

<template>
  <li class="flex min-h-[72px] w-full flex-wrap items-center gap-3 rounded-xl bg-card p-3">
    <div class="flex min-w-[140px] flex-1 flex-col gap-1">
      <div class="flex items-center gap-2">
        <span class="size-3 shrink-0 rounded-full" :style="{ background: TRIP_COLORS[colorIndex % TRIP_COLORS.length] }" aria-hidden="true" />
        <p class="min-w-0 text-base font-medium text-ink">{{ name }}</p>
      </div>
      <p class="text-xs font-medium text-muted">{{ dates }}</p>
    </div>
    <div class="ml-auto flex items-center gap-3">
    <button
      type="button" :aria-label="t('settings.trips.viewLabel', { name })" data-testid="view-booklet"
      class="press flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-bg px-3 text-sm font-medium text-ink active:bg-card-deep"
      @click="emit('view')"
    >
      <PhBookOpen :size="16" aria-hidden="true" />
      {{ t('settings.trips.view') }}
    </button>
    <button
      type="button" :aria-label="t('settings.trips.restoreLabel', { name })"
      class="flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-bg px-3 text-sm font-medium text-ink active:bg-card-deep"
      @click="emit('restore')"
    >
      <PhArrowCounterClockwise :size="16" aria-hidden="true" />
      {{ t('settings.trips.restore') }}
    </button>
    <button
      type="button" :aria-label="t('settings.trips.deleteLabel', { name })"
      class="relative flex size-12 shrink-0 touch-none select-none items-center justify-center overflow-hidden rounded-lg bg-bg"
      :class="holding ? 'text-on-danger' : 'text-ink'"
      @pointerdown.prevent="begin" @pointerup="stop" @pointerleave="stop" @pointercancel="stop" @contextmenu.prevent
      @keydown.space.prevent="begin" @keyup.space="stop" @keydown.enter.prevent="begin" @keyup.enter="stop" @blur="stop"
    >
      <span aria-hidden="true" class="absolute inset-x-0 bottom-0 bg-danger" :style="{ height: `${progress * 100}%` }" />
      <PhTrash :size="24" class="relative" aria-hidden="true" />
    </button>
    </div>
    <ConfirmDialog :open="asking" :title="t('trips.deleteConfirm.title')" :body="t('trips.deleteConfirm.body', { destination: name })" :confirm-label="t('trips.deleteConfirm.action')" @confirm="accept" @cancel="asking = false" />
  </li>
</template>
