<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhCaretDown, PhSuitcaseSimple } from '@phosphor-icons/vue'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'
import { useTripsStore } from '@/stores/trips'
import { formatRange } from '@/utils/dates'
import { orderTrips } from '@/utils/tripOrder'

// Desktop top bar: the trip title is also the way to another trip (replaces the old sidebar list).
// Disclosure pattern: a button (aria-expanded) opens a list of links; Esc closes and returns focus, arrows move, a click outside closes.
defineProps<{ title: string }>()
const { t } = useI18n()
const route = useRoute()
const trips = useTripsStore()
const ordered = computed(() => orderTrips(trips.activeTrips, 'date'))
const currentId = computed(() => String(route.params.id ?? ''))
const range = (x: { start: string; end: string; undated?: boolean }) => (x.undated ? t('home.noDates') : formatRange(x.start, x.end))

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const links = () => Array.from(panel.value?.querySelectorAll<HTMLElement>('a') ?? [])

async function toggle() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  const l = links()
  ;(l.find((a) => a.getAttribute('aria-current') === 'page') ?? l[0])?.focus()
}
function close(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) button.value?.focus()
}
function onKey(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return }
  const dir = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const l = links(); l[e.key === 'Home' ? 0 : l.length - 1]?.focus(); return }
  if (!dir) return
  e.preventDefault()
  const l = links()
  const i = l.indexOf(document.activeElement as HTMLElement)
  l[(i + dir + l.length) % l.length]?.focus()
}
const onDocDown = (e: Event) => { if (open.value && !root.value?.contains(e.target as Node)) close() }
function onFocusOut(e: FocusEvent) { if (open.value && e.relatedTarget && !root.value?.contains(e.relatedTarget as Node)) close() }
watch(open, (o) => { if (o) document.addEventListener('pointerdown', onDocDown); else document.removeEventListener('pointerdown', onDocDown) })
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocDown))
watch(() => route.fullPath, () => close())
</script>

<template>
  <div ref="root" class="relative min-w-0" @keydown="onKey" @focusout="onFocusOut">
    <h1 :key="title" class="bump min-w-0 text-lg font-semibold text-ink">
      <button
        ref="button" type="button" data-testid="trip-switcher" aria-haspopup="true" aria-controls="trip-switcher-panel" :aria-expanded="open"
        :aria-label="`${title}. ${t('shell.switchTrip')}`"
        class="press nudge-icon -ml-3 flex min-h-11 items-center gap-2 rounded-xl px-3 text-left font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
        @click="toggle"
      >
        <span class="truncate">{{ title }}</span>
        <PhCaretDown :size="18" weight="bold" class="shrink-0 text-muted transition-transform duration-300 ease-spring" :class="open && 'rotate-180'" aria-hidden="true" />
      </button>
    </h1>
    <Transition enter-active-class="transition duration-[220ms] ease-emphasized-decelerate" enter-from-class="opacity-0 -translate-y-1" leave-active-class="transition duration-[140ms] ease-emphasized-accelerate" leave-to-class="opacity-0">
      <div v-if="open" id="trip-switcher-panel" ref="panel" data-testid="trip-switcher-panel" class="absolute left-0 top-full z-40 mt-1 w-[320px] max-w-[80vw] rounded-2xl border border-line bg-bg p-2 shadow-2xl">
        <RouterLink to="/" class="press flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-base text-ink no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" data-testid="switcher-all-trips">
          <PhSuitcaseSimple :size="24" aria-hidden="true" />{{ t('shell.allTrips') }}
        </RouterLink>
        <h2 v-if="ordered.length" class="px-3 pb-1 pt-2 text-sm font-medium text-muted">{{ t('shell.trips') }}</h2>
        <ul class="flex max-h-[60dvh] flex-col overflow-y-auto">
          <li v-for="x in ordered" :key="x.id">
            <RouterLink
              :to="{ name: 'today', params: { id: x.id } }" data-testid="switcher-trip" :aria-current="currentId === x.id ? 'page' : undefined"
              class="press flex min-h-12 items-center gap-3 rounded-xl px-3 py-1.5 text-base text-ink no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" :class="currentId === x.id && 'bg-card-deep/70'"
            >
              <TripCodeBadge :code="x.code" :color-index="x.colorIndex" :color="x.color" :size="0.46" />
              <span class="flex min-w-0 flex-col leading-tight"><span class="truncate">{{ x.destination }}</span><span class="truncate text-xs font-medium text-muted">{{ range(x) }}</span></span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </Transition>
  </div>
</template>
