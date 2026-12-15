<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhPlus } from '@phosphor-icons/vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import PlannerDayChip from '@/components/trip/PlannerDayChip.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import ActivityPill from '@/components/trip/ActivityPill.vue'
import IdeasDrawer from '@/components/trip/IdeasDrawer.vue'
import AddActivitySheet from '@/components/trip/AddActivitySheet.vue'
import { useTripsStore } from '@/stores/trips'
import { useDragToDay, type DragKind, type DropTarget } from '@/composables/useDragToDay'
import { usePlannerActions } from '@/composables/usePlannerActions'
import { useKeyboardOpen } from '@/composables/useKeyboardOpen'
import { useTripNavAction } from '@/composables/useTripNav'
import { CATEGORY_COLORS } from '@/utils/categories'
import { fromISO, todayISO } from '@/utils/dates'
import { activitiesOn, dayNumberOf, groupByPeriod, PERIODS, tripDays } from '@/utils/planner'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const store = useTripsStore()
const actions = usePlannerActions(() => props.id)
const keyboardOpen = useKeyboardOpen()

const trip = computed(() => store.byId(props.id))
watchEffect(() => { if (trip.value) store.select(trip.value.id) })

const days = computed(() => (trip.value ? tripDays(trip.value) : []))
const selected = ref('')
function initialDay() {
  const q = typeof route.query.day === 'string' ? route.query.day : ''
  if (q && days.value.includes(q)) return q
  const today = todayISO()
  if (days.value.includes(today)) return today
  return trip.value && days.value.includes(selected.value) ? selected.value : (days.value[0] ?? '')
}
selected.value = initialDay()
watch(days, (d) => { if (!d.includes(selected.value)) selected.value = d[0] ?? '' })

const ideasOpen = ref(route.query.ideas === '1')
const dayActivities = computed(() => (trip.value ? activitiesOn(trip.value, selected.value) : []))
const periods = computed(() => groupByPeriod(dayActivities.value))

const fmt = (o: Intl.DateTimeFormatOptions, iso: string) => new Intl.DateTimeFormat(locale.value, o).format(fromISO(iso))
const heading = computed(() => (selected.value ? fmt({ weekday: 'long', day: 'numeric', month: 'long' }, selected.value) : ''))
const badge = computed(() => {
  if (!trip.value || !selected.value) return ''
  if (selected.value === todayISO()) return t('planner.dayBadge.today')
  if (selected.value === trip.value.start) return t('planner.dayBadge.first')
  if (selected.value === trip.value.end) return t('planner.dayBadge.last')
  return t('planner.dayBadge.n', { n: dayNumberOf(trip.value, selected.value) })
})
const headerBadge = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const countOn = (d: string) => trip.value?.activities.filter((a) => a.date === d).length ?? 0

// ---- sheets
const sheet = reactive<{ open: boolean; mode: 'add' | 'edit' | 'idea'; activityId?: string; ideaId?: string }>({ open: false, mode: 'add' })
const openAdd = () => Object.assign(sheet, { open: true, mode: 'add', activityId: undefined, ideaId: undefined })
useTripNavAction(() => { ideasOpen.value = !ideasOpen.value })
const openActivity = (id: string) => Object.assign(sheet, { open: true, mode: 'edit', activityId: id, ideaId: undefined })
const openIdea = (id: string) => Object.assign(sheet, { open: true, mode: 'idea', ideaId: id, activityId: undefined })

// ---- drag & drop
const root = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)
const { drag, over, attach } = useDragToDay({
  root, strip,
  onDrop(kind: DragKind, id: string, target: DropTarget) {
    const tr = trip.value; if (!tr) return
    if (kind === 'activity') {
      const a = tr.activities.find((x) => x.id === id); if (!a) return
      if (target.ideas) actions.activityToIdeas(a)
      else if (target.date) actions.moveActivity(a, target.date, target.period as never)
    } else {
      const i = tr.ideas.find((x) => x.id === id); if (!i || !target.date) return
      actions.scheduleIdea(i, target.date, target.period as never)
    }
  },
})
onMounted(() => { attach(); nextTick(() => strip.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })) })
const dragged = computed(() => {
  if (!drag.value || !trip.value) return null
  return drag.value.kind === 'idea' ? trip.value.ideas.find((i) => i.id === drag.value!.id) : trip.value.activities.find((a) => a.id === drag.value!.id)
})
const isOver = (date?: string, period?: string) => !!over.value && !over.value.ideas && over.value.date === date && (period === undefined || over.value.period === period)
</script>

<template>
  <main v-if="trip" ref="root" class="relative flex flex-col gap-10 pb-[200px] pt-10" :class="drag ? 'select-none' : ''">

    <div ref="strip" class="-mx-8 flex gap-2 overflow-x-auto px-8 pb-1 thin-scroll" role="group" :aria-label="t('planner.daysStrip')">
      <PlannerDayChip
        :top="t('planner.ideasChip')" :value="trip.ideas.length" :selected="ideasOpen" :label="t('planner.ideasChipLabel', { n: trip.ideas.length })"
        drop-ideas :over="!!over?.ideas" @click="ideasOpen = !ideasOpen"
      />
      <PlannerDayChip
        v-for="d in days" :key="d" :top="fmt({ weekday: 'short' }, d)" :value="fromISO(d).getDate()" :selected="d === selected"
        :label="t('planner.dayChipLabel', { date: fmt({ weekday: 'long', day: 'numeric', month: 'long' }, d), n: countOn(d) })"
        :drop-date="d" :over="!!over && !over.ideas && over.date === d && !over.period" @click="selected = d"
      />
    </div>

    <section class="flex flex-col gap-6" :aria-label="heading">
      <TripDayHeader :title="heading" :badge="badge" :color-index="trip.colorIndex" />
      <p v-if="drag" class="sr-only" aria-live="polite">{{ t('planner.drag.moved', { title: dragged?.title ?? '' }) }}</p>

      <template v-for="p in PERIODS" :key="p">
        <div
          v-if="periods[p].length || drag"
          :data-drop-date="selected" :data-drop-period="p"
          class="flex flex-col gap-6 rounded-2xl transition-shadow"
          :class="isOver(selected, p) ? 'ring-2 ring-ink ring-offset-4 ring-offset-bg' : ''"
        >
          <h3 class="text-base text-ink">{{ t(`planner.period.${p}`) }}</h3>
          <ul v-if="periods[p].length" class="flex flex-col gap-3" :aria-label="t(`planner.period.${p}`)">
            <li v-for="a in periods[p]" :key="a.id"><ActivityPill :activity="a" draggable :dragging="drag?.id === a.id" @open="openActivity(a.id)" /></li>
          </ul>
          <div v-else class="flex min-h-[78px] items-center rounded-2xl border border-dashed border-ink px-3 text-base text-ink">
            {{ t('planner.dropHere', { period: t(`planner.period.${p}`).toLowerCase() }) }}
          </div>
        </div>
      </template>

      <div v-if="!dayActivities.length && !drag" :data-drop-date="selected">
        <EmptyStateCallout :title="t('planner.emptyDay')" :body="t('planner.emptyDayHint')" />
      </div>

      <ActionButton @click="openAdd"><template #icon><PhPlus :size="24" /></template>{{ t('planner.addActivity') }}</ActionButton>
    </section>

    <IdeasDrawer
      :open="ideasOpen" :ideas="trip.ideas" :dimmed="!!drag" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :keyboard-open="keyboardOpen"
      @close="ideasOpen = false" @add="(title, c) => actions.addIdea(title, c)" @open-idea="openIdea"
    />


    <AddActivitySheet :open="sheet.open" :trip-id="trip.id" :mode="sheet.mode" :activity-id="sheet.activityId" :idea-id="sheet.ideaId" :default-date="selected" @close="sheet.open = false" />

    <Teleport to="body">
      <div v-if="drag && dragged" aria-hidden="true" class="pointer-events-none fixed z-[70] flex flex-col rounded-2xl bg-card px-3 py-2 shadow-2xl ring-1 ring-line"
        :style="{ left: `${drag.x - drag.offX}px`, top: `${drag.y - drag.offY}px`, width: `${Math.min(drag.w, 320)}px`, transform: 'rotate(-1.5deg) scale(1.03)' }">
        <span class="truncate text-base text-ink">{{ dragged.title }}</span>
        <span class="flex items-center gap-1.5 text-sm text-muted">
          <span class="size-2 rounded-full" :style="{ background: CATEGORY_COLORS[dragged.category] }" />{{ t(`planner.categories.${dragged.category}`) }}
        </span>
      </div>
    </Teleport>
  </main>
</template>
