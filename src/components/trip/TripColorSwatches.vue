<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { haptic } from '@/utils/haptics'
import { useI18n } from 'vue-i18n'
import { PhCheck, PhPlus } from '@phosphor-icons/vue'
import { TRIP_COLORS } from '@/types'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { useTripsStore } from '@/stores/trips'
import { MAX_CUSTOM_COLORS } from '@/utils/syncSettings'
import { hexToHsl, hslToHex, normalizeHex, tripColor, usableColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import TextField from '@/components/ui/TextField.vue'

// Figma: trip-color-swatches. There are no ready-made colors: the swatches are the colors this person mixed before
// (they follow the person to every device), and a last tile mixes a new one. Done / saving a trip adds the color as a swatch.
// The value is the color itself (#rrggbb). `keep` pins the color a trip already has, so it can be picked again after trying another.
// `code` is the short name (3 letters) of the trip being edited or created; it labels the color that is chosen right now, so it is clear
// that this color will mean that trip. `tripId` leaves that trip's saved copy out of the labels of the other swatches.
// `manage` (Settings -> Your colors): choosing a saved color opens the mixer on it, and Done changes that color itself (it is not added as
// a new one); `recolor` then tells the page to move every trip and waiting idea wearing the old color to the new one.
const props = defineProps<{ keep?: string; code?: string; tripId?: string; manage?: boolean }>()
const emit = defineEmits<{ recolor: [from: string, to: string] }>()
const model = defineModel<string>({ required: true })
const { t } = useI18n()
const settings = useSettingsStore()
const toast = useToastStore()
const trips = useTripsStore()
const refs = ref<HTMLElement[]>([])

const fallback = TRIP_COLORS[0] as string
const current = computed(() => normalizeHex(model.value) ?? fallback)
const pinned = computed(() => normalizeHex(props.keep))
/** The colors this person added (plus the trip's own color). Nothing is offered that they did not choose themselves. */
const saved = computed(() => {
  const list = [...settings.state.customColors]
  const pin = pinned.value
  if (pin && !list.includes(pin)) list.unshift(pin)
  return list.slice(0, MAX_CUSTOM_COLORS + (pin ? 1 : 0))
})
/** color -> short names of the trips wearing it (derived, so it is never out of date and syncs with the trips). */
const owners = computed(() => {
  const m = new Map<string, string[]>()
  for (const tr of trips.trips) {
    if (tr.id === props.tripId) continue
    const k = tripColor(tr)
    m.set(k, [...(m.get(k) ?? []), tr.code])
  }
  if (props.code) m.set(current.value, [props.code, ...(m.get(current.value) ?? [])])
  return m
})
function tag(hex: string): string {
  const l = owners.value.get(hex) ?? []
  return l.length > 1 ? `${l[0]} +${l.length - 1}` : (l[0] ?? '')
}
function usedBy(hex: string): string {
  const l = owners.value.get(hex) ?? []
  return l.length ? ' ' + t('trips.custom.usedBy', { codes: l.join(', ') }) : ''
}
type Option = { kind: 'color'; id: string; hex: string; label: string } | { kind: 'tile' }
const options = computed<Option[]>(() => [
  ...saved.value.map((id) => {
    const hex = editingFrom.value === id ? current.value : id // the swatch being changed follows the mixer
    return { kind: 'color' as const, id, hex, label: t('trips.custom.saved', { hex }) }
  }),
  { kind: 'tile' as const },
])
/** The tile stands for the color being mixed: it shows it (and is checked) while it is not one of the swatches, or while the mixer is open. */
const tileChecked = computed(() => editingFrom.value ? false : !saved.value.includes(current.value) || editing.value)
const checkedIndex = computed(() => {
  const i = options.value.findIndex((o) => o.kind === 'color' && (editingFrom.value ? o.id === editingFrom.value : o.hex === current.value))
  return i >= 0 && !tileChecked.value ? i : options.value.length - 1
})

// ---- the mixer
const editing = ref(false)
/** Manage mode: the saved color the mixer is changing right now. */
const editingFrom = ref<string | null>(null)
const hsl = ref(hexToHsl(current.value))
const adjusted = ref(false)
const hexText = ref(current.value)
const hexError = ref('')
function syncFromModel() { hsl.value = hexToHsl(current.value); hexText.value = current.value }
watch(current, (c) => { if (!sliding) { hsl.value = hexToHsl(c); hexText.value = c } })
let sliding = false

function apply(hex: string) {
  const fixed = usableColor(hex)
  adjusted.value = fixed !== hex
  model.value = fixed
  hsl.value = hexToHsl(fixed)
  hexText.value = fixed
  hexError.value = ''
}
function onSlide(part: 'h' | 's' | 'l', v: number) {
  sliding = true
  const next = { ...hsl.value, [part]: part === 'h' ? v : v / 100 }
  const hex = hslToHex(next.h, next.s, next.l)
  const fixed = usableColor(hex)
  adjusted.value = fixed !== hex
  model.value = fixed
  hexText.value = fixed
  // keep the thumbs where the person put them unless the color had to move (then they follow it)
  hsl.value = fixed === hex ? next : hexToHsl(fixed)
  hexError.value = ''
  sliding = false
}
function onHex(raw: string) {
  hexText.value = raw
  const hex = normalizeHex(raw)
  if (hex && (raw.trim().length === 7 || raw.trim().length === 6)) apply(hex)
  else hexError.value = ''
}
function onHexBlur() {
  const hex = normalizeHex(hexText.value)
  if (hex) apply(hex); else if (hexText.value.trim()) hexError.value = t('trips.custom.hexInvalid'); else hexText.value = current.value
}

async function choose(o: Option, index: number) {
  haptic('select')
  if (o.kind === 'color') {
    model.value = o.id; adjusted.value = false; hsl.value = hexToHsl(o.id); hexText.value = o.id
    editingFrom.value = props.manage ? o.id : null
    editing.value = !!props.manage
    return
  }
  editingFrom.value = null
  syncFromModel()
  editing.value = true
  await nextTick()
  refs.value[index]?.focus()
}
function move(delta: number) {
  const n = options.value.length
  const next = (checkedIndex.value + delta + n) % n
  const o = options.value[next]
  if (o.kind === 'color') { model.value = o.id; hsl.value = hexToHsl(o.id); hexText.value = o.id; editingFrom.value = props.manage ? o.id : null; editing.value = !!props.manage }
  else { editingFrom.value = null; syncFromModel(); editing.value = true }
  refs.value[next]?.focus()
}
function onKey(e: KeyboardEvent) {
  const map: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
  if (e.key in map) { e.preventDefault(); move(map[e.key]) }
}
function close() {
  const from = editingFrom.value
  editing.value = false; editingFrom.value = null
  if (from && from !== current.value) {
    emit('recolor', from, current.value) // the page changes the saved color, the trips and the ideas, and offers Undo
  } else if (!from) settings.rememberColor(current.value)
  haptic('tick')
}
const canForget = computed(() => settings.state.customColors.includes(editingFrom.value ?? current.value))
function forget() {
  const hex = editingFrom.value ?? current.value
  settings.forgetColor(hex)
  model.value = settings.state.customColors[0] ?? fallback
  editing.value = false; editingFrom.value = null
  toast.show(t('trips.custom.removed'), { undo: () => { settings.rememberColor(hex); model.value = hex } })
}

const sliderStyle = computed(() => {
  const { h, s, l } = hsl.value
  const at = (patch: Partial<{ h: number; s: number; l: number }>) => hslToHex(patch.h ?? h, patch.s ?? s, patch.l ?? l)
  return {
    h: { '--track': `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((x) => hslToHex(x % 360, 0.75, 0.45)).join(',')})`, '--thumb': at({}) },
    s: { '--track': `linear-gradient(90deg, ${at({ s: 0 })}, ${at({ s: 1 })})`, '--thumb': at({}) },
    l: { '--track': `linear-gradient(90deg, #000, ${at({ l: 0.5 })}, #fff)`, '--thumb': at({}) },
  }
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-[288px] flex-col gap-3">
    <div role="radiogroup" :aria-label="t('trips.color')" class="grid w-full grid-cols-4 gap-2" @keydown="onKey">
      <div v-for="(o, i) in options" :key="o.kind === 'color' ? o.id : 'tile'" class="flex min-w-0 flex-col items-center gap-1" role="none">
      <button
        :ref="(el) => { if (el) refs[i] = el as HTMLElement }"
        type="button"
        role="radio"
        :aria-checked="i === checkedIndex"
        :aria-label="(o.kind === 'color' ? o.label + usedBy(o.id) : tileChecked ? t('trips.custom.chosen', { hex: current }) + usedBy(current) : t('trips.custom.tile'))"
        :data-color="o.kind === 'color' ? o.id : undefined"
        :data-testid="o.kind === 'tile' ? 'color-custom' : undefined"
        :tabindex="i === checkedIndex ? 0 : -1"
        class="press pop-selected relative flex aspect-square w-full items-center justify-center rounded-full"
        :class="o.kind === 'tile' && !tileChecked ? 'bg-card shadow-[inset_0_0_0_1px_var(--color-line)]' : ''"
        :style="o.kind === 'color' ? { background: o.hex } : tileChecked ? { background: current } : undefined"
        @click="choose(o, i)"
      >
        <PhCheck v-if="i === checkedIndex" :size="40" weight="regular" class="check-in" :style="{ color: onColor(o.kind === 'color' ? o.hex : current) }" aria-hidden="true" />
        <PhPlus v-else-if="o.kind === 'tile'" :size="28" class="text-ink" aria-hidden="true" />
        <span v-if="o.kind === 'color' || tileChecked" aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_-8px_10px_#0000002b]" />
        <span v-else aria-hidden="true" class="pointer-events-none absolute inset-1.5 rounded-full opacity-90" style="background: conic-gradient(from 0deg, #be123c, #d9a520, #4d7c3a, #37a19d, #2a4d8f, #6b4fa0, #d17aac, #be123c); mask: radial-gradient(circle, transparent 58%, #000 60%); -webkit-mask: radial-gradient(circle, transparent 58%, #000 60%)" />
      </button>
      <span class="h-4 max-w-full truncate text-xs font-semibold leading-4 tracking-wide text-muted" data-testid="swatch-tag" aria-hidden="true">{{ o.kind === 'color' ? tag(o.hex) : tileChecked ? tag(current) : '' }}</span>
      </div>
    </div>

    <div class="expand" :data-open="editing" :inert="!editing || undefined">
      <div class="expand-inner">
        <div role="group" :aria-label="t('trips.custom.editor')" class="flex flex-col gap-1 rounded-2xl bg-card p-4" data-testid="color-editor">
          <div class="flex items-end gap-3 pb-2">
            <span class="size-12 shrink-0 rounded-xl shadow-[inset_0_0_0_1px_#0000001f]" :style="{ background: current }" aria-hidden="true" />
            <TextField :model-value="hexText" :label="t('trips.custom.hex')" :maxlength="7" autocapitalize="none" :spellcheck="false" enterkeyhint="done" :invalid="!!hexError" :error="hexError" name="trip-color-hex" class="min-w-0 flex-1" @update:model-value="onHex" @focusout="onHexBlur" />
          </div>
          <label class="flex flex-col text-sm text-muted">{{ t('trips.custom.hue') }}
            <input type="range" class="color-slider" min="0" max="359" step="1" :value="Math.round(hsl.h)" :style="sliderStyle.h" :aria-valuetext="`${Math.round(hsl.h)}°`" @input="onSlide('h', +($event.target as HTMLInputElement).value)" />
          </label>
          <label class="flex flex-col text-sm text-muted">{{ t('trips.custom.saturation') }}
            <input type="range" class="color-slider" min="0" max="100" step="1" :value="Math.round(hsl.s * 100)" :style="sliderStyle.s" :aria-valuetext="`${Math.round(hsl.s * 100)}%`" @input="onSlide('s', +($event.target as HTMLInputElement).value)" />
          </label>
          <label class="flex flex-col text-sm text-muted">{{ t('trips.custom.lightness') }}
            <input type="range" class="color-slider" min="0" max="100" step="1" :value="Math.round(hsl.l * 100)" :style="sliderStyle.l" :aria-valuetext="`${Math.round(hsl.l * 100)}%`" @input="onSlide('l', +($event.target as HTMLInputElement).value)" />
          </label>
          <p class="min-h-4 text-xs text-muted" role="status">{{ adjusted ? t('trips.custom.adjusted') : '' }}</p>
          <div class="flex items-center justify-between gap-2 pt-1">
            <button v-if="canForget" type="button" class="min-h-12 rounded-lg px-2 text-sm text-danger underline underline-offset-4" @click="forget">{{ t('trips.custom.remove') }}</button>
            <span v-else />
            <button type="button" class="press min-h-12 rounded-xl bg-ink px-5 text-base text-on-accent" @click="close">{{ t('trips.custom.done') }}</button>
          </div>
        </div>
      </div>
    </div>
    <p v-if="!saved.length && !editing" class="text-center text-xs text-muted" data-testid="color-empty-hint">{{ t('trips.custom.empty') }}</p>
    <p v-else class="text-center text-xs text-muted">{{ t('trips.custom.sameNote') }}</p>
  </div>
</template>
