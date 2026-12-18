<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCheckCircle, PhMapPin } from '@phosphor-icons/vue'
import type { Activity } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatTime } from '@/utils/planner'
import { useSettingsStore } from '@/stores/settings'

// Figma: activity-pill. On Today it carries the running number; on the planner it is draggable and opens the edit sheet.
const props = defineProps<{ activity: Activity; number?: number; dragging?: boolean; draggable?: boolean; showLink?: boolean }>()
defineEmits<{ open: [] }>()
const { t, locale } = useI18n()
const settings = useSettingsStore()
const time = computed(() => formatTime(props.activity.time, true, locale.value))
</script>

<template>
  <div class="flex items-stretch overflow-hidden rounded-2xl bg-surface" :class="dragging ? 'opacity-40 outline-2 -outline-offset-2 outline-dashed outline-ink' : ''">
  <button
    type="button"
    :data-draggable="draggable ? 'activity' : undefined"
    :data-id="activity.id"
    :aria-description="draggable ? t('planner.item.dragHint') : undefined"
    class="flex min-w-0 flex-1 select-none items-center gap-3 p-3 text-left [-webkit-touch-callout:none] transition-[opacity,background-color,outline-color] duration-200 active:bg-card-deep"
    @click="$emit('open')"
  >
    <span v-if="number != null" class="flex size-9 shrink-0 items-center justify-center self-stretch rounded-full bg-[#403b36] text-base text-on-accent" aria-hidden="true">{{ number }}</span>
    <span class="flex min-w-0 flex-1 flex-col justify-center">
      <span class="truncate text-base text-ink">{{ activity.title }}</span>
      <span class="flex items-center justify-between gap-2 text-sm text-muted">
        <span class="flex min-w-0 items-center gap-1.5">
          <span class="size-2 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[activity.category] }" aria-hidden="true" />
          <span class="truncate">{{ t(`planner.categories.${activity.category}`) }}</span>
        </span>
        <span v-if="time" class="shrink-0">{{ time }}</span>
      </span>
    </span>
    <PhCheckCircle v-if="activity.done" :size="22" weight="fill" class="shrink-0 text-[#3f6a2e]" :aria-label="t('planner.item.done')" />
  </button>
  <a
    v-if="showLink && activity.link"
    :href="activity.link" target="_blank" rel="noopener noreferrer"
    :aria-label="t('planner.sheet.openLink')"
    class="press flex min-w-11 shrink-0 items-center justify-center text-ink active:bg-card-deep"
  >
    <span class="flex size-9 items-center justify-center rounded-full bg-card-deep"><PhMapPin :size="20" weight="fill" aria-hidden="true" /></span>
  </a>
  </div>
</template>
