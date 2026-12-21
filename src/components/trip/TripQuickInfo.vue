<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhArrowSquareOut, PhBed, PhCheckCircle, PhListChecks, PhMapPin, PhArrowRight } from '@phosphor-icons/vue'
import type { Trip } from '@/types'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'
import { useTripsStore } from '@/stores/trips'
import { formatRangeWithYear, formatWeekdayDate, todayISO } from '@/utils/dates'
import { safeLink } from '@/utils/links'
import { formatTime, nextActivity, pad2, dayNumberOf } from '@/utils/planner'

// Press and hold on a trip ticket (Home): the things you reach for most, without opening the trip.
const props = defineProps<{ trip: Trip | undefined }>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const router = useRouter()
const store = useTripsStore()

// the trip stays on screen while the sheet leaves
const kept = ref<Trip>()
watch(() => props.trip, (x) => { if (x) kept.value = x }, { immediate: true })
const tr = computed(() => props.trip ?? kept.value)
const range = computed(() => (tr.value?.undated ? t('trips.noDates') : tr.value ? formatRangeWithYear(tr.value.start, tr.value.end) : ''))
const accommodation = computed(() => safeLink(tr.value?.accommodationLink))
const accommodationHost = computed(() => { try { return accommodation.value ? new URL(accommodation.value).hostname.replace(/^www\./, '') : '' } catch { return '' } })
const next = computed(() => {
  if (!tr.value) return undefined
  const d = new Date()
  return nextActivity(tr.value, { date: todayISO(), time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}` })
})
const nextWhen = computed(() => {
  const a = next.value, x = tr.value
  if (!a || !x) return ''
  const day = x.undated ? t('planner.dayBadge.n', { n: dayNumberOf(x, a.date) }) : a.date === todayISO() ? t('home.today') : formatWeekdayDate(a.date, locale.value)
  const time = formatTime(a.time, true, locale.value)
  return time ? `${day}, ${time}` : day
})
const nextLink = computed(() => safeLink(next.value?.link))
const total = computed(() => tr.value?.activities.length ?? 0)
const stamped = computed(() => tr.value?.activities.filter((a) => a.done).length ?? 0)
const openTodos = computed(() => tr.value?.todos.filter((x) => !x.done).length ?? 0)

function open() {
  if (!tr.value) return
  const id = tr.value.id
  store.select(id)
  emit('close')
  router.push({ name: 'today', params: { id } })
}
const linkRow = 'state flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 text-ink no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink'
</script>

<template>
  <BottomSheet :open="!!trip" :title="t('home.quick.title', { trip: tr?.destination ?? '' })" @close="emit('close')">
    <div v-if="tr" class="flex flex-col gap-6" data-testid="trip-quick-info">
      <header class="flex items-center gap-4 pr-12">
        <TripCodeBadge :code="tr.code" :color-index="tr.colorIndex" :color="tr.color" />
        <div class="min-w-0">
          <h2 class="truncate font-display text-2xl text-ink">{{ tr.destination }}</h2>
          <p class="text-sm text-muted">{{ range }}</p>
        </div>
      </header>

      <section class="flex flex-col gap-2" aria-labelledby="qi-next">
        <h3 id="qi-next" class="text-xs text-[#494541]">{{ t('home.quick.next') }}</h3>
        <div v-if="next" class="flex flex-col gap-1 rounded-2xl bg-card px-4 py-3" data-testid="quick-next">
          <p class="text-base text-ink">{{ next.title }}</p>
          <p class="text-sm text-muted">{{ nextWhen }}</p>
          <a v-if="nextLink" :href="nextLink" target="_blank" rel="noopener noreferrer" class="mt-1 flex min-h-11 items-center gap-2 self-start text-sm text-ink underline underline-offset-2" data-testid="quick-next-link">
            <PhMapPin :size="20" aria-hidden="true" />{{ t('home.quick.openPlace') }}<span class="sr-only"> {{ t('home.quick.newTab') }}</span>
          </a>
        </div>
        <p v-else class="rounded-2xl bg-card px-4 py-3 text-sm text-muted" data-testid="quick-next-none">{{ total ? t('home.quick.nothingLeft') : t('home.quick.nothingPlanned') }}</p>
      </section>

      <a v-if="accommodation" :href="accommodation" target="_blank" rel="noopener noreferrer" :class="linkRow" data-testid="quick-accommodation">
        <PhBed :size="24" aria-hidden="true" />
        <span class="flex min-w-0 flex-1 flex-col"><span class="text-base">{{ t('trips.accommodation.open') }}</span><span class="truncate text-xs text-muted">{{ accommodationHost }}</span></span>
        <PhArrowSquareOut :size="20" aria-hidden="true" /><span class="sr-only">{{ t('home.quick.newTab') }}</span>
      </a>
      <p v-else class="flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 text-sm text-muted" data-testid="quick-accommodation-none"><PhBed :size="24" aria-hidden="true" />{{ t('home.quick.noAccommodation') }}</p>

      <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
        <li class="flex items-center gap-2" data-testid="quick-stamped"><PhCheckCircle :size="20" aria-hidden="true" />{{ t('home.quick.stamped', { done: stamped, total }) }}</li>
        <li class="flex items-center gap-2" data-testid="quick-todos"><PhListChecks :size="20" aria-hidden="true" />{{ t('home.quick.todos', openTodos) }}</li>
      </ul>

      <button type="button" class="press flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-ink px-5 text-base font-medium text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" data-testid="quick-open" @click="open">
        {{ t('home.quick.open') }}<PhArrowRight :size="24" aria-hidden="true" />
      </button>
    </div>
  </BottomSheet>
</template>
