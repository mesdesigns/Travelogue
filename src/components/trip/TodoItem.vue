<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhTrash } from '@phosphor-icons/vue'
import type { Todo } from '@/types'
import { useSwipeRemove } from '@/composables/useSwipeRemove'

// Figma: todo-item (Default | Done | Gone). Tapping the scalloped stamp marks it done (green + check);
// the parent removes it from the list shortly after (Gone), with undo.
// Swipe the row to the left to delete it (the parent offers undo); with a keyboard, press Delete on the checkbox.
let uid = 0
const hintId = `todo-hint-${++uid}-${Math.random().toString(36).slice(2, 7)}`
const props = defineProps<{ todo: Todo }>()
const emit = defineEmits<{ toggle: []; remove: [] }>()
const { t } = useI18n()
const swipe = useSwipeRemove(() => emit('remove'))

// 12-point scallop, same silhouette as the Figma "shape"
const path = computed(() => {
  const pts: string[] = []
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2
    const r = 17 + 1.6 * Math.cos(a * 12)
    pts.push(`${i ? 'L' : 'M'}${(21 + r * Math.cos(a)).toFixed(2)},${(21 + r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join('') + 'Z'
})
</script>

<template>
  <div class="relative overflow-hidden rounded-lg" data-testid="todo-row">
    <!-- revealed behind the row while swiping -->
    <div class="absolute inset-0 flex items-center justify-end rounded-lg bg-danger pr-5 text-on-danger" :style="{ opacity: swipe.reveal.value }" aria-hidden="true">
      <PhTrash :size="24" />
    </div>
    <div class="relative flex min-h-12 items-center gap-2 bg-bg" data-no-swipe style="touch-action: pan-y" :style="swipe.style.value" v-bind="swipe.handlers">
    <button
      type="button" role="checkbox" :aria-checked="todo.done"
      :aria-label="todo.done ? t('today.todo.undone', { title: todo.title }) : t('today.todo.done', { title: todo.title })"
      class="group flex size-12 shrink-0 items-center justify-center rounded-full"
      :aria-describedby="hintId" aria-keyshortcuts="Delete"
      @click.capture="(e: MouseEvent) => { if (swipe.didDrag()) { e.stopPropagation(); e.preventDefault() } }"
      @click="$emit('toggle')"
      @keydown.delete.prevent="$emit('remove')"
    >
      <svg viewBox="0 0 42 42" class="size-[42px] transition-transform duration-300 ease-spring group-active:scale-90" :class="todo.done ? 'scale-105' : ''" aria-hidden="true">
        <path :d="path" :fill="todo.done ? '#3f6a2e' : 'var(--color-surface)'" class="transition-colors duration-300" />
        <g v-if="todo.done" class="origin-center animate-[todo-pop_260ms_ease-out]">
          <circle cx="21" cy="21" r="9" fill="none" stroke="#f2efe9" stroke-width="1.5" />
          <path d="M16.8 21.3l3 3 5.4-5.8" fill="none" stroke="#f2efe9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </g>
      </svg>
    </button>
    <span
      class="min-w-0 flex-1 rounded-lg px-3 py-3 text-base transition-colors duration-300"
      :class="todo.done ? 'bg-[#3f6a2e] text-[#f2efe9]' : 'bg-surface text-ink'"
    >{{ todo.title }}</span>
    <span :id="hintId" class="sr-only">{{ t('today.todo.removeHint') }}</span>
    </div>
  </div>
</template>

<style>
@keyframes todo-pop { from { transform: scale(0.4); opacity: 0 } to { transform: scale(1); opacity: 1 } }
</style>
