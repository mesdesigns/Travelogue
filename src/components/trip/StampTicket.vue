<script setup lang="ts">
import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhArrowCounterClockwise } from '@phosphor-icons/vue'
import type { Activity } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { categoryLabelKey } from '@/utils/categories'
import {
  firstPhase, resolveTap, STAMP_COLLAPSE_MS, STAMP_STEPS, type StampPhase,
} from '@/utils/stamps'
import { PhMapPin } from '@phosphor-icons/vue'
import { safeLink } from '@/utils/links'
import { formatTime } from '@/utils/planner'
import CategoryIcon from './CategoryIcon.vue'
import StampMark from './StampMark.vue'

// Figma: stamp-ticket (Default | Stamp | Stamp pulse | Stamp cut | Stamp gone | Stamp done).
// Tap -> stamp thumps on, ring pulses, the stub is cut off, the ticket slides away and an inline
// "Activity stamped / Undo" bar shows for 3 s, then the row folds away. The stamp is stored on the first tap
// (store.toggleStamp), so nothing is lost if the user leaves mid-animation; Undo toggles it back.
// `readonly` renders the finished look without interaction (booklets).
const props = defineProps<{ tripId: string; activity: Activity; color: string; readonly?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ stamped: [activity: Activity]; unstamped: [activity: Activity]; settled: [id: string] }>()

const { t, te, locale } = useI18n()
const store = useTripsStore()
const settings = useSettingsStore()
const toast = useToastStore()

const phase = ref<StampPhase>('idle')
const root = ref<HTMLElement | null>(null)
const mainBtn = ref<HTMLButtonElement | null>(null)
const undoBtn = ref<HTMLButtonElement | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
let stampedAt = 0

const reduced = () => settings.state.reduceMotion || prefersReducedMotion()

const stamped = computed(() => props.activity.done)
/** The stamp is visible while animating and whenever the activity is stored as done. */
const showStamp = computed(() => phase.value !== 'idle' || stamped.value)
const href = computed(() => safeLink(props.activity.link))
const finished = computed(() => phase.value === 'cut' || phase.value === 'gone' || phase.value === 'done')

const subtitle = computed(() => {
  const cat = te(categoryLabelKey(props.activity.category)) ? t(categoryLabelKey(props.activity.category)) : props.activity.category
  return [formatTime(props.activity.time, settings.state.hour24, locale.value) || undefined, cat].filter(Boolean).join(' · ')
})

function schedule() {
  clearTimeout(timer)
  const step = STAMP_STEPS[phase.value]
  if (!step) {
    if (phase.value === 'done') timer = setTimeout(() => emit('settled', props.activity.id), STAMP_COLLAPSE_MS)
    return
  }
  timer = setTimeout(() => { phase.value = step.next }, step.delay)
}
watch(phase, async (p) => {
  schedule()
  if (p === 'gone' && document.activeElement === mainBtn.value) { await nextTick(); undoBtn.value?.focus() }
})
onBeforeUnmount(() => clearTimeout(timer))

function stamp() {
  if (!stamped.value) { if (!store.toggleStamp(props.tripId, props.activity.id)) return; haptic('success') }
  stampedAt = Date.now()
  phase.value = firstPhase(reduced())
  emit('stamped', props.activity)
}
function undo() {
  if (stamped.value) store.toggleStamp(props.tripId, props.activity.id)
  phase.value = 'idle'
  clearTimeout(timer)
  emit('unstamped', props.activity)
  void nextTick(() => mainBtn.value?.focus())
}
/** Un-stamp a ticket that was stamped earlier (stamped list): reversible through the toast. */
function unstampLater() {
  const { tripId, activity } = props
  store.toggleStamp(tripId, activity.id)
  emit('unstamped', activity)
  toast.show(t('stamps.removed'), { undo: () => store.toggleStamp(tripId, activity.id) })
}

function onTap() {
  const action = resolveTap(phase.value, stamped.value, Date.now() - stampedAt)
  if (action === 'stamp') stamp()
  else if (action === 'undo') undo()
  else if (action === 'unstamp') unstampLater()
}

// Per-phase classes for the animated parts (transitions only; global reduced-motion CSS flattens them).
const markClass = computed(() => {
  if (!showStamp.value) return 'opacity-0 [transform:translate(22px,-40px)_scale(2.3)_rotate(-28deg)]'
  return 'opacity-100 [transform:none]'
})
const ringClass = computed(() => {
  if (phase.value === 'stamp') return 'opacity-90 scale-100'
  if (phase.value === 'pulse' || finished.value) return 'opacity-0 scale-[1.65]'
  return 'opacity-0 scale-75'
})
const stubClass = computed(() =>
  finished.value ? '[transform:translate(-12px,90px)_rotate(-45deg)] opacity-0 ease-in duration-[400ms]' : 'duration-150')
const bodyClass = computed(() => {
  if (phase.value === 'gone' || phase.value === 'done') return 'translate-x-[calc(100%+16px)] opacity-0 ease-in-out duration-300'
  return 'duration-150'
})
</script>

<template>
  <div
    ref="root"
    class="grid transition-[grid-template-rows,opacity] duration-[250ms] ease-in-out"
    :class="phase === 'done' ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]'"
    :data-phase="phase"
    data-stamp-ticket
  >
    <div class="relative min-h-0 min-w-0 overflow-x-clip" :class="finished ? 'overflow-y-hidden' : ''">
      <component
        :is="readonly ? 'div' : 'button'"
        ref="mainBtn"
        :type="readonly ? undefined : 'button'"
        :aria-pressed="readonly ? undefined : showStamp"
        :disabled="readonly ? undefined : disabled"
        :aria-hidden="phase === 'gone' || phase === 'done' ? true : undefined"
        :tabindex="phase === 'gone' || phase === 'done' ? -1 : undefined"
        class="flex min-h-[60px] w-full items-stretch text-left"
        :class="[readonly ? '' : 'rounded-2xl', disabled ? 'cursor-not-allowed' : '']"
        @click="!readonly && onTap()"
      >
        <!-- stub: dashed stamp slot with category icon, stamp and pulse ring -->
        <span
          class="relative flex w-[61px] shrink-0 items-center justify-center rounded-l-2xl border-r border-dashed border-outline bg-surface transition-[transform,opacity]"
          :class="stubClass"
        >
          <span class="flex size-9 items-center justify-center rounded-full border border-dashed border-stamp text-muted">
            <CategoryIcon :category="activity.category" :size="18" />
          </span>
          <span
            class="absolute left-[7px] top-1/2 size-[45px] -translate-y-1/2 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]"
            :class="markClass"
          >
            <StampMark :color="color" />
          </span>
          <span
            class="pointer-events-none absolute left-1/2 top-1/2 size-[52px] -ml-[26px] -mt-[26px] transition-[transform,opacity] duration-[350ms] ease-out"
            :class="ringClass"
          >
            <StampMark :color="color" ring />
          </span>
        </span>
        <!-- body -->
        <span
          class="flex min-w-0 flex-1 flex-col justify-center bg-surface px-3 py-2 transition-[transform,opacity,border-radius]"
          :class="[bodyClass, finished ? 'rounded-2xl' : 'rounded-r-2xl']"
        >
          <span class="truncate text-base text-ink" :class="href ? 'pr-11' : ''">{{ activity.title }}</span>
          <span v-if="subtitle" class="truncate text-sm text-muted">{{ subtitle }}</span>
          <span v-if="showStamp && phase === 'idle'" class="sr-only">{{ t('stamps.stampedState') }}</span>
        </span>
      </component>

      <a
        v-if="href && !finished" :href="href" target="_blank" rel="noopener noreferrer" data-no-swipe data-testid="activity-link"
        :aria-label="t('planner.sheet.openLink') + ': ' + activity.title"
        class="press absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink"
      ><PhMapPin :size="22" aria-hidden="true" /></a>

      <!-- inline "Activity stamped / Undo" bar (Figma "Stamp gone") -->
      <div
        v-if="!readonly"
        class="absolute inset-x-0 top-1/2 flex h-12 -translate-y-1/2 items-center justify-between rounded-full bg-muted pl-6 pr-1 text-sm text-on-dark transition-opacity duration-300"
        :class="phase === 'gone' ? 'opacity-100' : 'pointer-events-none opacity-0'"
      >
        <span aria-hidden="true" class="text-white">{{ t('stamps.stamped') }}</span>
        <button
          ref="undoBtn"
          type="button"
          :tabindex="phase === 'gone' ? undefined : -1"
          :aria-label="t('stamps.undoStamp', { title: activity.title })"
          class="press relative flex h-11 min-w-[91px] items-center justify-center gap-2 rounded-full bg-ink px-3 text-on-dark before:absolute before:-inset-[4px] before:content-['']"
          @click="undo"
        >
          <PhArrowCounterClockwise :size="16" aria-hidden="true" />
          {{ t('common.undo') }}
        </button>
      </div>
    </div>
  </div>
</template>
