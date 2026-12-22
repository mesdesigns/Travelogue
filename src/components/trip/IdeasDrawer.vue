<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import CategoryChips from './CategoryChips.vue'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
import { useHideDock } from '@/composables/useDockHidden'
import { useOutsideTap } from '@/composables/useOutsideTap'
import { useIdeaForm } from '@/composables/useIdeaForm'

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
// The drawer is tall by default so the field, the tags and three rows of ideas are all visible. Dragging an idea out of it
// folds it down to a strip (handle + title) so the days underneath are visible; both are animated size changes.
const compact = computed(() => !!props.dimmed)

const swipe = useSwipeDismiss(() => emit('close'))
const drawer = ref<HTMLElement | null>(null)
// Tapping anywhere outside closes it (not while a drag is in progress, and not on the buttons that toggle it).
useOutsideTap(drawer, computed(() => props.open && !props.dimmed), () => emit('close'))
const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time))
watch(() => props.open, (o) => { if (!o) text.value = '' })
// Esc closes the drawer wherever focus is: opening it by the dock shortcut leaves focus on the tab (the field is not focused, so a phone's keyboard stays down).
// A sheet or dialog on top stops the key itself, so this only fires when the drawer is the front-most thing.
function onWindowKey(e: KeyboardEvent) { if (e.key === 'Escape' && !e.defaultPrevented && props.open && !props.dimmed) emit('close') }
window.addEventListener('keydown', onWindowKey)
onBeforeUnmount(() => window.removeEventListener('keydown', onWindowKey))
</script>

<template>
  <Transition :enter-from-class="fromPull ? '' : 'drawer-gone'" enter-active-class="drawer-slide" leave-active-class="drawer-slide drawer-leave" leave-to-class="drawer-gone">
    <section
      v-if="shown"
      ref="drawer"
      role="region"
      :aria-label="t('planner.drawer.title')"
      :aria-hidden="pulling || undefined"
      class="drawer-slide fixed inset-x-0 z-30 mx-auto w-full max-w-[480px] px-3 sm:px-[22px] tablet:max-w-[700px] tablet:px-8"
      :class="[dimmed ? 'pointer-events-none opacity-50' : '', pulling ? 'pointer-events-none' : '']"
      :style="{
        bottom: keyboardOpen ? 'calc(var(--keyboard-inset, 0px) + 8px)' : 'max(16px, env(safe-area-inset-bottom))',
        ...(pulling ? { transform: `translateY(${(1 - (pull ?? 0)) * 100}%)`, transition: 'none' } : {}),
      }"
      @keydown.esc.stop="emit('close')"
    >
      <div
        class="flex flex-col gap-3 overflow-y-auto rounded-2xl bg-ink px-6 pb-6 pt-2 shadow-2xl tablet:gap-4 tablet:px-8 tablet:pb-8 transition-[max-height] duration-[420ms] ease-emphasized"
        :class="compact ? 'max-h-[150px]' : 'max-h-[min(560px,calc(100dvh-var(--keyboard-inset,0px)-24px))] tablet:max-h-[min(760px,calc(100dvh-var(--keyboard-inset,0px)-40px))]'"
        :style="swipe.style.value"
      >
        <!-- Grab zone: handle + title row. Drag it down to close (a tap on the handle closes too). -->
        <div class="-mx-6 -mt-2 flex touch-none select-none flex-col gap-3 px-6 pt-2 tablet:-mx-8 tablet:px-8" v-bind="swipe.handlers">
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
          <div class="flex min-h-0 flex-col gap-3 overflow-hidden transition-opacity duration-200" :class="compact ? 'opacity-0' : ''">
            <form class="flex items-end gap-2" novalidate @submit.prevent="submit()">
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
        <!-- The idea grid folds away too while dragging (same grid 1fr -> 0fr trick). -->
        <div v-if="ideas.length" class="grid transition-[grid-template-rows,margin] duration-[360ms] ease-emphasized" :class="compact ? '-mb-3 grid-rows-[0fr]' : 'grid-rows-[1fr]'" :inert="compact || undefined">
          <div class="min-h-0 overflow-hidden rounded-lg">
            <ul
              :aria-label="t('planner.drawer.list')"
              class="grid max-h-[176px] auto-cols-[156px] grid-flow-col grid-rows-3 gap-[7px] tablet:max-h-[280px] tablet:auto-cols-[208px] tablet:grid-rows-4 tablet:gap-2 overflow-x-auto rounded-lg bg-outline p-[3px] thin-scroll"
              style="touch-action: pan-x pan-y"
            >
              <li v-for="idea in ideas" :key="idea.id" class="contents"><IdeaCard :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
            </ul>
          </div>
        </div>
        <p v-else class="rounded-lg border border-dashed border-outline px-3 py-4 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
      </div>
    </section>
  </Transition>
</template>
