<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretUp, PhLightbulb, PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import CategoryChips from './CategoryChips.vue'
import { useIdeaForm } from '@/composables/useIdeaForm'

// Wide screens (tablet, desktop): a big drawer docked to the bottom edge. Collapsed it is a bar (title, count, hint); expanded it grows into a
// large non-modal sheet, so the days stay visible above it. It is also the drop spot for turning an activity back into an idea (data-drop-ideas).
// While an idea is dragged out of it, it sinks to its bar so every day can be reached.
// `accepting` = an activity is being dragged somewhere (the panel shows it can take it); `over` = it is right above the panel.
defineProps<{ ideas: Idea[]; draggingId?: string; over?: boolean; accepting?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const toggle = ref<HTMLButtonElement | null>(null)
const emit = defineEmits<{ add: [title: string, category: Category, time?: string]; 'open-idea': [id: string]; size: [px: number] }>()
const root = ref<HTMLElement | null>(null)
// The page keeps room for the drawer exactly (its real height, open or folded), so it never covers the last rows, buttons or the right rail.
let ro: ResizeObserver | null = null
onMounted(() => {
  if (!root.value) return
  emit('size', root.value.offsetHeight)
  ro = new ResizeObserver(() => emit('size', root.value?.offsetHeight ?? 0))
  ro.observe(root.value)
})
onBeforeUnmount(() => { ro?.disconnect(); emit('size', 0) })

// Drag the bar: down folds the drawer to its bar, up (from the bar) opens it. It follows the pointer; a quick flick counts too.
const dy = ref(0)
const dragging = ref(false)
let startY = 0, id = -1, moved = false, lastY = 0, lastT = 0, vel = 0
function down(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  id = e.pointerId; startY = lastY = e.clientY; lastT = e.timeStamp; vel = 0; moved = false; dragging.value = true
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
}
function unlisten() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel) }
function move(e: PointerEvent) {
  if (e.pointerId !== id) return
  const raw = e.clientY - startY
  if (Math.abs(raw) > 4) moved = true
  if (e.timeStamp > lastT) vel = (e.clientY - lastY) / Math.max(8, e.timeStamp - lastT)
  lastY = e.clientY; lastT = e.timeStamp
  // open: follows downward, resists upward. folded: follows upward a little, resists downward.
  dy.value = open.value ? (raw > 0 ? raw : -Math.sqrt(-raw) * 2) : (raw < 0 ? -Math.sqrt(-raw) * 3 : 0)
}
function up(e: PointerEvent) {
  if (e.pointerId !== id) return
  unlisten(); dragging.value = false
  const raw = e.clientY - startY, flick = e.timeStamp - lastT < 80 ? vel : 0
  if (moved) {
    if (open.value && (raw > 70 || (flick > 0.45 && raw > 16))) open.value = false
    else if (!open.value && (raw < -40 || (flick < -0.45 && raw < -12))) open.value = true
  }
  dy.value = 0
}
function cancel() { unlisten(); dragging.value = false; dy.value = 0 }
function onToggle() { if (moved) { moved = false; return } open.value = !open.value }
const dragStyle = computed(() => (dragging.value || dy.value ? { transform: `translateY(${dy.value}px)`, transition: dragging.value ? 'none' : undefined } : undefined))
const { t } = useI18n()
const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time))
async function focus() { open.value = true; await nextTick(); input.value?.focus() }
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !open.value) return
  e.stopPropagation(); open.value = false; toggle.value?.focus()
}
defineExpose({ focus })
</script>

<template>
  <section
    ref="root" data-drop-ideas data-testid="ideas-panel" :aria-label="t('planner.panel.title')"
    class="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[1040px] px-10 desktop:max-w-[1280px]"
    @keydown="onKey"
  >
    <div
      class="relative isolate flex flex-col rounded-t-3xl bg-ink shadow-[0_-12px_40px_rgb(0_0_0/0.18)] transition-[transform,box-shadow] duration-[320ms] ease-emphasized"
      :class="[over ? 'shadow-[0_-16px_56px_rgb(0_0_0/0.3)]' : '', draggingId ? 'translate-y-[calc(100%-72px)]' : '']"
      :style="dragStyle"
    >
      <button
        ref="toggle" type="button" :aria-expanded="open" aria-controls="ideas-drawer-body" data-testid="ideas-toggle"
        class="state relative flex h-[72px] w-full shrink-0 cursor-grab touch-none select-none items-center gap-4 rounded-t-3xl px-6 pt-2 text-left outline-offset-[-4px] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-on-accent"
        @click="onToggle" @pointerdown="down" @keydown.down.prevent="open = false" @keydown.up.prevent="open = true"
      >
        <span class="pointer-events-none absolute left-1/2 top-2 h-1 w-12 -translate-x-1/2 rounded-full bg-on-accent/30" aria-hidden="true" />
        <h2 class="font-display text-[1.875rem] leading-none text-on-accent">{{ t('planner.panel.title') }}</h2>
        <span v-if="ideas.length" class="rounded-full bg-on-accent/15 px-2.5 py-0.5 text-sm tabular-nums text-on-accent" data-testid="ideas-count">{{ ideas.length }}</span>
        <span class="min-w-0 flex-1 truncate text-sm text-on-dark-muted">{{ open ? t('planner.panel.hint') : t('planner.panel.hintClosed') }}</span>
        <PhCaretUp :size="24" aria-hidden="true" class="shrink-0 text-on-accent transition-transform duration-[320ms] ease-emphasized" :class="open ? 'rotate-180' : ''" />
      </button>
      <div id="ideas-drawer-body" class="grid transition-[grid-template-rows,visibility] duration-[320ms] ease-emphasized" :class="open ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'" :inert="!open">
        <div class="min-h-0 overflow-hidden">
          <div class="thin-scroll grid max-h-[min(58vh,560px)] min-h-[min(300px,40vh)] content-start gap-x-10 gap-y-4 overflow-y-auto px-6 pb-8 pt-1 roomy:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
            <div class="flex flex-col gap-4 roomy:sticky roomy:top-0">
              <form class="flex items-end gap-2" novalidate @submit.prevent="submit()">
                <label class="min-w-0 flex-1">
                  <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
                  <input
                    ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
                    :placeholder="t('planner.drawer.placeholder')"
                    class="h-12 w-full rounded-xl border border-bg bg-bg px-3 text-ink outline-none transition-colors placeholder:text-outline focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
                    style="font-size: max(16px, 1rem)"
                  >
                </label>
                <button type="submit" :aria-label="t('planner.drawer.add')" class="press flex size-12 shrink-0 items-center justify-center rounded-xl bg-outline text-ink">
                  <PhPlus :size="24" aria-hidden="true" />
                </button>
              </form>
              <p v-if="changed" class="-my-2 text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
              <CategoryChips :model-value="finalCategory" dark icon-only @update:model-value="pick" />
            </div>
            <div class="min-w-0">
              <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="grid content-start gap-2 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
                <li v-for="idea in ideas" :key="idea.id"><IdeaCard row :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
              </ul>
              <p v-else class="rounded-xl border border-dashed border-outline px-4 py-5 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- While an activity is being dragged the drawer shows a dotted outline; right above it, it says what a drop does. -->
      <span class="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-200" :class="accepting ? 'opacity-60' : 'opacity-0'" aria-hidden="true">
        <span class="dashed-frame block size-full rounded-t-3xl [--frame-color:var(--color-on-accent)] [--frame-inset:8px] [--frame-radius:20px]" />
      </span>
      <span
        class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-3 rounded-t-3xl bg-ink/92 text-lg text-on-accent transition-opacity duration-200 ease-emphasized"
        :class="over ? 'opacity-100' : 'opacity-0'" aria-hidden="true" data-testid="ideas-drop-hint"
      ><PhLightbulb :size="28" />{{ t('planner.drag.toIdeas') }}</span>
    </div>
  </section>
</template>
