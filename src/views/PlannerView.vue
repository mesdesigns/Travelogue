<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import PlannerDayChip from '@/components/trip/PlannerDayChip.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import ActivityPill from '@/components/trip/ActivityPill.vue'
import IdeasDrawer from '@/components/trip/IdeasDrawer.vue'
import IdeasPanel from '@/components/trip/IdeasPanel.vue'
import DayDial from '@/components/trip/DayDial.vue'
import AddActivitySheet from '@/components/trip/AddActivitySheet.vue'
import { useTripsStore } from '@/stores/trips'
import { useDragToDay, type DragKind, type DropTarget } from '@/composables/useDragToDay'
import { usePlannerActions } from '@/composables/usePlannerActions'
import { useKeyboardOpen } from '@/composables/useKeyboardOpen'
import { useHideDock } from '@/composables/useDockHidden'
import { useWideScreen } from '@/composables/useWideScreen'
import { useInShell } from '@/composables/useShell'
import { PhLightbulb } from '@phosphor-icons/vue'
import { useTripNavAction } from '@/composables/useTripNav'
import { useShortcutAction } from '@/composables/useShortcuts'
import { pullOf } from '@/composables/useDockPull'
import { CATEGORY_COLORS } from '@/utils/categories'
import { formatWeekdayDate, fromISO, todayISO } from '@/utils/dates'
import { activitiesOn, dayNumberOf, groupByPeriod, PERIODS, tripDays } from '@/utils/planner'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const store = useTripsStore()
const actions = usePlannerActions(() => props.id)
const keyboardOpen = useKeyboardOpen()
// Wide screens: the ideas live in a permanent pane next to the days, so there is no drawer, no Ideas chip and no ideas tray.
const wide = useWideScreen()
const inShell = useInShell() // desktop: the day dial sits above the day chips
const panel = ref<InstanceType<typeof IdeasPanel> | null>(null)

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
const heading = computed(() => (selected.value && trip.value ? (trip.value.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, selected.value) }) : formatWeekdayDate(selected.value, locale.value)) : ''))
const badge = computed(() => {
  if (!trip.value || !selected.value || trip.value.undated) return ''
  if (selected.value === todayISO()) return t('planner.dayBadge.today')
  if (selected.value === trip.value.start) return t('planner.dayBadge.first')
  if (selected.value === trip.value.end) return t('planner.dayBadge.last')
  return t('planner.dayBadge.n', { n: dayNumberOf(trip.value, selected.value) })
})
const headerBadge = computed(() => (trip.value ? (trip.value.undated ? trip.value.destination : `${trip.value.destination} ${trip.value.start.slice(0, 4)}`) : ''))
const countOn = (d: string) => trip.value?.activities.filter((a) => a.date === d).length ?? 0

// ---- sheets
// The Planner is for rough ideas and time slots: activities are edited here, but only added from Today.
const sheet = reactive<{ open: boolean; mode: 'edit' | 'idea'; activityId?: string; ideaId?: string }>({ open: false, mode: 'idea' })
useTripNavAction(() => { if (wide.value) panel.value?.focus(); else ideasOpen.value = !ideasOpen.value })
useShortcutAction(() => { if (wide.value) panel.value?.focus(); else ideasOpen.value = true }) // desktop: N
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
onMounted(() => {
  attach()
  nextTick(() => {
    strip.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
    if (wide.value && route.query.ideas === '1') panel.value?.focus() // "Add ideas" on Today lands in the field
  })
})
// While an activity is being dragged, a small ideas tray takes the dock's place: drop it there to turn it back into an idea.
const draggingActivity = computed(() => drag.value?.kind === 'activity')
const trayShown = computed(() => draggingActivity.value && !wide.value)
useHideDock(trayShown)
const dragged = computed(() => {
  if (!drag.value || !trip.value) return null
  return drag.value.kind === 'idea' ? trip.value.ideas.find((i) => i.id === drag.value!.id) : trip.value.activities.find((a) => a.id === drag.value!.id)
})
const isOver = (date?: string, period?: string) => !!over.value && !over.value.ideas && over.value.date === date && (period === undefined || over.value.period === period)
</script>

<template>
  <main v-if="trip" ref="root" class="relative flex flex-col gap-10 pb-[200px] pt-10 desktop:pb-16 desktop:grid desktop:grid-cols-[minmax(0,1fr)_360px] desktop:grid-rows-[auto_1fr] desktop:items-start desktop:gap-x-12" :class="drag ? 'select-none' : ''">

    <div class="flex min-w-0 flex-col gap-4">
      <DayDial v-if="inShell" :trip="trip" :model-value="selected" @update:model-value="selected = $event" />
      <div ref="strip" class="-mx-8 flex gap-2 overflow-x-auto px-8 pb-1 thin-scroll desktop:mx-0 desktop:px-0" role="group" :aria-label="t('planner.daysStrip')">
        <PlannerDayChip
          v-if="!wide" :top="t('planner.ideasChip')" :value="trip.ideas.length" :selected="ideasOpen" :label="t('planner.ideasChipLabel', { n: trip.ideas.length })"
          drop-ideas data-drawer-ignore :over="!!over?.ideas" @click="ideasOpen = !ideasOpen"
        />
        <PlannerDayChip
          v-for="d in days" :key="d" :top="trip.undated ? t('planner.dayChipTop') : fmt({ weekday: 'short' }, d)" :value="trip.undated ? dayNumberOf(trip, d) : fromISO(d).getDate()" :selected="d === selected"
          :label="t('planner.dayChipLabel', { date: trip.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip, d) }) : formatWeekdayDate(d, locale), n: countOn(d) })"
          :drop-date="d" :over="!!over && !over.ideas && over.date === d && !over.period" @click="selected = d"
        />
      </div>
    </div>

    <section class="flex flex-col gap-6 desktop:col-start-1" :aria-label="heading">
      <TripDayHeader :title="heading" :badge="badge" :color-index="trip.colorIndex" :color="trip.color" />
      <p v-if="drag" class="sr-only" aria-live="polite">{{ t('planner.drag.moved', { title: dragged?.title ?? '' }) }}</p>

      <template v-for="p in PERIODS" :key="p">
        <div
          v-if="periods[p].length || drag"
          :data-drop-date="selected" :data-drop-period="p"
          class="drop-zone dashed-frame flex flex-col gap-6 rounded-2xl"
          :class="[drag ? 'is-dragging' : '', isOver(selected, p) ? 'is-over' : '']"
        >
          <h3 class="text-base text-ink">{{ t(`planner.period.${p}`) }}</h3>
          <ul v-if="periods[p].length" class="flex flex-col gap-3" :aria-label="t(`planner.period.${p}`)">
            <li v-for="a in periods[p]" :key="a.id"><ActivityPill :activity="a" draggable show-link :dragging="drag?.id === a.id" @open="openActivity(a.id)" /></li>
          </ul>
          <div v-else class="flex min-h-[78px] items-center justify-center rounded-2xl bg-ink/[0.03] px-3 text-center text-base text-muted">
            {{ t('planner.dropHere', { period: t(`planner.period.${p}`).toLowerCase() }) }}
          </div>
        </div>
      </template>

      <div v-if="!dayActivities.length && !drag" :data-drop-date="selected">
        <EmptyStateCallout :title="t('planner.emptyDay')" :body="t('planner.emptyDayHint')" />
      </div>
    </section>

    <IdeasPanel
      v-if="wide" ref="panel" class="desktop:sticky desktop:top-20 desktop:col-start-2 desktop:row-span-2 desktop:row-start-1"
      :ideas="trip.ideas" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :over="!!over?.ideas"
      @add="(title, c, time) => actions.addIdea(title, c, time)" @open-idea="openIdea"
    />
    <IdeasDrawer
      v-else
      :open="ideasOpen && !draggingActivity" :ideas="trip.ideas" :dimmed="!!drag" :dragging-id="drag?.kind === 'idea' ? drag.id : undefined" :keyboard-open="keyboardOpen" :pull="pullOf('planner')"
      @close="ideasOpen = false" @add="(title, c, time) => actions.addIdea(title, c, time)" @open-idea="openIdea"
    />


    <AddActivitySheet :open="sheet.open" :trip-id="trip.id" :mode="sheet.mode" :activity-id="sheet.activityId" :idea-id="sheet.ideaId" :default-date="selected" @close="sheet.open = false" />

    <Teleport to="body">
      <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="translate-y-6 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-6 opacity-0">
        <div v-if="trayShown" class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] mx-auto w-full max-w-[480px] px-8" style="padding-bottom: max(20px, env(safe-area-inset-bottom))">
          <div
            data-drop-ideas data-testid="ideas-tray" aria-hidden="true"
            class="dashed-frame pointer-events-auto flex h-[76px] items-center justify-center gap-3 rounded-2xl bg-card px-4 text-base text-ink shadow-lg transition-[transform,background-color,color,box-shadow] duration-200 ease-spring-soft [--frame-inset:6px] [--frame-radius:12px]"
            :class="over?.ideas ? 'scale-[1.03] bg-ink text-on-accent shadow-2xl [--frame-color:var(--color-on-accent)]' : ''"
          >
            <PhLightbulb :size="28" aria-hidden="true" />{{ t('planner.drag.toIdeas') }}
          </div>
        </div>
      </Transition>
      <div v-if="drag && dragged" aria-hidden="true" class="drag-ghost pointer-events-none fixed z-[70] flex flex-col rounded-2xl bg-card px-3 py-2 shadow-2xl ring-1 ring-line"
        :style="{ left: `${drag.x - drag.offX}px`, top: `${drag.y - drag.offY}px`, width: `${Math.min(drag.w, 320)}px`, rotate: '-1.5deg' }">
        <span class="truncate text-base text-ink">{{ dragged.title }}</span>
        <span class="flex items-center gap-1.5 text-sm text-muted">
          <span class="size-2 rounded-full" :style="{ background: CATEGORY_COLORS[dragged.category] }" />{{ t(`planner.categories.${dragged.category}`) }}
        </span>
      </div>
    </Teleport>
  </main>
</template>
