<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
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
const props = defineProps<{ open: boolean; ideas: Idea[]; dimmed?: boolean; draggingId?: string; keyboardOpen?: boolean; pull?: number }>()
const emit = defineEmits<{ close: []; add: [title: string, category: Category, time?: string]; 'open-idea': [id: string] }>()
const { t } = useI18n()
useHideDock(computed(() => props.open)) // the drawer takes the dock's place
// The dock's swipe-up gesture drags the drawer into view before it is open (see useDockPull).
const pulling = computed(() => !props.open && (props.pull ?? 0) > 0)
const shown = computed(() => props.open || pulling.value)
const fromPull = ref(false)
watch(shown, (v) => { fromPull.value = v && pulling.value }, { flush: 'sync' })
// Typing makes the drawer roomier (more ideas visible next to the field); dragging an idea out of it shrinks it to a strip
// so the days underneath are visible. Both are animated size changes.
// "Typing" = the field block has focus, or there is text waiting to be added. It deliberately outlasts a tap on a tag
// (Safari does not even focus buttons), otherwise the drawer would shrink under the finger mid-tap and the tap would miss.
const fieldFocus = ref(false)
let blurTimer: ReturnType<typeof setTimeout> | undefined
const typing = computed(() => fieldFocus.value || !!text.value.trim())
function onFieldIn() { clearTimeout(blurTimer); fieldFocus.value = true }
function onFieldOut(e: FocusEvent) {
  if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) return
  clearTimeout(blurTimer)
  blurTimer = setTimeout(() => { fieldFocus.value = false }, 250)
}
onBeforeUnmount(() => clearTimeout(blurTimer))
const compact = computed(() => !!props.dimmed)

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
watch(() => props.open, (o) => { if (!o) { text.value = ''; fieldFocus.value = false } })
</script>

<template>
  <Transition :enter-from-class="fromPull ? '' : 'drawer-gone'" enter-active-class="drawer-slide" leave-active-class="drawer-slide drawer-leave" leave-to-class="drawer-gone">
    <section
      v-if="shown"
      ref="drawer"
      role="region"
      :aria-label="t('planner.drawer.title')"
      :aria-hidden="pulling || undefined"
      class="drawer-slide fixed inset-x-0 z-30 mx-auto w-full max-w-[480px] px-3 sm:px-[22px]"
      :class="[dimmed ? 'pointer-events-none opacity-50' : '', pulling ? 'pointer-events-none' : '']"
      :style="{
        bottom: keyboardOpen ? 'calc(var(--keyboard-inset, 0px) + 8px)' : 'max(16px, env(safe-area-inset-bottom))',
        ...(pulling ? { transform: `translateY(${(1 - (pull ?? 0)) * 100}%)`, transition: 'none' } : {}),
      }"
      @keydown.esc.stop="emit('close')"
    >
      <div
        class="flex flex-col gap-3 overflow-y-auto rounded-2xl bg-ink px-6 pb-6 pt-2 shadow-2xl transition-[max-height] duration-[420ms] ease-emphasized"
        :class="typing && !compact ? 'max-h-[min(560px,calc(100dvh-var(--keyboard-inset,0px)-24px))]' : 'max-h-[min(360px,60dvh)]'"
        :style="swipe.style.value"
      >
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
        <!-- Field, preview and tags fold away while an idea is being dragged out (grid 1fr -> 0fr animates the height). -->
        <div class="grid transition-[grid-template-rows,margin] duration-[360ms] ease-emphasized" :class="compact ? '-mb-3 grid-rows-[0fr]' : 'grid-rows-[1fr]'" :inert="compact || undefined">
          <div class="flex min-h-0 flex-col gap-3 overflow-hidden transition-opacity duration-200" :class="compact ? 'opacity-0' : ''" @focusin="onFieldIn" @focusout="onFieldOut">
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
          </div>
        </div>
        <ul
          v-if="ideas.length" :aria-label="t('planner.drawer.list')"
          class="grid auto-cols-[156px] grid-flow-col gap-[7px] overflow-x-auto rounded-lg bg-outline p-[3px] transition-[max-height] duration-[420ms] ease-emphasized thin-scroll"
          :class="typing && !compact ? 'max-h-[176px] grid-rows-3' : 'max-h-[112px] grid-rows-2'"
          style="touch-action: pan-x pan-y"
        >
          <li v-for="idea in ideas" :key="idea.id" class="contents"><IdeaCard :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
        </ul>
        <p v-else class="rounded-lg border border-dashed border-outline px-3 py-4 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
      </div>
    </section>
  </Transition>
</template>
