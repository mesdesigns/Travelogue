<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretLeft, PhCaretRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import { useWheelMotion } from '@/composables/useWheelMotion'
import { formatWeekdayDate, fromISO, todayISO } from '@/utils/dates'
import { dayNumberOf, tripDays } from '@/utils/planner'
import { DIAL_RADIUS, DIAL_STEP_DEG, dialVisual } from '@/utils/wheelPhysics'

// Today (desktop) and Planner (every layout): the days of the trip on a half ring at the top of the screen. Turn it (scroll, drag, arrow keys or the two
// buttons) and the day under the needle becomes the day you look at. Same physics as the phone's trip wheel, sideways.
const props = defineProps<{ trip: Trip; modelValue: string; overDate?: string }>()
const emit = defineEmits<{ 'update:modelValue': [date: string] }>()
const { t, locale } = useI18n()
const uid = useId()

const days = computed(() => tripDays(props.trip))
const idxOf = (d: string) => Math.max(0, days.value.indexOf(d))
const index = ref(idxOf(props.modelValue))
const today = todayISO()
const items = new Map<string, HTMLElement>()
const setItem = (d: string) => (el: unknown) => { if (el) items.set(d, el as HTMLElement); else items.delete(d) }
let lastEmitted: string | null = null

function render(pos: number) {
  days.value.forEach((d, i) => {
    const el = items.get(d)
    if (!el) return
    const v = dialVisual(i - pos)
    el.style.transform = `translate(calc(-50% + ${v.x.toFixed(2)}px), ${v.y.toFixed(2)}px) rotate(${v.rotate.toFixed(2)}deg) scale(${v.scale.toFixed(4)})`
    el.style.opacity = String(Math.round(v.opacity * 1000) / 1000)
    el.style.visibility = v.visible ? 'visible' : 'hidden'
    el.style.pointerEvents = v.interactive ? 'auto' : 'none'
  })
}
const motion = useWheelMotion({
  count: () => days.value.length,
  initial: () => idxOf(props.modelValue),
  step: 64,
  render,
  onNearest(i) {
    index.value = i
    const d = days.value[i]
    if (d && d !== props.modelValue) { lastEmitted = d; emit('update:modelValue', d) }
  },
})
const dial = motion.el

watch(() => props.modelValue, (d) => {
  if (motion.isDragging() || d === lastEmitted) return
  motion.goTo(idxOf(d))
})
watch(() => days.value.join('|'), async () => { await nextTick(); index.value = idxOf(props.modelValue); motion.jump(index.value) })

const fmt = (o: Intl.DateTimeFormatOptions, iso: string) => new Intl.DateTimeFormat(locale.value, o).format(fromISO(iso))
const top = (d: string) => (props.trip.undated ? t('planner.dayChipTop') : fmt({ weekday: 'short' }, d))
const value = (d: string) => (props.trip.undated ? dayNumberOf(props.trip, d) : fromISO(d).getDate())
const count = (d: string) => props.trip.activities.filter((a) => a.date === d).length
const label = (d: string) => t('planner.dayChipLabel', { date: props.trip.undated ? t('planner.dayBadge.n', { n: dayNumberOf(props.trip, d) }) : formatWeekdayDate(d, locale.value), n: count(d) })
const optionId = (d: string) => `${uid}-${d}`
const live = computed(() => (days.value[index.value] ? label(days.value[index.value]) : ''))

function turn(to: number) { motion.goTo(Math.min(Math.max(0, to), days.value.length - 1)) }
function onKey(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  const cur = motion.current()
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); turn(cur - 1) }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); turn(cur + 1) }
  else if (e.key === 'Home') { e.preventDefault(); turn(0) }
  else if (e.key === 'End') { e.preventDefault(); turn(days.value.length - 1) }
}

// the faint ring the days sit on (an arc a little wider than the visible days)
const W = 640, TOP = 49 // px: stage width, and where the middle day's center sits (low enough to leave the needle clear above it)
const ring = computed(() => {
  const a = (5 * DIAL_STEP_DEG * Math.PI) / 180
  const x = DIAL_RADIUS * Math.sin(a), y = DIAL_RADIUS * (1 - Math.cos(a))
  return `M ${W / 2 - x} ${TOP + y} A ${DIAL_RADIUS} ${DIAL_RADIUS} 0 0 1 ${W / 2 + x} ${TOP + y}`
})
const btn = 'mobile:hidden press nudge-icon flex size-11 items-center justify-center rounded-full bg-card-deep/70 text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-30'
</script>

<template>
  <!-- pulled up by as much as the days sit lower in the stage: only the needle moves up, the layout around the dial stays -->
  <div class="-mt-[13px] flex min-w-0 flex-1 items-start justify-center gap-2" data-testid="day-dial-wrap">
    <button type="button" :class="[btn, 'mt-[29px]']" :aria-label="t('planner.dial.prev')" :disabled="index <= 0" data-testid="dial-prev" @click="turn(motion.current() - 1)">
      <PhCaretLeft :size="22" class="nudge nudge-back" aria-hidden="true" />
    </button>
    <div
      ref="dial" role="listbox" tabindex="0" aria-orientation="horizontal" :aria-label="t('planner.dial.label')" data-testid="day-dial"
      :aria-activedescendant="days[index] ? optionId(days[index]) : undefined"
      class="relative isolate h-[145px] w-full max-w-[640px] cursor-grab select-none overflow-hidden rounded-2xl outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink active:cursor-grabbing"
      style="touch-action: pan-y" data-no-swipe @keydown="onKey"
    >
      <svg class="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2" :width="W" height="145" :viewBox="`0 0 ${W} 145`" aria-hidden="true">
        <path :d="ring" fill="none" stroke="var(--color-line)" stroke-width="2" stroke-linecap="round" />
      </svg>
      <!-- the needle: marks the day that is chosen -->
      <span class="pointer-events-none absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[8px] border-t-[10px] border-x-transparent border-t-ink" aria-hidden="true" data-testid="dial-needle" />
      <div
        v-for="d in days" :id="optionId(d)" :key="d" :ref="setItem(d)" role="option" :aria-selected="d === modelValue" :aria-label="label(d)" :data-day="d" :data-drop-date="d"
        class="absolute left-1/2 w-12 cursor-pointer will-change-transform" :style="{ top: `${TOP - 30}px` }"
        @click="motion.goTo(days.indexOf(d))"
      >
        <span
          class="flex h-[60px] w-12 flex-col items-center rounded-xl pt-1.5 transition-colors duration-200"
          :class="[d === modelValue ? 'bg-dark text-on-dark-muted' : 'bg-chip text-ink', overDate === d ? 'shadow-lg ring-2 ring-ink/70 ring-offset-2 ring-offset-bg' : '']"
        >
          <span class="text-xs leading-tight">{{ top(d) }}</span>
          <span
            class="mt-1 flex size-7 items-center justify-center rounded-sm text-sm shadow-[inset_0_3px_3px_#00000036,inset_0_1px_2px_#0000003d]"
            :class="d === modelValue ? 'bg-accent text-on-dark-muted' : 'bg-ink/10 text-ink'"
          >{{ value(d) }}</span>
        </span>
        <span v-if="d === today && !trip.undated" class="mx-auto mt-1 block size-1.5 rounded-full bg-ink" aria-hidden="true" />
      </div>
    </div>
    <p class="sr-only" aria-live="polite">{{ live }}</p>
    <button type="button" :class="[btn, 'mt-[29px]']" :aria-label="t('planner.dial.next')" :disabled="index >= days.length - 1" data-testid="dial-next" @click="turn(motion.current() + 1)">
      <PhCaretRight :size="22" class="nudge nudge-next" aria-hidden="true" />
    </button>
  </div>
</template>
