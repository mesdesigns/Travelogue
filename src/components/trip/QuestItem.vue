<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCheckCircle, PhMapPin } from '@phosphor-icons/vue'
import type { Activity } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatTime } from '@/utils/planner'

// Days: one line of the day's "quest log". Time, a marker on the thread, the name. Flat until it matters:
// the next one only gets a ringed marker and a quiet word. No grip: it stays tappable (edit, move) and can be picked up by press-and-hold.
const props = defineProps<{ activity: Activity; next?: boolean; past?: boolean; first?: boolean; last?: boolean; dragging?: boolean; draggable?: boolean; landed?: boolean }>()
defineEmits<{ open: [] }>()
const { t, locale } = useI18n()
const time = computed(() => formatTime(props.activity.time, true, locale.value))
const quiet = computed(() => props.activity.done || props.past)
</script>

<template>
  <div class="flex items-stretch rounded-2xl" :class="[dragging ? 'opacity-40' : '', landed ? 'quest-landed' : '']">
    <button
      type="button"
      :data-draggable="draggable ? 'activity' : undefined"
      :data-id="activity.id"
      :aria-description="draggable ? t('planner.item.dragHint') : undefined"
      class="state flex min-h-14 data-[draggable]:cursor-grab min-w-0 flex-1 select-none items-stretch gap-3 rounded-2xl px-2 text-left outline-offset-[-2px] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ink"
      @click="$emit('open')"
    >
      <span class="w-11 shrink-0 self-center text-sm tabular-nums" :class="next ? 'font-medium text-ink' : 'text-muted'">{{ time }}</span>
      <!-- this activity's marker, joined by a thread to the others in the same part of the day -->
      <span class="relative flex w-5 shrink-0 items-center justify-center">
        <span v-if="!(first && last)" data-thread class="absolute left-[9px] w-0.5 bg-line" :class="[first ? 'top-1/2' : 'top-0', last ? 'bottom-1/2' : 'bottom-0']" aria-hidden="true" />
        <span v-if="activity.done" class="relative flex size-5 items-center justify-center rounded-full bg-bg"><PhCheckCircle :size="20" weight="fill" class="text-[#3f6a2e]" role="img" :aria-label="t('planner.item.done')" /></span>
        <span v-else-if="next" class="relative flex size-5 items-center justify-center rounded-full border-2 border-ink bg-bg" aria-hidden="true"><span class="size-2 rounded-full" :style="{ background: CATEGORY_COLORS[activity.category] }" /></span>
        <span v-else class="relative size-2.5 rounded-full" :style="{ background: CATEGORY_COLORS[activity.category] }" aria-hidden="true" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col justify-center py-2">
        <span class="flex min-w-0 items-center gap-2">
          <span class="truncate text-base" :class="quiet ? 'text-muted' : 'text-ink'">{{ activity.title }}</span>
          <span v-if="next" class="shrink-0 text-xs text-muted">{{ t('days.next') }}</span>
        </span>
        <span class="truncate text-xs text-muted">{{ t(`planner.categories.${activity.category}`) }}</span>
      </span>
    </button>
    <a
      v-if="activity.link" :href="activity.link" target="_blank" rel="noopener noreferrer" :aria-label="t('planner.sheet.openLink')"
      class="press flex min-w-11 shrink-0 items-center justify-center rounded-2xl text-muted outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ink"
    ><PhMapPin :size="18" weight="fill" aria-hidden="true" /></a>
  </div>
</template>
