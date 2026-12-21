<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Idea } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'

// Figma: idea-card (8 category variants = colored dot). Tap opens options; press-and-hold (or mouse drag) drags it onto a day.
defineProps<{ idea: Idea; dragging?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    data-draggable="idea"
    :data-id="idea.id"
    :aria-description="t('planner.item.dragHint')"
    class="state relative flex min-h-12 w-[156px] shrink-0 select-none flex-col items-start justify-center overflow-hidden rounded-lg bg-bg px-[11px] py-[7px] text-left [-webkit-touch-callout:none] transition-[background-color]"
    :class="dragging ? 'drag-slot dashed-frame' : ''"
  >
    <span class="max-w-[118px] truncate text-xs leading-tight text-ink">{{ idea.title }}</span>
    <span class="text-xs leading-tight text-muted">{{ idea.time ? `${idea.time} · ` : '' }}{{ t(`planner.categories.${idea.category}`) }}</span>
    <span class="absolute right-[11px] top-[6px] size-2.5 rounded-full" :style="{ background: CATEGORY_COLORS[idea.category] }" aria-hidden="true" />
  </button>
</template>
