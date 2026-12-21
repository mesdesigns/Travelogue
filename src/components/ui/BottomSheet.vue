<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhX } from '@phosphor-icons/vue'
import { useHideDock } from '@/composables/useDockHidden'
import { useLayout } from '@/composables/useLayout'
import { useSwipeDismiss } from '@/composables/useSwipeDismiss'
// Generic modal bottom sheet used for the Figma "drawers" (add-trip, edit-trip, pickers).
// Esc / backdrop closes, focus is trapped and restored, body scroll locked, keyboard-aware (see useKeyboardInset).
// Desktop layout: no drawer. The same content is a centered modal dialog with a close button (no grab handle, no swipe, no slide).
// Phone and tablet keep the bottom sheet.
// `pull` (0..1) lets the dock's swipe-up gesture drag the sheet into view before it is actually open.
const props = defineProps<{ open: boolean; title: string; pull?: number }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { isDesktop } = useLayout()
useHideDock(computed(() => props.open))
const panel = ref<HTMLElement | null>(null)
const swipe = useSwipeDismiss(() => emit('close'))
const entered = ref(false) // slide-in animation finished (its transform must not fight the swipe transform)
const pulling = computed(() => !isDesktop.value && !props.open && (props.pull ?? 0) > 0)
const shown = computed(() => props.open || pulling.value)
const fromPull = ref(false) // this appearance was started by the dock gesture: no entrance animation, it is already under the finger
watch(shown, (s) => { if (s) { fromPull.value = pulling.value; entered.value = fromPull.value } else fromPull.value = false }, { flush: 'sync' })
const panelStyle = computed(() => isDesktop.value ? {} : pulling.value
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
    <Transition :enter-active-class="fromPull ? '' : 'transition duration-[380ms] ease-emphasized-decelerate'" :enter-from-class="fromPull ? '' : 'opacity-0'" :leave-active-class="isDesktop ? 'transition duration-200 ease-emphasized-accelerate' : 'sheet-leave-active transition duration-300 ease-emphasized-accelerate'" :leave-to-class="isDesktop ? 'opacity-0' : 'sheet-leave-to opacity-0'">
      <div v-if="shown" class="fixed inset-0 z-50 flex justify-center bg-ink/40 transition-opacity duration-300" :class="[pulling ? 'pointer-events-none' : '', isDesktop ? 'items-center p-8' : 'items-end']" :style="pulling ? { opacity: pull, transition: 'none' } : undefined" :aria-hidden="pulling || undefined" @pointerdown="onBackdropDown" @click.self="onBackdropClick" @keydown="onKey">
        <div ref="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1"
          :class="isDesktop ? ['relative max-h-[calc(100dvh-64px)] w-full max-w-[520px] rounded-3xl px-8 py-8 dialog-in'] : [{ 'sheet-in': !entered && open }, 'max-h-[92dvh] max-w-[480px] rounded-t-3xl pt-6']" @animationend="entered = true"
          class="sheet-panel w-full overflow-y-auto bg-bg px-8 shadow-2xl outline-none"
          :style="isDesktop ? panelStyle : { paddingBottom: 'calc(max(24px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))', ...panelStyle }">
          <!-- Phone / tablet grab zone: drag down to close (Esc / backdrop / buttons still work) -->
          <div v-if="!isDesktop" class="-mx-8 -mt-6 mb-1 flex h-9 touch-none items-center justify-center" aria-hidden="true" v-bind="swipe.handlers">
            <span class="h-1 w-10 rounded-full bg-line" />
          </div>
          <!-- Desktop: an explicit close button instead (it is the first stop of the focus loop after the dialog itself) -->
          <button v-else type="button" :aria-label="t('common.close')" class="state nudge-icon absolute right-4 top-4 z-10 flex size-11 items-center justify-center rounded-full text-ink" @click="emit('close')">
            <PhX :size="22" class="nudge nudge-turn" aria-hidden="true" />
          </button>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
