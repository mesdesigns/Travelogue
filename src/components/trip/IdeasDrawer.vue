<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import CategoryChips from './CategoryChips.vue'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
import { useHideDock } from '@/composables/useDockHidden'
import { useOutsideTap } from '@/composables/useOutsideTap'
import { parseIdeaText } from '@/utils/ideaText'
import { periodOf } from '@/utils/planner'

// Figma: ideas-drawer (expanded). Dark sheet above the bottom bar: add-idea field + category chips + a
// 2-row horizontally scrolling grid of idea cards. Opens from the lightbulb / the "Ideas" chip; while a drag is active
// it dims and lets pointer events through so the days underneath can receive the drop.
const props = defineProps<{ open: boolean; ideas: Idea[]; dimmed?: boolean; draggingId?: string; keyboardOpen?: boolean }>()
const emit = defineEmits<{ close: []; add: [title: string, category: Category, time?: string]; 'open-idea': [id: string] }>()
const { t } = useI18n()
useHideDock(computed(() => props.open)) // the drawer takes the dock's place

const swipe = useSwipeDismiss(() => emit('close'))
const drawer = ref<HTMLElement | null>(null)
// Tapping anywhere outside closes it (not while a drag is in progress, and not on the buttons that toggle it).
useOutsideTap(drawer, computed(() => props.open && !props.dimmed), () => emit('close'))
const text = ref('')
const category = ref<Category>('other')
const input = ref<HTMLInputElement | null>(null)

// What the sentence turns into: "Go to "Musée d'Orsay" at 17:30" -> Musée d'Orsay, Sights & culture, evening 17:30.
// A tag picked by hand always wins over the guess.
const chosen = ref(false)
const parsed = computed(() => parseIdeaText(text.value))
const finalCategory = computed<Category>(() => (chosen.value ? category.value : (parsed.value.category ?? category.value)))
const changed = computed(() => !!text.value.trim() && (parsed.value.title !== text.value.trim() || parsed.value.category !== null || !!parsed.value.time))
const preview = computed(() => {
  const p = parsed.value
  const part = p.time ? `${t(`planner.period.${periodOf(p.time)}`)} ${p.time}` : ''
  return [p.title, t(`planner.categories.${finalCategory.value}`), part].filter(Boolean).join(' · ')
})
function pick(c: Category) { category.value = c; chosen.value = true }

function submit() {
  const v = text.value.trim()
  if (!v) { input.value?.focus(); return }
  emit('add', parsed.value.title || v, finalCategory.value, parsed.value.time)
  text.value = ''
  chosen.value = false
  category.value = 'other'
  nextTick(() => input.value?.focus())
}
watch(() => props.open, (o) => { if (!o) text.value = '' })
</script>

<template>
  <Transition enter-active-class="transition duration-[340ms] ease-emphasized-decelerate" enter-from-class="translate-y-6 opacity-0" leave-active-class="transition duration-[240ms] ease-emphasized-accelerate" leave-to-class="translate-y-6 opacity-0">
    <section
      v-if="open"
      ref="drawer"
      role="region"
      :aria-label="t('planner.drawer.title')"
      class="fixed inset-x-0 z-30 mx-auto w-full max-w-[480px] px-3 transition-[opacity,transform] duration-[340ms] sm:px-[22px]"
      :class="dimmed ? 'pointer-events-none translate-y-[62%] opacity-50' : ''"
      :style="{ bottom: keyboardOpen ? 'calc(var(--keyboard-inset, 0px) + 8px)' : 'max(16px, env(safe-area-inset-bottom))' }"
      @keydown.esc.stop="emit('close')"
    >
      <div class="flex max-h-[min(360px,60dvh)] flex-col gap-3 overflow-y-auto rounded-2xl bg-ink px-6 pb-6 pt-2 shadow-2xl" :style="swipe.style.value">
        <!-- Grab zone: handle + title row. Drag it down to close (a tap on the handle closes too). -->
        <div class="-mx-6 -mt-2 flex touch-none select-none flex-col gap-3 px-6 pt-2" v-bind="swipe.handlers">
          <button type="button" :aria-label="t('planner.drawer.close')" class="press mx-auto flex h-12 w-full max-w-[220px] shrink-0 items-center justify-center" @click="!swipe.didDrag() && emit('close')">
            <span class="h-1 w-[190px] max-w-full rounded-full bg-surface" aria-hidden="true" />
          </button>
          <div class="-mt-3 flex items-baseline justify-between gap-2 pb-1">
            <h2 class="font-display text-[1.875rem] leading-none text-on-accent">{{ t('planner.drawer.title') }}</h2>
            <p class="text-xs text-on-dark-muted">{{ t('planner.drawer.hint') }}</p>
          </div>
        </div>
        <form class="flex items-end gap-2" novalidate @submit.prevent="submit">
          <label class="min-w-0 flex-1">
            <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
            <input
              ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
              :placeholder="t('planner.drawer.placeholder')"
              class="h-12 w-full rounded-[10px] border border-bg bg-bg px-2.5 text-ink outline-none placeholder:text-outline focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
              style="font-size: max(16px, 1rem)"
            >
          </label>
          <button type="submit" :aria-label="t('planner.drawer.add')" class="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-outline text-ink transition-colors active:bg-[#b3aaa0]">
            <PhPlus :size="24" aria-hidden="true" />
          </button>
        </form>
        <p v-if="changed" class="-my-1 text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
        <CategoryChips :model-value="finalCategory" dark icon-only @update:model-value="pick" />
        <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="grid auto-cols-[156px] grid-flow-col grid-rows-2 gap-[7px] overflow-x-auto rounded-lg bg-outline p-[3px] thin-scroll" style="touch-action: pan-x pan-y">
          <li v-for="idea in ideas" :key="idea.id" class="contents"><IdeaCard :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
        </ul>
        <p v-else class="rounded-lg border border-dashed border-outline px-3 py-4 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
      </div>
    </section>
  </Transition>
</template>
