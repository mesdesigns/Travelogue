<script setup lang="ts">
import { computed, onBeforeUnmount, reactive } from 'vue'
import { PhCalendarCheck, PhMapTrifold, PhStamp, PhPlus, PhLightbulb, PhBookBookmark, PhArrowUp } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import { haptic } from '@/utils/haptics'

// Figma: bottom-navbar (Active=Today|Planner|Stamps). One dark pill with a sliding indicator.
// The tab you are on has a shortcut: hold it and swipe up (or press the Up arrow while it has focus):
// Today = add an activity, Planner = open the idea drawer, Stamps = conclude the trip.
const props = defineProps<{ tripId: string; active: 'today' | 'planner' | 'stamps'; colorIndex: number; color?: string }>()
const emit = defineEmits<{ action: [] }>()
const { t } = useI18n()

const tabs = computed(() => [
  { key: 'today', to: { name: 'today', params: { id: props.tripId } }, icon: PhCalendarCheck, label: t('nav.today') },
  { key: 'planner', to: { name: 'planner', params: { id: props.tripId } }, icon: PhMapTrifold, label: t('nav.planner') },
  { key: 'stamps', to: { name: 'stamps', params: { id: props.tripId } }, icon: PhStamp, label: t('nav.stamps') },
] as const)
const actionLabel = computed(() => t(`nav.shortcut.${props.active}`))
const actionIcon = computed(() => (props.active === 'planner' ? PhLightbulb : props.active === 'stamps' ? PhBookBookmark : PhPlus))
const index = computed(() => tabs.value.findIndex((x) => x.key === props.active))
const bg = computed(() => tripColor(props))

// ---- hold + swipe up on the active tab
const HOLD_MS = 220, REACH = 56, SLOP = 10
const g = reactive({ held: false, reached: false, dy: 0 })
let st: { id: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null = null
let swallow = false
function reset() { if (st) clearTimeout(st.timer); st = null; g.held = false; g.reached = false; g.dy = 0 }
function down(e: PointerEvent, key: string) {
  if (key !== props.active || (e.pointerType === 'mouse' && e.button !== 0)) return
  reset()
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  st = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => { g.held = true; haptic('select') }, HOLD_MS) }
}
function move(e: PointerEvent) {
  if (!st || e.pointerId !== st.id) return
  const dx = e.clientX - st.x, dy = e.clientY - st.y
  if (!g.held) { if (Math.hypot(dx, dy) > SLOP) reset(); return } // moved before the hold: it is a normal tap or scroll
  g.dy = Math.max(-REACH * 1.4, Math.min(0, dy))
  const reached = dy <= -REACH && Math.abs(dx) < REACH
  if (reached !== g.reached) { g.reached = reached; haptic('tick') }
}
function up(e: PointerEvent) {
  if (!st || e.pointerId !== st.id) return
  const fire = g.held && g.reached
  if (g.held) swallow = true // the click that follows a hold must not re-open the tab
  reset()
  if (fire) { haptic('success'); emit('action') }
}
const cancel = () => reset()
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
      :class="g.held ? 'opacity-100' : 'translate-y-2 opacity-0'"
      :style="{ background: g.reached ? bg : 'var(--color-ink)', color: g.reached ? onColor(bg) : 'var(--color-chip)', transform: g.held ? `translateY(${g.dy * 0.4}px)` : undefined }"
      data-testid="dock-shortcut-hint"
    >
      <component :is="g.reached ? actionIcon : PhArrowUp" :size="20" />{{ actionLabel }}
    </div>

    <div class="relative h-[70px] w-full rounded-full bg-ink p-2">
      <span
        aria-hidden="true"
        class="absolute top-2 h-[54px] rounded-full bg-chip transition-[left] duration-[480ms] ease-spring"
        :style="{ width: 'calc((100% - 16px) / 3)', left: `calc(8px + ${index} * (100% - 16px) / 3)` }"
      />
      <ul class="relative grid h-full grid-cols-3">
        <li v-for="tab in tabs" :key="tab.key">
          <RouterLink
            :to="tab.to"
            replace
            :aria-current="tab.key === active ? 'page' : undefined"
            :aria-describedby="tab.key === active ? 'dock-shortcut-help' : undefined"
            :aria-keyshortcuts="tab.key === active ? 'ArrowUp' : undefined"
            class="press flex h-full min-h-12 select-none flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold [-webkit-touch-callout:none]"
            :class="tab.key === active ? 'text-ink' : 'text-chip'"
            :style="tab.key === active ? { touchAction: 'none' } : undefined"
            draggable="false"
            :data-shortcut="tab.key === active ? '' : undefined"
            @pointerdown="down($event, tab.key)" @pointermove="move" @pointerup="up" @pointercancel="cancel"
            @click.capture="click" @keydown="key($event, tab.key)" @contextmenu="tab.key === active && $event.preventDefault()" @dragstart.prevent
          >
            <component :is="tab.icon" :size="24" :weight="'regular'" aria-hidden="true" />
            {{ tab.label }}
          </RouterLink>
        </li>
      </ul>
    </div>
    <span id="dock-shortcut-help" class="sr-only">{{ t('nav.shortcutHelp', { action: actionLabel }) }}</span>
  </nav>
</template>
