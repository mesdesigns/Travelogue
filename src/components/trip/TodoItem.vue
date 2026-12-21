<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCheck, PhPencilSimple, PhTrash } from '@phosphor-icons/vue'
import type { Todo } from '@/types'
import { useSwipeRemove } from '@/composables/useSwipeRemove'

// Figma: todo-item (Default | Done | Gone). Tapping the scalloped stamp marks it done (green + check);
// the parent removes it from the list shortly after (Gone), with undo.
// Swipe the row to the left to delete it (the parent offers undo); with a keyboard, press Delete on the checkbox.
let uid = 0
const hintId = `todo-hint-${++uid}-${Math.random().toString(36).slice(2, 7)}`
const props = defineProps<{ todo: Todo }>()
const emit = defineEmits<{ toggle: []; remove: []; rename: [title: string] }>()
const { t } = useI18n()
const swipe = useSwipeRemove(() => emit('remove'))

// Tap the title (or the pencil) to edit it in place: Enter or leaving the field saves, Escape cancels.
const editing = ref(false)
const draft = ref('')
const input = ref<HTMLInputElement | null>(null)
const editBtn = ref<HTMLButtonElement | null>(null)
async function startEdit() {
  if (swipe.didDrag()) return
  draft.value = props.todo.title; editing.value = true
  await nextTick(); input.value?.focus(); input.value?.select()
}
function finish(save: boolean, refocus = false) {
  if (!editing.value) return
  editing.value = false
  const next = draft.value.trim()
  if (save && next && next !== props.todo.title) emit('rename', next)
  if (refocus) nextTick(() => editBtn.value?.focus())
}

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
      class="group flex size-12 shrink-0 items-center justify-center rounded-full text-ink"
      :aria-describedby="hintId" aria-keyshortcuts="Delete"
      @click.capture="(e: MouseEvent) => { if (swipe.didDrag()) { e.stopPropagation(); e.preventDefault() } }"
      @click="$emit('toggle')"
      @keydown.delete.prevent="$emit('remove')"
    >
      <!-- The hover / focus / press veil is painted INSIDE the scallop (not as the button's round state layer), so the shape never turns into a circle.
           On hover (pointer devices only) the stamp also turns by half a lobe: rotate only, never grow. -->
      <svg viewBox="0 0 42 42" class="size-[42px] transition-[transform,rotate] duration-300 ease-spring group-hover:rotate-[15deg] group-active:scale-90" :class="todo.done ? 'scale-105' : ''" aria-hidden="true">
        <path :d="path" :fill="todo.done ? '#3f6a2e' : 'var(--color-surface)'" class="transition-colors duration-300" />
        <path :d="path" fill="currentColor" class="opacity-0 transition-opacity duration-200 group-hover:opacity-[0.08] group-focus-visible:opacity-10 group-active:opacity-[0.12]" :class="todo.done ? 'text-[#f2efe9]' : 'text-ink'" />
        <g v-if="todo.done" class="origin-center animate-[todo-pop_260ms_ease-out]">
          <circle cx="21" cy="21" r="9" fill="none" stroke="#f2efe9" stroke-width="1.5" />
          <path d="M16.8 21.3l3 3 5.4-5.8" fill="none" stroke="#f2efe9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </g>
      </svg>
    </button>
    <!-- Editing: the whole field turns into a raised white card with an even ink ring (inset, so the row's clipping cannot cut it) and a save button. -->
    <div v-if="editing" class="flex min-w-0 flex-1 items-center gap-1 rounded-lg bg-card pr-1 shadow-[inset_0_0_0_2px_var(--color-ink)]" data-testid="todo-editing">
      <input
        ref="input" v-model="draft" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
        :aria-label="t('today.todo.editLabel')"
        class="min-h-12 min-w-0 flex-1 rounded-lg bg-transparent px-3 py-3 text-base text-ink" style="outline: none"
        @pointerdown.stop
        @keydown.enter.prevent="finish(true, true)" @keydown.esc.prevent.stop="finish(false, true)" @blur="finish(true)"
      />
      <button
        type="button" :aria-label="t('today.todo.save')" data-testid="todo-save"
        class="press flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
        @pointerdown.prevent.stop @mousedown.prevent @click="finish(true, true)"
      ><PhCheck :size="20" weight="bold" aria-hidden="true" /></button>
    </div>
    <button
      v-else ref="editBtn" type="button" :aria-label="t('today.todo.edit', { title: todo.title })"
      class="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-3 text-left text-base transition-colors duration-300"
      :class="todo.done ? 'bg-[#3f6a2e] text-[#f2efe9]' : 'bg-surface text-ink'"
      @click.capture="(e: MouseEvent) => { if (swipe.didDrag()) { e.stopPropagation(); e.preventDefault() } }"
      @click="startEdit"
    ><span class="min-w-0 flex-1 break-words">{{ todo.title }}</span><PhPencilSimple :size="18" class="shrink-0 opacity-60" aria-hidden="true" /></button>
    <span :id="hintId" class="sr-only">{{ t('today.todo.removeHint') }}</span>
    </div>
  </div>
</template>

<style>
@keyframes todo-pop { from { transform: scale(0.4); opacity: 0 } to { transform: scale(1); opacity: 1 } }
</style>
