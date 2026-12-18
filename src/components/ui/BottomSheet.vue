<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useHideDock } from '@/composables/useDockHidden'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
// Generic modal bottom sheet used for the Figma "drawers" (add-trip, edit-trip, pickers).
// Esc / backdrop closes, focus is trapped and restored, body scroll locked, keyboard-aware (see useKeyboardInset).
// `pull` (0..1) lets the dock's swipe-up gesture drag the sheet into view before it is actually open.
const props = defineProps<{ open: boolean; title: string; pull?: number }>()
const emit = defineEmits<{ close: [] }>()
useHideDock(computed(() => props.open))
const panel = ref<HTMLElement | null>(null)
const swipe = useSwipeDismiss(() => emit('close'))
const entered = ref(false) // slide-in animation finished (its transform must not fight the swipe transform)
const pulling = computed(() => !props.open && (props.pull ?? 0) > 0)
const shown = computed(() => props.open || pulling.value)
const fromPull = ref(false) // this appearance was started by the dock gesture: no entrance animation, it is already under the finger
watch(shown, (s) => { if (s) { fromPull.value = pulling.value; entered.value = fromPull.value } else fromPull.value = false }, { flush: 'sync' })
const panelStyle = computed(() => pulling.value
  ? { transform: `translateY(${(1 - (props.pull ?? 0)) * 100}%)`, transition: 'none' }
  : swipe.style.value)
let opener: HTMLElement | null = null
// A tap on the dimmed area closes the sheet; a press that started inside the sheet and ended there (text selection, a slipped thumb) does not.
let pressStartedInside = false
const onBackdropDown = (e: PointerEvent) => { pressStartedInside = e.target !== e.currentTarget }
function onBackdropClick() { const inside = pressStartedInside; pressStartedInside = false; if (!inside) emit('close') }

const focusable = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.stopPropagation(); emit('close'); return }
  if (e.key !== 'Tab' || !panel.value) return
  const els = [...panel.value.querySelectorAll<HTMLElement>(focusable)].filter((el) => el.offsetParent !== null)
  if (!els.length) return
  const first = els[0], last = els[els.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}

watch(() => props.open, async (o) => {
  if (o) {
    opener = document.activeElement as HTMLElement
    document.body.style.overflow = 'hidden'
    await nextTick()
    panel.value?.focus()
  } else {
    document.body.style.overflow = ''
    opener?.focus?.()
  }
})
onBeforeUnmount(() => { document.body.style.overflow = '' })
</script>

<template>
  <Teleport to="body">
    <Transition :enter-active-class="fromPull ? '' : 'transition duration-[380ms] ease-emphasized-decelerate'" :enter-from-class="fromPull ? '' : 'opacity-0'" leave-active-class="sheet-leave-active transition duration-300 ease-emphasized-accelerate" leave-to-class="sheet-leave-to opacity-0">
      <div v-if="shown" class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 transition-opacity duration-300" :class="pulling ? 'pointer-events-none' : ''" :style="pulling ? { opacity: pull, transition: 'none' } : undefined" :aria-hidden="pulling || undefined" @pointerdown="onBackdropDown" @click.self="onBackdropClick" @keydown="onKey">
        <div ref="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1"
          :class="{ 'sheet-in': !entered && open }" @animationend="entered = true"
          class="sheet-panel max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-bg px-8 pt-6 shadow-2xl outline-none"
          :style="{ paddingBottom: 'calc(max(24px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))', ...panelStyle }">
          <!-- Grab zone: drag down to close (Esc / backdrop / buttons still work) -->
          <div class="-mx-8 -mt-6 mb-1 flex h-9 touch-none items-center justify-center" aria-hidden="true" v-bind="swipe.handlers">
            <span class="h-1 w-10 rounded-full bg-line" />
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
