<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretDown, PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import IdeasHeadline from './IdeasHeadline.vue'
import CategoryChips from './CategoryChips.vue'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
import { useHideDock } from '@/composables/useDockHidden'
import { useIdeaForm } from '@/composables/useIdeaForm'

// The ideas tray: the pocket beside the plan, above where the dock was. It stays small so the day is visible and usable while it
// is open (taps outside do not close it): tap an idea then tap a spot, or drag. While anything is dragged it tucks down to its
// top line, which is also where an activity is dropped to become an idea again (data-drop-ideas).
const props = defineProps<{
  open: boolean; ideas: Idea[]; sunk?: boolean; accepting?: boolean; over?: boolean
  draggingId?: string; pickedId?: string; keyboardOpen?: boolean; pull?: number
}>()
const emit = defineEmits<{ close: []; add: [title: string, category: Category, time?: string]; pick: [id: string]; details: []; unpick: []; size: [px: number] }>()
const { t } = useI18n()
useHideDock(computed(() => props.open)) // the drawer takes the dock's place
// The dock's swipe-up gesture drags the drawer into view before it is open (see useDockPull).
const pulling = computed(() => !props.open && (props.pull ?? 0) > 0)
const shown = computed(() => props.open || pulling.value)
const fromPull = ref(false)
watch(shown, (v) => { fromPull.value = v && pulling.value }, { flush: 'sync' })
const swipe = useSwipeDismiss(() => emit('close'))
const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time))
// The tags stay out of the way until someone writes.
const writing = ref(false)
const picked = computed(() => props.ideas.find((i) => i.id === props.pickedId))
watch(() => props.open, (o) => { if (!o) { text.value = ''; writing.value = false } })
// The page keeps room for the tray (its real height), so every part of the day can be scrolled clear of it.
const root = ref<HTMLElement | null>(null)
let ro: ResizeObserver | null = null
watch(root, (el) => {
  ro?.disconnect()
  if (!el) return
  ro = new ResizeObserver(() => { if (props.open && !props.sunk) emit('size', el.offsetHeight) })
  ro.observe(el)
})
// Esc works wherever focus is: it puts a picked idea back first, then closes. A sheet or dialog on top stops the key itself.
function escape() { if (props.pickedId) emit('unpick'); else emit('close') }
function onWindowKey(e: KeyboardEvent) { if (e.key === 'Escape' && !e.defaultPrevented && props.open && !props.sunk) escape() }
window.addEventListener('keydown', onWindowKey)
onBeforeUnmount(() => { window.removeEventListener('keydown', onWindowKey); ro?.disconnect() })
</script>

<template>
  <Transition :enter-from-class="fromPull ? '' : 'drawer-gone'" enter-active-class="drawer-slide" leave-active-class="drawer-slide drawer-leave" leave-to-class="drawer-gone">
    <section
      v-if="shown"
      ref="root"
      role="region"
      :aria-label="t('planner.drawer.title')"
      :aria-hidden="pulling || undefined"
      class="drawer-slide pointer-events-none fixed inset-x-0 z-30 mx-auto w-full max-w-[480px] px-3 tablet:max-w-[700px] tablet:px-8"
      :style="{
        bottom: keyboardOpen ? 'calc(var(--keyboard-inset, 0px) + 8px)' : 'max(12px, env(safe-area-inset-bottom))',
        ...(pulling ? { transform: `translateY(${(1 - (pull ?? 0)) * 100}%)`, transition: 'none' } : {}),
      }"
      @keydown.esc.stop="escape"
    >
      <div
        data-testid="ideas-surface" data-drop-ideas
        class="relative flex max-h-[calc(100dvh-var(--keyboard-inset,0px)-24px)] flex-col gap-2 overflow-y-auto rounded-3xl bg-ink px-3 pb-3 shadow-[0_8px_32px_rgb(43_36_29/0.35)] transition-[translate,background-color] duration-[360ms] ease-emphasized"
        :class="[pulling ? '' : 'pointer-events-auto', sunk ? 'translate-y-[calc(100%-64px)]' : '', over ? 'bg-accent! ring-2 ring-inset ring-on-accent' : '']"
        :style="sunk ? undefined : swipe.style.value"
      >
        <!-- Grab zone: handle + top line. Drag it down to close. -->
        <div class="flex touch-none select-none flex-col" v-bind="swipe.handlers">
          <span class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-outline" aria-hidden="true" />
          <div class="flex items-center gap-1 pl-1 text-on-accent">
            <IdeasHeadline :count="ideas.length" :picked="picked?.title" :accepting="accepting" @details="emit('details')" @cancel="emit('unpick')" />
            <button v-if="!picked && !accepting" type="button" :aria-label="t('planner.drawer.close')" class="state flex size-11 shrink-0 items-center justify-center rounded-full text-on-dark-muted outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-on-accent" @pointerdown.stop @click="emit('close')">
              <PhCaretDown :size="20" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div class="flex flex-col gap-2 transition-opacity duration-200" :class="sunk ? 'opacity-0' : ''" :inert="sunk || undefined">
          <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="thin-scroll flex gap-1.5 overflow-x-auto rounded-2xl bg-accent p-1.5" style="touch-action: pan-x pan-y">
            <li v-for="idea in ideas" :key="idea.id" class="contents">
              <IdeaCard :idea="idea" :dragging="draggingId === idea.id" :picked="pickedId === idea.id" @click="emit('pick', idea.id)" />
            </li>
          </ul>
          <p v-else class="rounded-xl border border-dashed border-outline px-3 py-3 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
          <form class="flex items-center gap-2" novalidate @submit.prevent="submit()">
            <label class="min-w-0 flex-1">
              <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
              <input
                ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
                :placeholder="t('planner.drawer.placeholder')" @focus="writing = true"
                class="h-11 w-full rounded-xl border border-bg bg-bg px-3 text-ink outline-none placeholder:text-muted focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
                style="font-size: max(16px, 1rem)"
              >
            </label>
            <button type="submit" :aria-label="t('planner.drawer.add')" class="press flex size-11 shrink-0 items-center justify-center rounded-xl bg-outline text-ink">
              <PhPlus :size="22" aria-hidden="true" />
            </button>
          </form>
          <p v-if="changed" class="text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
          <CategoryChips v-show="writing || !!text" :model-value="finalCategory" dark icon-only @update:model-value="pick" />
        </div>
      </div>
    </section>
  </Transition>
</template>
