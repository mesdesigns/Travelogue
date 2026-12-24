<script setup lang="ts">
import { computed, onBeforeUnmount, reactive } from 'vue'
import { PhCalendarCheck, PhStamp, PhPlus, PhLightbulb, PhBookBookmark, PhArrowUp } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import { haptic } from '@/utils/haptics'
import { DOCK_PULL_TRAVEL, setDockPull } from '@/composables/useDockPull'
import { daysMode } from '@/composables/useTripNav'

// Figma: bottom-navbar (Active=Today|Planner|Stamps). One dark pill with a sliding indicator.
// The tab you are on has a shortcut: hold it and swipe up (or press the Up arrow while it has focus):
// Days = add an activity (view mode) or open the idea drawer (edit mode), Stamps = conclude the trip.
const props = defineProps<{ tripId: string; active: 'days' | 'stamps'; colorIndex: number; color?: string }>()
const emit = defineEmits<{ action: [] }>()
const { t } = useI18n()

const tabs = computed(() => [
  { key: 'days', to: { name: 'days', params: { id: props.tripId } }, icon: PhCalendarCheck, label: t('nav.days') },
  { key: 'stamps', to: { name: 'stamps', params: { id: props.tripId } }, icon: PhStamp, label: t('nav.stamps') },
] as const)
const shortcutKey = computed(() => (props.active === 'days' && daysMode.value === 'edit' ? 'daysEdit' : props.active))
const actionLabel = computed(() => t(`nav.shortcut.${shortcutKey.value}`))
const actionIcon = computed(() => (shortcutKey.value === 'daysEdit' ? PhLightbulb : props.active === 'stamps' ? PhBookBookmark : PhPlus))
const index = computed(() => tabs.value.findIndex((x) => x.key === props.active))
const bg = computed(() => tripColor(props))

// ---- hold + swipe up on the active tab
// Generous on purpose: an upward swipe counts straight away (no need to pause first), the target is a wide cone, and a quick flick is enough.
const HOLD_MS = 180, REACH = 40, SLOP = 10
const g = reactive({ held: false, reached: false, dy: 0 })
let st: { id: number; x: number; y: number; timer: ReturnType<typeof setTimeout>; last: { y: number; t: number } } | null = null
let vy = 0 // px/ms, negative = upwards
function hold() { if (!st || g.held) return; clearTimeout(st.timer); g.held = true; haptic('select') }
let swallow = false
function reset() { if (st) clearTimeout(st.timer); st = null; g.held = false; g.reached = false; g.dy = 0; setDockPull(null) }
function down(e: PointerEvent, key: string) {
  if (key !== props.active || (e.pointerType === 'mouse' && e.button !== 0)) return
  reset()
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  st = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(hold, HOLD_MS), last: { y: e.clientY, t: e.timeStamp } }
  vy = 0
}
function move(e: PointerEvent) {
  if (!st || e.pointerId !== st.id) return
  const dx = e.clientX - st.x, dy = e.clientY - st.y
  const dt = e.timeStamp - st.last.t
  if (dt > 0) vy = (e.clientY - st.last.y) / dt
  st.last = { y: e.clientY, t: e.timeStamp }
  if (!g.held) {
    if (Math.hypot(dx, dy) <= SLOP) return
    // moving up (mostly vertically) before the hold timer fires is the gesture itself; anything else is a normal tap or scroll
    if (dy < -SLOP && -dy > Math.abs(dx) * 0.8) hold(); else { reset(); return }
  }
  g.dy = Math.max(-REACH * 1.4, Math.min(0, dy))
  // today / planner: the drawer they open rises with the finger (rubber-banded a little past full travel)
  if (props.active !== 'stamps') setDockPull(props.active, Math.min(1, Math.max(0, -dy) / DOCK_PULL_TRAVEL))
  // a wide cone rather than a lane, and sticky once reached so a wobbling thumb does not drop it
  const lane = Math.max(REACH * 1.5, -dy)
  const reached = g.reached ? dy <= -REACH * 0.6 && Math.abs(dx) < lane * 1.2 : dy <= -REACH && Math.abs(dx) < lane
  if (reached !== g.reached) { g.reached = reached; haptic('tick') }
}
function up(e: PointerEvent) {
  if (!st || e.pointerId !== st.id) return
  const dyNow = e.clientY - st.y
  const flick = g.held && vy < -0.5 && dyNow < -REACH * 0.5 // a quick upward flick is enough even if it is short
  const fire = g.held && (g.reached || flick)
  if (g.held) swallow = true // the click that follows a hold must not re-open the tab
  reset()
  if (fire) { haptic('success'); emit('action') }
}
const cancel = () => reset()
const pulled = computed(() => props.active !== 'stamps' && -g.dy > 18)
function click(e: MouseEvent) { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation() } }
function key(e: KeyboardEvent, k: string) { if (k === props.active && e.key === 'ArrowUp') { e.preventDefault(); haptic('tick'); emit('action') } }
onBeforeUnmount(reset)
</script>

<template>
  <nav :aria-label="t('nav.label')" class="relative h-[70px]">
    <!-- appears while a tab is held: shows what swiping up will do -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute bottom-full left-1/2 mb-3 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-3 text-sm font-semibold shadow-lg transition-[opacity,transform,background-color] duration-200 ease-emphasized"
      :class="g.held && !pulled ? 'opacity-100' : 'translate-y-2 opacity-0'"
      :style="{ background: g.reached ? bg : 'var(--color-ink)', color: g.reached ? onColor(bg) : 'var(--color-chip)', transform: g.held ? `translateY(${g.dy * 0.4}px)` : undefined }"
      data-testid="dock-shortcut-hint"
    >
      <component :is="g.reached ? actionIcon : PhArrowUp" :size="20" />{{ actionLabel }}
    </div>

    <div class="relative h-[70px] w-full rounded-full bg-ink p-2">
      <span
        aria-hidden="true"
        data-testid="dock-indicator" class="absolute left-2 top-2 h-[54px] rounded-full bg-chip transition-transform duration-[480ms] ease-spring"
        :style="{ width: 'calc((100% - 16px) / 2)', transform: `translateX(${index * 100}%)` }"
      />
      <ul class="relative grid h-full grid-cols-2">
        <li v-for="tab in tabs" :key="tab.key">
          <RouterLink
            :to="tab.to"
            replace
            :aria-current="tab.key === active ? 'page' : undefined"
            :aria-describedby="tab.key === active ? 'dock-shortcut-help' : undefined"
            :aria-keyshortcuts="tab.key === active ? 'ArrowUp' : undefined"
            class="press nudge-icon flex h-full min-h-12 select-none flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold [-webkit-touch-callout:none]"
            :class="tab.key === active ? 'text-ink' : 'text-chip'"
            :style="tab.key === active ? { touchAction: 'none' } : undefined"
            draggable="false"
            :data-shortcut="tab.key === active ? '' : undefined"
            @pointerdown="down($event, tab.key)" @pointermove="move" @pointerup="up" @pointercancel="cancel"
            @click.capture="click" @keydown="key($event, tab.key)" @contextmenu="tab.key === active && $event.preventDefault()" @dragstart.prevent
          >
            <component :is="tab.icon" class="nudge nudge-up" :size="24" :weight="'regular'" aria-hidden="true" />
            {{ tab.label }}
          </RouterLink>
        </li>
      </ul>
    </div>
    <span id="dock-shortcut-help" class="sr-only">{{ t('nav.shortcutHelp', { action: actionLabel }) }}</span>
  </nav>
</template>
