<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Trip } from '@/types'
import NowTicket from './NowTicket.vue'
import { useLongPress } from '@/composables/useLongPress'
import { focusDay, todaysNext } from '@/utils/planner'
import { formatRangeWithYear } from '@/utils/dates'
import { safeLink } from '@/utils/links'
import { haptic } from '@/utils/haptics'

// Home: the trip you are on, pinned above the others. Tap opens it; press and hold gives quick info like any other ticket.
const props = defineProps<{ trip: Trip; now: { date: string; time: string } }>()
const emit = defineEmits<{ open: []; peek: [] }>()
const { t, locale } = useI18n()
const title = computed(() => {
  const f = focusDay(props.trip, props.now.date)
  return f.phase === 'during' ? t('today.ticket.dayOf', { n: f.dayNumber, total: f.dayCount }) : ''
})
const press = useLongPress()
function down(e: PointerEvent) {
  if ((e.target as HTMLElement).closest('a')) return // holding Directions or the accommodation link is the browser's business
  press.arm(e, () => { haptic('select'); emit('peek') })
}
function swallow(e: MouseEvent) { if (press.consumed()) { e.preventDefault(); e.stopPropagation() } }
</script>

<template>
  <section class="flex flex-col gap-5" aria-labelledby="now-h" data-testid="happening-now">
    <h2 id="now-h" class="text-xl text-ink">{{ t('home.happeningNow') }}</h2>
    <div class="select-none [-webkit-touch-callout:none]" @pointerdown="down" @pointermove="press.move" @pointerup="press.cancel" @pointercancel="press.cancel" @pointerleave="press.cancel" @click.capture="swallow" @contextmenu.prevent>
      <NowTicket
        :trip="trip" :title="title" :subtitle="formatRangeWithYear(trip.start, trip.end, locale)" :label="t('home.openLive', { destination: trip.destination })"
        :accommodation-url="safeLink(trip.accommodationLink)" :accommodation-label="t('trips.accommodation.openLabel')"
        :next="todaysNext(trip, now)" :now="now.time" @open="emit('open')"
      />
    </div>
  </section>
</template>
