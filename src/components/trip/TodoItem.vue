<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Todo } from '@/types'

// Figma: todo-item (Default | Done | Gone). Tapping the scalloped stamp marks it done (green + check);
// the parent removes it from the list shortly after (Gone), with undo.
const props = defineProps<{ todo: Todo }>()
defineEmits<{ toggle: [] }>()
const { t } = useI18n()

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
  <div class="flex min-h-12 items-center gap-2">
    <button
      type="button" role="checkbox" :aria-checked="todo.done"
      :aria-label="todo.done ? t('today.todo.undone', { title: todo.title }) : t('today.todo.done', { title: todo.title })"
      class="group flex size-12 shrink-0 items-center justify-center rounded-full"
      @click="$emit('toggle')"
    >
      <svg viewBox="0 0 42 42" class="size-[42px] transition-transform duration-200 group-active:scale-90" :class="todo.done ? 'scale-105' : ''" aria-hidden="true">
        <path :d="path" :fill="todo.done ? '#3f6a2e' : '#e4e0db'" class="transition-colors duration-200" />
        <g v-if="todo.done" class="origin-center animate-[todo-pop_260ms_ease-out]">
          <circle cx="21" cy="21" r="9" fill="none" stroke="#f2efe9" stroke-width="1.5" />
          <path d="M16.8 21.3l3 3 5.4-5.8" fill="none" stroke="#f2efe9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </g>
      </svg>
    </button>
    <span
      class="min-w-0 flex-1 rounded-lg px-3 py-3 text-base transition-colors duration-200"
      :class="todo.done ? 'bg-[#3f6a2e] text-[#f2efe9]' : 'bg-[#e4e0db] text-ink'"
    >{{ todo.title }}</span>
  </div>
</template>

<style>
@keyframes todo-pop { from { transform: scale(0.4); opacity: 0 } to { transform: scale(1); opacity: 1 } }
</style>
