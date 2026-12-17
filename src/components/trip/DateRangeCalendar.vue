<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretLeft, PhCaretRight, PhCaretDown } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import { addDays, fromISO, toISO, todayISO } from '@/utils/dates'
import { inRange, monthGrid, pickDate, shiftMonth, weekdayOrder, type RangeDraft } from './calendar'

const WEEK_START = 'monday' as const // weeks start on Monday
// Figma: date-range-calendar. Keyboard: arrows move by day/week, PageUp/PageDown by month, Home/End to week ends,
// Enter/Space selects. Esc cancels (does not close the surrounding sheet).
const props = defineProps<{ start: string; end: string }>()
const emit = defineEmits<{ apply: [range: { start: string; end: string }]; cancel: [] }>()
const { t } = useI18n()

const draft = reactive<RangeDraft>({ start: props.start, end: props.end, picking: 'start' })
const startDate = fromISO(props.start || todayISO())
const view = reactive({ year: startDate.getFullYear(), month: startDate.getMonth() })
const focusIso = ref(props.start || todayISO())
const root = ref<HTMLElement | null>(null)

watch(() => [props.start, props.end], () => { Object.assign(draft, { start: props.start, end: props.end, picking: 'start' }) })

const order = computed(() => weekdayOrder(WEEK_START))
const grid = computed(() => monthGrid(view.year, view.month, WEEK_START))
const picking = ref(false)
const monthName = (m: number) => t(`trips.calendar.months[${m}]`)
const monthShort = (m: number) => monthName(m).slice(0, 3)
const longDate = (iso: string) => {
  const d = fromISO(iso)
  return `${t(`trips.calendar.weekdaysLong[${d.getDay()}]`)} ${d.getDate()} ${monthName(d.getMonth())} ${d.getFullYear()}`
}

function go(delta: number) { Object.assign(view, shiftMonth(view.year, view.month, delta)) }
function select(iso: string) { Object.assign(draft, pickDate(draft, iso)); focusIso.value = iso }
function cellState(iso: string) {
  if (iso === draft.start || iso === draft.end) return 'edge'
  return inRange(iso, draft.start, draft.end) ? 'range' : 'none'
}
const gridFocusIso = computed(() => {
  const cells = grid.value.flat().filter((c) => c.inMonth)
  return cells.some((c) => c.iso === focusIso.value) ? focusIso.value : cells[0].iso
})

async function moveFocus(iso: string) {
  focusIso.value = iso
  const d = fromISO(iso)
  view.year = d.getFullYear(); view.month = d.getMonth()
  await nextTick()
  root.value?.querySelector<HTMLElement>(`[data-iso="${iso}"]`)?.focus()
}
function onGridKey(e: KeyboardEvent) {
  const cur = gridFocusIso.value
  const map: Record<string, () => string> = {
    ArrowLeft: () => addDays(cur, -1), ArrowRight: () => addDays(cur, 1),
    ArrowUp: () => addDays(cur, -7), ArrowDown: () => addDays(cur, 7),
    Home: () => addDays(cur, -((fromISO(cur).getDay() - order.value[0] + 7) % 7)),
    End: () => addDays(cur, 6 - ((fromISO(cur).getDay() - order.value[0] + 7) % 7)),
    PageUp: () => toISO(new Date(fromISO(cur).getFullYear(), fromISO(cur).getMonth() - 1, Math.min(fromISO(cur).getDate(), 28))),
    PageDown: () => toISO(new Date(fromISO(cur).getFullYear(), fromISO(cur).getMonth() + 1, Math.min(fromISO(cur).getDate(), 28))),
  }
  if (map[e.key]) { e.preventDefault(); moveFocus(map[e.key]()) }
}
const hint = computed(() => (draft.picking === 'end' ? t('trips.calendar.selectingEnd') : t('trips.calendar.selecting')))
</script>

<template>
  <div ref="root" role="group" :aria-label="t('trips.calendar.title')" class="flex flex-col gap-4" @keydown.esc.stop.prevent="emit('cancel')">
    <div class="flex items-center justify-between gap-2">
      <button type="button" :aria-label="t('trips.calendar.prev')" class="press flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="go(-1)">
        <PhCaretLeft :size="22" aria-hidden="true" />
      </button>
      <!-- Month and year are picked inside the app (no system drop-downs): tap the title to open the month grid. -->
      <button
        type="button" data-testid="calendar-title" :aria-expanded="picking" aria-controls="calendar-month-picker"
        class="flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl px-3 text-base text-ink active:bg-card-deep" :aria-label="t('trips.calendar.chooseMonth', { month: monthName(view.month), year: view.year })"
        @click="picking = !picking"
      >
        <span class="truncate">{{ monthName(view.month) }} {{ view.year }}</span>
        <PhCaretDown :size="16" aria-hidden="true" class="shrink-0 transition-transform" :class="picking ? 'rotate-180' : ''" />
      </button>
      <button type="button" :aria-label="t('trips.calendar.next')" class="press flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="go(1)">
        <PhCaretRight :size="22" aria-hidden="true" />
      </button>
    </div>

    <div v-if="picking" id="calendar-month-picker" role="group" :aria-label="t('trips.calendar.monthPicker')" class="flex flex-col gap-2 rounded-xl bg-card-deep/50 p-2" @keydown.esc.stop.prevent="picking = false">
      <div class="flex items-center justify-between">
        <button type="button" :aria-label="t('trips.calendar.prevYear')" class="press flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="view.year--"><PhCaretLeft :size="20" aria-hidden="true" /></button>
        <span class="text-base text-ink" aria-live="polite">{{ view.year }}</span>
        <button type="button" :aria-label="t('trips.calendar.nextYear')" class="press flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="view.year++"><PhCaretRight :size="20" aria-hidden="true" /></button>
      </div>
      <div class="grid grid-cols-3 gap-1">
        <button
          v-for="m in 12" :key="m" type="button" :aria-pressed="view.month === m - 1"
          class="press min-h-12 rounded-xl text-base" :class="view.month === m - 1 ? 'bg-muted text-bg' : 'text-ink active:bg-card-deep'"
          @click="view.month = m - 1; picking = false"
        >{{ monthShort(m - 1) }}</button>
      </div>
    </div>

    <p class="text-center text-xs text-muted" aria-live="polite">{{ hint }}</p>

    <div role="grid" :aria-label="t('trips.calendar.grid', { month: monthName(view.month), year: view.year })" @keydown="onGridKey">
      <div role="row" class="grid grid-cols-7 gap-px">
        <span v-for="w in order" :key="w" role="columnheader" :aria-label="t(`trips.calendar.weekdaysLong[${w}]`)" class="py-1 text-center text-xs text-muted">{{ t(`trips.calendar.weekdays[${w}]`) }}</span>
      </div>
      <div v-for="(row, r) in grid" :key="r" role="row" class="mt-px grid grid-cols-7 gap-px">
        <template v-for="c in row" :key="c.iso">
          <span v-if="!c.inMonth" role="gridcell" aria-hidden="true" class="flex h-12 items-center justify-center text-base text-muted/40" :class="r === 0 && c.day > 7 ? 'invisible' : ''">{{ c.day }}</span>
          <div v-else role="gridcell" :aria-selected="cellState(c.iso) !== 'none'" class="flex h-12 items-center justify-center">
            <button
              type="button"
              :data-iso="c.iso"
              :tabindex="c.iso === gridFocusIso ? 0 : -1"
              :aria-label="longDate(c.iso) + (c.iso === draft.start ? ', ' + t('trips.calendar.rangeStart') : c.iso === draft.end ? ', ' + t('trips.calendar.rangeEnd') : '')"
              class="press flex size-11 items-center justify-center rounded-full text-base"
              :class="cellState(c.iso) === 'edge' ? 'bg-muted' : cellState(c.iso) === 'range' ? 'bg-card-deep' : ''"
              @click="select(c.iso)"
            ><span :class="cellState(c.iso) === 'edge' ? 'text-bg' : 'text-ink'">{{ c.day }}</span></button>
          </div>
        </template>
      </div>
    </div>

    <div class="flex flex-col gap-1">
      <ActionButton type="button" @click="emit('apply', { start: draft.start, end: draft.end })">{{ t('trips.calendar.apply') }}</ActionButton>
      <button type="button" class="min-h-12 rounded-xl text-base underline-offset-2 hover:underline" @click="emit('cancel')"><span class="text-muted">{{ t('trips.calendar.cancel') }}</span></button>
    </div>
  </div>
</template>
