<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhDotsSixVertical } from '@phosphor-icons/vue'
import type { Idea } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'

// Figma: idea-card (8 category variants = colored dot). Tap opens options; press-and-hold (or mouse drag) drags it onto a day.
// `row` is the desktop panel's version: one idea per line with a grip, instead of the drawer's fixed-width tile.
defineProps<{ idea: Idea; dragging?: boolean; row?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    data-draggable="idea"
    :data-id="idea.id"
    :aria-description="t('planner.item.dragHint')"
    class="state relative flex select-none text-left [-webkit-touch-callout:none] transition-[background-color,box-shadow,translate] duration-200 ease-spring"
    :class="[
      row
        ? 'lift min-h-12 w-full cursor-grab items-center gap-3 rounded-xl bg-bg px-3 py-2 active:cursor-grabbing'
        : 'min-h-12 w-[156px] shrink-0 flex-col items-start justify-center overflow-hidden rounded-lg bg-bg px-[11px] py-[7px]',
      dragging ? 'drag-slot dashed-frame' : '',
    ]"
  >
    <template v-if="row">
      <span class="h-8 w-1 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[idea.category] }" aria-hidden="true" />
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-base leading-tight text-ink">{{ idea.title }}</span>
        <span class="truncate text-sm leading-tight text-muted">{{ idea.time ? `${idea.time} · ` : '' }}{{ t(`planner.categories.${idea.category}`) }}</span>
      </span>
      <PhDotsSixVertical :size="22" class="shrink-0 text-muted" aria-hidden="true" />
    </template>
    <template v-else>
      <span class="max-w-[118px] truncate text-xs leading-tight text-ink">{{ idea.title }}</span>
      <span class="text-xs leading-tight text-muted">{{ idea.time ? `${idea.time} · ` : '' }}{{ t(`planner.categories.${idea.category}`) }}</span>
      <span class="absolute right-[11px] top-[6px] size-2.5 rounded-full" :style="{ background: CATEGORY_COLORS[idea.category] }" aria-hidden="true" />
    </template>
  </button>
</template>
