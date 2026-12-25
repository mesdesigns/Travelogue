<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretDown, PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import IdeasHeadline from './IdeasHeadline.vue'
import CategoryChips from './CategoryChips.vue'
import { useIdeaForm } from '@/composables/useIdeaForm'

// Wide screens (desktop): the same tray as on phones, docked to the bottom edge and only as tall as it needs, so the day stays
// visible and usable. Tap an idea then tap a spot, or drag. While anything is dragged it sinks to its bar, which is also where an
// activity is dropped to become an idea again (data-drop-ideas). Close with the button, Esc, or by dragging the bar down.
const props = defineProps<{ ideas: Idea[]; draggingId?: string; pickedId?: string; sunk?: boolean; over?: boolean; accepting?: boolean }>()
const emit = defineEmits<{ add: [title: string, category: Category, time?: string]; pick: [id: string]; details: []; unpick: []; size: [px: number]; close: [] }>()
const { t } = useI18n()
const picked = computed(() => props.ideas.find((i) => i.id === props.pickedId))
const root = ref<HTMLElement | null>(null)
// The page keeps room for the drawer exactly (its real height), so it never covers the last rows, buttons or the right rail.
let ro: ResizeObserver | null = null
onMounted(() => {
  if (!root.value) return
  emit('size', root.value.offsetHeight)
  ro = new ResizeObserver(() => emit('size', root.value?.offsetHeight ?? 0))
  ro.observe(root.value)
})

// Drag the bar down to close: it follows the pointer (upward is rubber-banded), then slides the rest of the way out. A quick flick counts too.
const dy = ref(0)
const dragging = ref(false)
const leaving = ref(false)
let startY = 0, id = -1, moved = false, lastY = 0, lastT = 0, vel = 0, timer = 0
function down(e: PointerEvent) {
  if (leaving.value || (e.pointerType === 'mouse' && e.button !== 0)) return
  id = e.pointerId; startY = lastY = e.clientY; lastT = e.timeStamp; vel = 0; moved = false; dragging.value = true
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
}
function unlisten() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel) }
function move(e: PointerEvent) {
  if (e.pointerId !== id) return
  const raw = e.clientY - startY
  if (!moved && Math.abs(raw) < 4) return
  moved = true
  if (e.timeStamp > lastT) vel = 0.6 * vel + 0.4 * ((e.clientY - lastY) / Math.max(4, e.timeStamp - lastT))
  lastY = e.clientY; lastT = e.timeStamp
  dy.value = raw > 0 ? raw : -Math.sqrt(-raw) * 2
}
function up(e: PointerEvent) {
  if (e.pointerId !== id) return
  unlisten(); dragging.value = false
  if (!moved) return
  const flick = e.timeStamp - lastT < 80 ? vel : 0
  if (dy.value > 90 || (flick > 0.5 && dy.value > 16)) close(true)
  else dy.value = 0
}
function cancel() { unlisten(); dragging.value = false; dy.value = 0 }
/** `slide`: finish the slide down from where the finger left it, then close (otherwise the leave transition does the sliding). */
function close(slide = false) {
  if (leaving.value) return
  if (!slide) { emit('close'); return }
  leaving.value = true
  dy.value = (root.value?.offsetHeight ?? 600) + 40
  timer = window.setTimeout(() => emit('close'), 220)
}
onBeforeUnmount(() => { ro?.disconnect(); unlisten(); clearTimeout(timer); emit('size', 0) })
const dragStyle = computed(() => (dragging.value || dy.value
  ? { transform: `translateY(${dy.value}px)`, transition: dragging.value ? 'none' : 'transform 220ms var(--ease-emphasized-accelerate)' }
  : undefined))

const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time))
async function focus() { await nextTick(); input.value?.focus() }
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  if (props.pickedId) emit('unpick'); else close()
}
defineExpose({ focus })
</script>

<template>
  <Transition appear enter-from-class="drawer-gone" enter-active-class="drawer-slide" leave-active-class="drawer-slide drawer-leave" leave-to-class="drawer-gone">
  <section
    ref="root" data-testid="ideas-panel" :aria-label="t('planner.drawer.title')"
    class="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[1040px] px-10 desktop:max-w-[1280px]"
    @keydown="onKey"
  >
    <div
      data-testid="ideas-surface" data-drop-ideas
      class="pointer-events-auto relative flex flex-col rounded-t-3xl bg-ink shadow-[0_-8px_32px_rgb(43_36_29/0.35)] transition-[transform,translate,background-color] duration-[320ms] ease-emphasized"
      :class="[sunk ? 'translate-y-[calc(100%-64px)]' : '', over ? 'bg-accent! ring-2 ring-inset ring-on-accent' : '']"
      :style="dragStyle"
    >
      <!-- The bar: grab it and drag down to close. The button closes too (and is the keyboard way besides Esc). -->
      <div class="relative flex h-16 shrink-0 cursor-grab touch-none select-none items-center gap-2 px-6 pt-1 text-on-accent active:cursor-grabbing" data-testid="ideas-bar" @pointerdown="down">
        <span class="pointer-events-none absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-outline" aria-hidden="true" />
        <IdeasHeadline :count="ideas.length" :picked="picked?.title" :accepting="accepting" @details="emit('details')" @cancel="emit('unpick')" />
        <button v-if="!picked && !accepting" type="button" :aria-label="t('common.close')" data-testid="ideas-close" class="state flex size-11 shrink-0 items-center justify-center rounded-full text-on-dark-muted focus-visible:outline-2 focus-visible:outline-on-accent" @pointerdown.stop @click="close()">
          <PhCaretDown :size="22" aria-hidden="true" />
        </button>
      </div>
      <div
        class="thin-scroll grid max-h-[min(34vh,320px)] content-start gap-x-8 gap-y-3 overflow-y-auto px-6 pb-5 pt-1 transition-opacity duration-200 roomy:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]"
        :class="sunk ? 'opacity-0' : ''" :inert="sunk || undefined"
      >
        <div class="flex flex-col gap-3 roomy:sticky roomy:top-0">
          <form class="flex items-center gap-2" novalidate @submit.prevent="submit()">
            <label class="min-w-0 flex-1">
              <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
              <input
                ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
                :placeholder="t('planner.drawer.placeholder')"
                class="h-12 w-full rounded-xl border border-bg bg-bg px-3 text-ink outline-none transition-colors placeholder:text-muted focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
                style="font-size: max(16px, 1rem)"
              >
            </label>
            <button type="submit" :aria-label="t('planner.drawer.add')" class="press flex size-12 shrink-0 items-center justify-center rounded-xl bg-outline text-ink">
              <PhPlus :size="24" aria-hidden="true" />
            </button>
          </form>
          <p v-if="changed" class="text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
          <CategoryChips :model-value="finalCategory" dark icon-only @update:model-value="pick" />
        </div>
        <div class="min-w-0">
          <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="grid content-start gap-1.5 rounded-2xl bg-accent p-1.5 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
            <li v-for="idea in ideas" :key="idea.id"><IdeaCard row :idea="idea" :dragging="draggingId === idea.id" :picked="pickedId === idea.id" @click="emit('pick', idea.id)" /></li>
          </ul>
          <p v-else class="rounded-xl border border-dashed border-outline px-4 py-4 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
        </div>
      </div>
    </div>
  </section>
  </Transition>
</template>
