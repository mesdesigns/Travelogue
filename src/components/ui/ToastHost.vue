<script setup lang="ts">
import { ref } from 'vue'
import { PhX } from '@phosphor-icons/vue'
import { useToastStore } from '@/stores/toast'
import { useI18n } from 'vue-i18n'
import { haptic } from '@/utils/haptics'

const toast = useToastStore()
const { t } = useI18n()

// Swipe sideways (or flick) to dismiss. Pointer events, so it works with touch, pen and mouse.
const dx = ref(0)
const dragging = ref(false)
let startX = 0, startT = 0, id = -1

function down(e: PointerEvent) {
  if ((e.target as HTMLElement).closest('button')) return // let the buttons keep their own taps
  id = e.pointerId; startX = e.clientX; startT = performance.now(); dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(id)
  toast.pause()
}
function move(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== id) return
  dx.value = e.clientX - startX
}
function up(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== id) return
  dragging.value = false
  const v = Math.abs(dx.value) / Math.max(1, performance.now() - startT) // px/ms
  if (Math.abs(dx.value) > 72 || (v > 0.5 && Math.abs(dx.value) > 24)) {
    dx.value = Math.sign(dx.value) * 400 // fly out, then remove
    haptic('tick')
    setTimeout(() => { toast.dismiss(); dx.value = 0 }, 160)
  } else { dx.value = 0; toast.resume() }
}
function cancel() { dragging.value = false; dx.value = 0; toast.resume() }
</script>

<template>
  <!-- Teleported to body, above dialogs (z-[100]) so messages are never hidden behind a sheet. -->
  <Teleport to="body">
    <div data-no-print class="pointer-events-none fixed inset-x-0 z-[100] flex justify-center px-4" style="bottom: calc(max(16px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))">
      <Transition
        enter-active-class="transition duration-[520ms] ease-spring" enter-from-class="translate-y-6 scale-95 opacity-0"
        leave-active-class="transition duration-[240ms] ease-emphasized-accelerate" leave-to-class="translate-y-2 opacity-0"
      >
        <div
          v-if="toast.current" :key="toast.current.id" role="status" aria-live="polite"
          class="pointer-events-auto flex w-full max-w-[338px] touch-pan-y items-center gap-1 rounded-xl bg-ink py-1 pl-4 pr-1 text-sm text-bg shadow-lg"
          :class="dragging ? '' : 'transition-[transform,opacity] duration-[300ms] ease-emphasized'"
          :style="{ transform: `translateX(${dx}px)`, opacity: String(1 - Math.min(0.7, Math.abs(dx) / 300)) }"
          @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel"
          @pointerenter="toast.pause()" @pointerleave="!dragging && toast.resume()" @focusin="toast.pause()" @focusout="toast.resume()"
        >
          <span class="min-w-0 flex-1 py-2">{{ toast.current.message }}</span>
          <button v-if="toast.current.undo" type="button" class="press min-h-12 shrink-0 rounded-lg px-3 font-extrabold underline" @click="toast.runUndo()">{{ t('common.undo') }}</button>
          <button type="button" :aria-label="t('common.dismiss')" class="press flex size-12 shrink-0 items-center justify-center rounded-full" @click="toast.dismiss()">
            <PhX :size="20" aria-hidden="true" />
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
