<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretLeft, PhCaretRight, PhCaretDown } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import { useSettingsStore } from '@/stores/settings'
import { addDays, fromISO, toISO, todayISO } from '@/utils/dates'
import { inRange, monthGrid, pickDate, shiftMonth, weekdayOrder, type RangeDraft } from './calendar'

// Figma: date-range-calendar. Keyboard: arrows move by day/week, PageUp/PageDown by month, Home/End to week ends,
// Enter/Space selects. Esc cancels (does not close the surrounding sheet).
const props = defineProps<{ start: string; end: string }>()
const emit = defineEmits<{ apply: [range: { start: string; end: string }]; cancel: [] }>()
const { t } = useI18n()
const settings = useSettingsStore()

const draft = reactive<RangeDraft>({ start: props.start, end: props.end, picking: 'start' })
const startDate = fromISO(props.start || todayISO())
const view = reactive({ year: startDate.getFullYear(), month: startDate.getMonth() })
const focusIso = ref(props.start || todayISO())
const root = ref<HTMLElement | null>(null)

watch(() => [props.start, props.end], () => { Object.assign(draft, { start: props.start, end: props.end, picking: 'start' }) })

const order = computed(() => weekdayOrder(settings.state.weekStart))
const grid = computed(() => monthGrid(view.year, view.month, settings.state.weekStart))
const years = computed(() => {
  const y = new Date().getFullYear()
  const from = Math.min(y - 1, view.year), to = Math.max(y + 10, view.year)
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
})
const monthName = (m: number) => t(`trips.calendar.months[${m}]`)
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
      <button type="button" :aria-label="t('trips.calendar.prev')" class="flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="go(-1)">
        <PhCaretLeft :size="22" aria-hidden="true" />
      </button>
      <div class="flex min-w-0 items-center gap-2">
        <label class="relative">
          <span class="sr-only">{{ t('trips.calendar.month') }}</span>
          <select v-model.number="view.month" class="h-12 appearance-none rounded-xl bg-card-deep/70 py-0 pl-3 pr-8 text-base text-ink" style="font-size: max(16px, 1rem)">
            <option v-for="m in 12" :key="m" :value="m - 1">{{ monthName(m - 1) }}</option>
          </select>
          <PhCaretDown :size="16" class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        </label>
        <label class="relative">
          <span class="sr-only">{{ t('trips.calendar.year') }}</span>
          <select v-model.number="view.year" class="h-12 appearance-none rounded-xl bg-card-deep/70 py-0 pl-3 pr-8 text-base text-ink" style="font-size: max(16px, 1rem)">
            <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
          </select>
          <PhCaretDown :size="16" class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        </label>
      </div>
      <button type="button" :aria-label="t('trips.calendar.next')" class="flex size-12 items-center justify-center rounded-full active:bg-card-deep" @click="go(1)">
        <PhCaretRight :size="22" aria-hidden="true" />
      </button>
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
              class="flex size-11 items-center justify-center rounded-full text-base transition-colors"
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
