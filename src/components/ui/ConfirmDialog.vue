<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
// Second, explicit step after a hold-to-confirm on something destructive. Cancel has focus first, so Enter/Space cannot
// delete by accident. Sits above sheets (z-[90]) and below toasts (z-[100]).
const props = defineProps<{ open: boolean; title: string; body: string; confirmLabel: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
const cancelBtn = ref<HTMLButtonElement | null>(null)
let opener: HTMLElement | null = null
let pressStartedInside = false // see BottomSheet: only a press that starts on the dimmed area counts as a tap outside
const onBackdropDown = (e: PointerEvent) => { pressStartedInside = e.target !== e.currentTarget }
function onBackdropClick() { const inside = pressStartedInside; pressStartedInside = false; if (!inside) emit('cancel') }
watch(() => props.open, async (o) => {
  if (o) { opener = document.activeElement as HTMLElement; await nextTick(); cancelBtn.value?.focus() }
  else opener?.focus?.()
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.stopPropagation(); emit('cancel'); return }
  if (e.key !== 'Tab' || !panel.value) return
  const els = [...panel.value.querySelectorAll<HTMLElement>('button')]
  const first = els[0], last = els[els.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}
</script>

<template>
  <Teleport to="body">
    <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="opacity-0" leave-active-class="transition duration-[180ms] ease-emphasized-accelerate" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-[90] flex items-center justify-center bg-ink/50 p-6" @pointerdown="onBackdropDown" @click.self="onBackdropClick" @keydown="onKey">
        <div ref="panel" role="alertdialog" aria-modal="true" :aria-label="title" aria-describedby="confirm-dialog-body" class="flex w-full max-w-[360px] flex-col gap-4 rounded-3xl bg-bg p-6 shadow-2xl">
          <h2 class="font-display text-2xl text-ink">{{ title }}</h2>
          <p id="confirm-dialog-body" class="text-base text-muted">{{ body }}</p>
          <div class="mt-2 flex flex-col gap-3">
            <button ref="cancelBtn" type="button" class="press min-h-12 rounded-xl bg-card px-4 py-3 text-base text-ink" @click="emit('cancel')">{{ t('common.cancel') }}</button>
            <button type="button" class="press min-h-12 rounded-xl bg-danger px-4 py-3 text-base text-on-danger" data-testid="confirm-dialog-ok" @click="emit('confirm')">{{ confirmLabel }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
