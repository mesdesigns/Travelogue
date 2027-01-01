<script setup lang="ts">
import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Activity } from '@/types'
import { useTripsStore } from '@/stores/trips'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { categoryLabelKey } from '@/utils/categories'
import {
  firstPhase, resolveTap, STAMP_STEPS, type StampPhase,
} from '@/utils/stamps'
import { PhMapPin } from '@phosphor-icons/vue'
import { safeLink } from '@/utils/links'
import { formatTime } from '@/utils/planner'
import { formatPrice } from '@/utils/money'
import { fromISO } from '@/utils/dates'
import CategoryIcon from './CategoryIcon.vue'
import StampMark from './StampMark.vue'

// Figma: stamp-ticket (Default | Stamp | Stamp pulse). Tap -> the stamp thumps on and a ring pulses; the ticket stays on its
// day with the stamp. Tap a stamped ticket to take it off (the toast offers Undo). The stamp is stored on the first tap
// (store.toggleStamp), so nothing is lost if the user leaves mid-animation.
// `readonly` renders the finished look without interaction (booklets).
const props = defineProps<{ tripId: string; activity: Activity; color: string; readonly?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ stamped: [activity: Activity]; unstamped: [activity: Activity] }>()

const { t, te, locale } = useI18n()
const store = useTripsStore()
const settings = useSettingsStore()
const toast = useToastStore()

const phase = ref<StampPhase>('idle')
let timer: ReturnType<typeof setTimeout> | undefined
let stampedAt = 0

const reduced = () => settings.state.reduceMotion || prefersReducedMotion()

const trip = computed(() => store.byId(props.tripId))
/** What is printed on the stamp: where (short code for long names) and, for dated trips, which day. */
const place = computed(() => { const d = trip.value?.destination ?? ''; return d.length > 11 ? trip.value!.code : d })
const day = computed(() => (trip.value && !trip.value.undated ? fromISO(props.activity.date) : undefined))
const month = computed(() => day.value?.toLocaleDateString(locale.value, { month: 'short' }).replace('.', ''))
/** No two hand stamps land at quite the same angle; fixed per activity so it does not move between visits. */
const tilt = computed(() => ([...props.activity.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 19) - 9)
// ink drops thrown out on impact: where each one flies to
const SPLATS = [[-30, -20, 5], [-6, -38, 3], [27, -28, 4], [40, -2, 3], [31, 27, 5], [2, 39, 3], [-27, 28, 4], [-39, 3, 3]]

const stamped = computed(() => props.activity.done)
/** The stamp is visible while animating and whenever the activity is stored as done. */
const showStamp = computed(() => phase.value !== 'idle' || stamped.value)
const href = computed(() => safeLink(props.activity.link))

const subtitle = computed(() => {
  const cat = te(categoryLabelKey(props.activity.category)) ? t(categoryLabelKey(props.activity.category)) : props.activity.category
  return [formatTime(props.activity.time, true, locale.value) || undefined, cat, formatPrice(props.activity, locale.value)].filter(Boolean).join(' · ')
})

watch(phase, (p) => {
  clearTimeout(timer)
  const step = STAMP_STEPS[p]
  if (step) timer = setTimeout(() => { phase.value = step.next }, step.delay)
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
  emit('unstamped', props.activity)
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

</script>

<template>
  <div class="relative min-w-0 overflow-x-clip" :data-phase="phase" data-stamp-ticket>
      <component
        :is="readonly ? 'div' : 'button'"
        :type="readonly ? undefined : 'button'"
        :aria-pressed="readonly ? undefined : showStamp"
        :disabled="readonly ? undefined : disabled"
        class="flex min-h-[84px] w-full items-stretch text-left"
        :class="[readonly ? '' : 'rounded-2xl', disabled ? 'cursor-not-allowed' : '']"
        @click="!readonly && onTap()"
      >
        <!-- stub: dashed stamp slot with category icon; the stamp lands on it -->
        <span class="stamp-body relative z-10 flex w-[84px] shrink-0 items-center justify-center rounded-l-2xl border-r border-dashed border-outline bg-surface">
          <span class="flex size-12 items-center justify-center rounded-full border border-dashed border-stamp text-muted transition-opacity duration-200" :class="showStamp ? 'opacity-0' : ''">
            <CategoryIcon :category="activity.category" :size="22" />
          </span>
          <span class="pointer-events-none absolute left-1/2 top-1/2 -ml-[37px] -mt-[37px] size-[74px]" :style="{ rotate: `${tilt}deg` }">
            <span class="stamp-mark block size-full transition-opacity duration-200" :class="showStamp ? '' : 'invisible opacity-0'" data-testid="stamp-mark">
              <StampMark :color="color" :place="place" :label="t('stamps.mark')" :day="day?.getDate()" :month="month" />
            </span>
          </span>
          <span
            class="pointer-events-none absolute left-1/2 top-1/2 size-[76px] -ml-[38px] -mt-[38px] transition-[transform,opacity] duration-[350ms] ease-out"
            :class="phase === 'pulse' ? 'scale-[1.5] opacity-0' : phase === 'stamp' ? 'scale-100 opacity-0' : 'scale-75 opacity-0'"
          >
            <StampMark :color="color" ring />
          </span>
          <span
            v-for="([x, y, d], i) in SPLATS" :key="i" aria-hidden="true"
            class="stamp-splat pointer-events-none absolute left-1/2 top-1/2 rounded-full"
            :style="{ width: `${d}px`, height: `${d}px`, background: color, '--dx': `${x}px`, '--dy': `${y}px` }"
          />
        </span>
        <!-- body -->
        <span class="stamp-body flex min-w-0 flex-1 flex-col justify-center rounded-r-2xl bg-surface px-3 py-2">
          <span class="truncate text-base text-ink" :class="href ? 'pr-11' : ''">{{ activity.title }}</span>
          <span v-if="subtitle" class="truncate text-sm text-muted">{{ subtitle }}</span>
          <span v-if="showStamp && phase === 'idle'" class="sr-only">{{ t('stamps.stampedState') }}</span>
        </span>
      </component>

      <a
        v-if="href" :href="href" target="_blank" rel="noopener noreferrer" data-no-swipe data-testid="activity-link"
        :aria-label="t('planner.sheet.openLink') + ': ' + activity.title"
        class="press absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink"
      ><PhMapPin :size="22" aria-hidden="true" /></a>
  </div>
</template>
