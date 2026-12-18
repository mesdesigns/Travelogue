<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useHideDock } from '@/composables/useDockHidden'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
// Generic modal bottom sheet used for the Figma "drawers" (add-trip, edit-trip, pickers).
// Esc / backdrop closes, focus is trapped and restored, body scroll locked, keyboard-aware (see useKeyboardInset).
const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()
useHideDock(computed(() => props.open))
const panel = ref<HTMLElement | null>(null)
const swipe = useSwipeDismiss(() => emit('close'))
const entered = ref(false) // slide-in animation finished (its transform must not fight the swipe transform)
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
  if (o) entered.value = false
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
    <Transition enter-active-class="transition duration-[380ms] ease-emphasized-decelerate" enter-from-class="opacity-0" leave-active-class="transition duration-[260ms] ease-emphasized-accelerate" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" @pointerdown="onBackdropDown" @click.self="onBackdropClick" @keydown="onKey">
        <div ref="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1"
          :class="{ 'sheet-in': !entered }" @animationend="entered = true"
          class="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-bg px-8 pt-6 shadow-2xl outline-none"
          :style="{ paddingBottom: 'calc(max(24px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))', ...swipe.style.value }">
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
