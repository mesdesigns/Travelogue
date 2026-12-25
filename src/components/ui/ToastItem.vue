<script setup lang="ts">
import { ref } from 'vue'
import { PhX } from '@phosphor-icons/vue'
import { useToastStore, type Toast } from '@/stores/toast'
import { useI18n } from 'vue-i18n'
import { haptic } from '@/utils/haptics'

// One component per message, so swipe and hover state can never carry over to the next one.
const props = defineProps<{ toast: Toast }>()
const store = useToastStore()
const { t } = useI18n()

// The timer runs only while nothing holds the toast: not dragged, not under the pointer, not focused.
let hovered = false, focused = false
function hold() {
  if (dragging.value || hovered || focused) store.pause(props.toast.id)
  else store.resume(props.toast.id)
}
function hover(on: boolean) { hovered = on; hold() }
function focusIn() { focused = true; hold() }
function focusOut(e: FocusEvent) { focused = (e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null); hold() }

// Swipe sideways (or flick) to dismiss. Pointer events, so it works with touch, pen and mouse.
const dx = ref(0)
const dragging = ref(false)
let startX = 0, startT = 0, id = -1

function down(e: PointerEvent) {
  if (dragging.value || e.button !== 0) return
  if ((e.target as HTMLElement).closest('button')) return // let the buttons keep their own taps
  id = e.pointerId; startX = e.clientX; startT = performance.now(); dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(id)
  hold()
}
function move(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== id) return
  dx.value = e.clientX - startX
}
function up(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== id) return
  const v = Math.abs(dx.value) / Math.max(1, performance.now() - startT) // px/ms
  if (Math.abs(dx.value) > 72 || (v > 0.5 && Math.abs(dx.value) > 24)) {
    dragging.value = false
    dx.value = Math.sign(dx.value) * 400 // fly out, then remove
    haptic('tick')
    setTimeout(() => store.dismiss(props.toast.id), 160)
  } else cancel()
}
function cancel() { dragging.value = false; dx.value = 0; hold() }
</script>

<template>
  <!-- The outer element is animated in and out by ToastHost; the inner one follows the finger. Kept apart so neither overrides the other. -->
  <div data-toast role="status" aria-live="polite" class="w-full max-w-[338px]">
    <div
      class="pointer-events-auto flex touch-pan-y items-center gap-1 rounded-xl bg-ink py-1 pl-4 pr-1 text-sm text-bg shadow-lg"
      :class="dragging ? '' : 'transition-[transform,opacity] duration-[300ms] ease-emphasized'"
      :style="{ transform: `translateX(${dx}px)`, opacity: String(1 - Math.min(0.7, Math.abs(dx) / 300)) }"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel"
      @pointerenter="hover(true)" @pointerleave="hover(false)" @focusin="focusIn" @focusout="focusOut"
    >
      <span class="min-w-0 flex-1 py-2">{{ toast.message }}</span>
      <button v-if="toast.undo" type="button" class="press min-h-12 shrink-0 rounded-lg px-3 font-extrabold underline" @click="store.runUndo(props.toast.id)">{{ t('common.undo') }}</button>
      <button type="button" :aria-label="t('common.dismiss')" class="press flex size-12 shrink-0 items-center justify-center rounded-full" @click="store.dismiss(props.toast.id)">
        <PhX :size="20" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
