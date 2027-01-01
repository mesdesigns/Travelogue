<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Idea } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatPrice } from '@/utils/money'

// An idea, written like a line of the day: category dot, title, category. Tap picks it up (then tap where it goes);
// press-and-hold (or mouse drag) drags it onto a day. `row` fills its column (desktop), otherwise a fixed-width card for the phone tray.
defineProps<{ idea: Idea; dragging?: boolean; row?: boolean; picked?: boolean }>()
const { t, locale } = useI18n()
</script>

<template>
  <button
    type="button"
    data-draggable="idea"
    :data-id="idea.id"
    :aria-pressed="picked ? 'true' : 'false'"
    :aria-description="t('planner.item.dragHint')"
    class="state relative flex min-h-14 cursor-grab select-none items-center gap-2.5 rounded-xl px-3 py-1.5 text-left outline-offset-[-2px] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ink [&[aria-pressed=true]]:focus-visible:outline-on-accent active:cursor-grabbing transition-[background-color,box-shadow,translate] duration-200 ease-spring"
    :class="[row ? 'lift w-full' : 'w-[172px] shrink-0', picked ? 'bg-accent text-on-accent ring-2 ring-inset ring-on-accent' : 'bg-bg text-ink', dragging ? 'drag-slot dashed-frame' : '']"
  >
    <span class="size-2.5 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[idea.category] }" aria-hidden="true" />
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="truncate text-sm leading-tight">{{ idea.title }}</span>
      <span class="truncate text-xs leading-snug" :class="picked ? 'text-on-dark' : 'text-muted'">{{ idea.time ? `${idea.time} · ` : '' }}{{ t(`planner.categories.${idea.category}`) }}{{ idea.price === undefined ? '' : ` · ${formatPrice(idea, locale)}` }}</span>
    </span>
  </button>
</template>
