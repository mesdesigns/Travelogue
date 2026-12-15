<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhClockCountdown } from '@phosphor-icons/vue'
import { useSettingsStore } from '@/stores/settings'
import { from12h, isValidTime, pad2, to12h } from '@/utils/planner'

// Figma: time-picker (Enter time: hour / minute fields, AM-PM toggle). Value is "HH:mm" or "" (no time).
// Free typing into two numeric fields so it works with the on-screen keyboard; follows the 12h/24h setting.
const model = defineModel<string>({ default: '' })
const { t } = useI18n()
const settings = useSettingsStore()
const hour24 = computed(() => settings.state.hour24)

const hourText = ref('')
const minText = ref('')
const pm = ref(false)

function load(v: string) {
  if (!isValidTime(v)) { hourText.value = ''; minText.value = ''; return }
  const h = Number(v.slice(0, 2))
  if (hour24.value) hourText.value = pad2(h)
  else { const p = to12h(h); hourText.value = String(p.hour); pm.value = p.pm }
  minText.value = v.slice(3)
}
load(model.value)
watch(model, (v) => { if (v !== current()) load(v) })

function current(): string {
  if (hourText.value === '' && minText.value === '') return ''
  const hRaw = parseInt(hourText.value, 10)
  const m = minText.value === '' ? 0 : parseInt(minText.value, 10)
  if (Number.isNaN(hRaw) || Number.isNaN(m) || m < 0 || m > 59) return model.value
  const h = hour24.value ? hRaw : from12h(hRaw, pm.value)
  if (h < 0 || h > 23 || (!hour24.value && (hRaw < 1 || hRaw > 12))) return model.value
  return `${pad2(h)}:${pad2(m)}`
}
function commit() { const v = current(); if (v !== model.value) model.value = v }
const digits = (e: Event, set: (v: string) => void) => {
  const el = e.target as HTMLInputElement
  const v = el.value.replace(/\D/g, '').slice(0, 2)
  el.value = v; set(v); commit()
}
function onHour(e: Event) { digits(e, (v) => (hourText.value = v)) }
function onMin(e: Event) { digits(e, (v) => (minText.value = v)) }
function setPm(v: boolean) { pm.value = v; commit() }
function tidy() {
  // On blur: zero-pad. Minutes stay empty (= :00) until typed, so tapping into the field never rewrites it.
  if (minText.value.length === 1) minText.value = pad2(Number(minText.value))
  if (hour24.value && hourText.value.length === 1) hourText.value = pad2(Number(hourText.value))
  commit()
}
const selectAll = (e: Event) => (e.target as HTMLInputElement).select()
function clear() { hourText.value = ''; minText.value = ''; model.value = '' }
const isSet = computed(() => isValidTime(model.value))
const fieldCls = 'h-14 w-[76px] rounded-xl bg-card-deep text-center font-display text-[32px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:bg-ink focus:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
</script>

<template>
  <div class="flex flex-col gap-1.5" role="group" :aria-label="t('planner.time.label')">
    <div class="flex items-center gap-2">
      <label class="flex flex-col gap-1 text-xs text-muted">
        <input :value="hourText" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="--"
          :class="fieldCls" style="font-size: max(16px, 32px)" :aria-label="t('planner.time.hour')" @input="onHour" @focus="selectAll" @blur="tidy">
        <span class="text-center">{{ t('planner.time.hour') }}</span>
      </label>
      <span class="-mt-5 font-display text-[32px] text-ink" aria-hidden="true">:</span>
      <label class="flex flex-col gap-1 text-xs text-muted">
        <input :value="minText" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="--"
          :class="fieldCls" style="font-size: max(16px, 32px)" :aria-label="t('planner.time.minute')" @input="onMin" @focus="selectAll" @blur="tidy">
        <span class="text-center">{{ t('planner.time.minute') }}</span>
      </label>
    </div>
    <div v-if="!hour24 || isSet" class="flex flex-wrap items-center gap-2">
      <div v-if="!hour24" class="flex overflow-hidden rounded-lg border border-line" role="group" :aria-label="t('planner.time.ampm')">
        <button type="button" class="min-h-12 min-w-14 text-sm" :aria-pressed="!pm" :class="!pm ? 'bg-card-deep text-ink' : 'bg-bg text-muted'" @click="setPm(false)">{{ t('planner.time.am') }}</button>
        <button type="button" class="min-h-12 min-w-14 text-sm" :aria-pressed="pm" :class="pm ? 'bg-card-deep text-ink' : 'bg-bg text-muted'" @click="setPm(true)">{{ t('planner.time.pm') }}</button>
      </div>
      <button v-if="isSet" type="button" class="ml-auto flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-lg px-2 text-sm underline underline-offset-4" @click="clear">
        <PhClockCountdown :size="20" aria-hidden="true" /> {{ t('planner.time.clear') }}
      </button>
    </div>
  </div>
</template>
