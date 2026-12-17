<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhMinus, PhPlus } from '@phosphor-icons/vue'
import { haptic } from '@/utils/haptics'
import { isValidTime, periodOf, type Period } from '@/utils/planner'

// Time for an activity, in the order people think: part of the day first (one tap sets a sensible time),
// then an exact time only if it matters, set with in-app − / + steppers (never a system time picker). Value is "HH:mm" or "" (no time).
const model = defineModel<string>({ default: '' })
const { t } = useI18n()

const START: Record<Period, string> = { morning: '09:00', afternoon: '14:00', evening: '19:00' }
const PARTS = ['morning', 'afternoon', 'evening'] as const
const current = computed<Period | 'none'>(() => (isValidTime(model.value) ? periodOf(model.value) : 'none'))

function choose(part: Period | 'none') {
  if (part === 'none') model.value = ''
  else if (current.value !== part) model.value = START[part] // tapping the part you are already in keeps your exact time
}
const pad = (n: number) => String(n).padStart(2, '0')
const parts = computed(() => {
  if (!isValidTime(model.value)) return { h: null as number | null, m: null as number | null }
  const [h, m] = model.value.split(':').map(Number)
  return { h, m }
})
const valueText = computed(() => (isValidTime(model.value) ? model.value : ''))
/** An empty time starts from noon, so the first press lands next to it. */
function stepHour(d: number) {
  const h = parts.value.h ?? 12, m = parts.value.m ?? 0
  haptic('tick')
  model.value = `${pad((h + d + 24) % 24)}:${pad(m)}`
}
/** Minutes move in fives and snap to the grid; they wrap without touching the hour. */
function stepMinute(d: number) {
  const h = parts.value.h ?? 12, m = parts.value.m ?? 0
  const next = d > 0 ? (Math.floor(m / 5) * 5 + 5) % 60 : (Math.ceil(m / 5) * 5 - 5 + 60) % 60
  haptic('tick')
  model.value = `${pad(h)}:${pad(next)}`
}
const step = 'press flex size-11 shrink-0 items-center justify-center rounded-full bg-card-deep text-ink active:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
const digit = 'flex h-11 min-w-11 items-center justify-center text-xl tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink rounded-xl'
const chip = 'press pop-selected flex min-h-12 min-w-0 items-center justify-center rounded-full px-3 text-base'
</script>

<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t('planner.time.label')">
    <div class="grid grid-cols-2 gap-2" role="group" :aria-label="t('planner.time.partOfDay')">
      <button type="button" :aria-pressed="current === 'none'" :class="[chip, current === 'none' ? 'bg-ink text-on-accent' : 'bg-card-deep text-ink']" @click="choose('none')">{{ t('planner.noTime') }}</button>
      <button
        v-for="p in PARTS" :key="p" type="button" :aria-pressed="current === p"
        :class="[chip, current === p ? 'bg-ink text-on-accent' : 'bg-card-deep text-ink']" @click="choose(p)"
      >{{ t(`planner.period.${p}`) }}</button>
    </div>
    <!-- Exact time: big − / + buttons for the hour and the minutes (in fives). In-app, so it looks and works the same everywhere. -->
    <div class="flex flex-col gap-1" role="group" :aria-label="t('planner.time.exact')">
      <span class="text-xs text-muted">{{ t('planner.time.exact') }}</span>
      <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <div class="flex items-center">
          <button type="button" :aria-label="t('planner.time.hourEarlier')" :class="step" @click="stepHour(-1)"><PhMinus :size="20" aria-hidden="true" /></button>
          <span
            role="spinbutton" tabindex="0" :aria-label="t('planner.time.hour')" aria-valuemin="0" aria-valuemax="23" :aria-valuenow="parts.h ?? undefined" :aria-valuetext="valueText"
            :class="digit" @keydown.up.prevent="stepHour(1)" @keydown.down.prevent="stepHour(-1)"
          ><span :key="parts.h ?? 'none'" class="bump">{{ parts.h === null ? '--' : pad(parts.h) }}</span></span>
          <button type="button" :aria-label="t('planner.time.hourLater')" :class="step" @click="stepHour(1)"><PhPlus :size="20" aria-hidden="true" /></button>
          <span class="px-1 text-base text-muted" aria-hidden="true">:</span>
        </div>
        <div class="flex items-center">
          <button type="button" :aria-label="t('planner.time.minutesEarlier')" :class="step" @click="stepMinute(-1)"><PhMinus :size="20" aria-hidden="true" /></button>
          <span
            role="spinbutton" tabindex="0" :aria-label="t('planner.time.minutes')" aria-valuemin="0" aria-valuemax="59" :aria-valuenow="parts.m ?? undefined" :aria-valuetext="valueText"
            :class="digit" @keydown.up.prevent="stepMinute(1)" @keydown.down.prevent="stepMinute(-1)"
          ><span :key="parts.m ?? 'none'" class="bump">{{ parts.m === null ? '--' : pad(parts.m) }}</span></span>
          <button type="button" :aria-label="t('planner.time.minutesLater')" :class="step" @click="stepMinute(1)"><PhPlus :size="20" aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  </div>
</template>
