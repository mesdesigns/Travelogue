<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHold } from '@/components/settings/useHold'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
// Figma: hold-to-confirm-button (State=Default | Holding). Deliberately hard to trigger by accident:
// the action only fires after the button is held for `duration` ms (pointer, or Space/Enter on the keyboard).
// Danger tone: soft red with a red outline; while holding it fills solid red from the left and reads "Keep holding…".
const props = withDefaults(defineProps<{
  label: string
  duration?: number
  tone?: 'default' | 'danger'
  /** Helper text under the button. Defaults to the generic "Press and hold to confirm"; pass `false` to hide it. */
  hint?: string | false
  /** Text shown while holding (danger tone). */
  holdingLabel?: string
  disabled?: boolean
  /** When set, a finished hold opens this extra confirmation dialog; `confirm` only fires after the user accepts it. */
  confirmTitle?: string
  confirmBody?: string
  confirmLabel?: string
}>(), { duration: 1200, tone: 'default' })
const emit = defineEmits<{ confirm: [] }>()
const { t } = useI18n()
const hintId = useId()
const asking = ref(false)
const { progress, holding, begin, stop } = useHold(() => props.duration, () => { if (props.confirmTitle) asking.value = true; else emit('confirm') })
function accept() { asking.value = false; emit('confirm') }
const hintText = computed(() => (props.hint === undefined ? t('common.holdToConfirm') : props.hint))
const shown = computed(() => (holding.value && props.tone === 'danger' ? (props.holdingLabel ?? t('settings.keepHolding')) : props.label))
const filled = computed(() => `inset(0 ${(1 - progress.value) * 100}% 0 0)`)

function onPointerDown(e: PointerEvent) {
  if (props.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return
  begin()
}
</script>

<template>
  <div class="w-full">
    <button
      type="button"
      :disabled="disabled"
      :aria-describedby="hintText ? hintId : undefined"
      class="relative flex h-[66px] min-h-[48px] w-full touch-none select-none items-center justify-center gap-3 overflow-hidden rounded-xl p-3 text-base disabled:opacity-50"
      :class="tone === 'danger' ? 'border border-danger bg-danger/10 text-danger' : 'bg-card text-black'"
      @pointerdown.prevent="onPointerDown" @pointerup="stop" @pointerleave="stop" @pointercancel="stop" @contextmenu.prevent
      @keydown.space.prevent="!disabled && begin()" @keyup.space="stop" @keydown.enter.prevent="!disabled && begin()" @keyup.enter="stop" @blur="stop"
    >
      <span class="flex items-center justify-center gap-3">
        <span v-if="$slots.icon" class="flex size-6 shrink-0 items-center justify-center" aria-hidden="true"><slot name="icon" /></span>
        <span>{{ shown }}</span>
      </span>
      <!-- Holding layer: the same content in white on solid red, revealed left to right as the hold progresses. -->
      <span
        v-if="holding"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 p-3"
        :class="tone === 'danger' ? 'bg-danger text-on-danger' : 'bg-card-deep text-black'"
        :style="{ clipPath: filled }"
      >
        <span v-if="$slots.icon" class="flex size-6 shrink-0 items-center justify-center"><slot name="icon" /></span>
        <span>{{ shown }}</span>
      </span>
    </button>
    <ConfirmDialog v-if="confirmTitle" :open="asking" :title="confirmTitle" :body="confirmBody ?? ''" :confirm-label="confirmLabel ?? label" @confirm="accept" @cancel="asking = false" />
    <p v-if="hintText" :id="hintId" class="px-3 pb-3 pt-1 text-xs text-muted">{{ hintText }}</p>
  </div>
</template>
