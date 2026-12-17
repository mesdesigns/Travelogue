<script setup lang="ts">
import { ref } from 'vue'
import { haptic } from '@/utils/haptics'
import { useI18n } from 'vue-i18n'
import { PhCheck } from '@phosphor-icons/vue'
import { TRIP_COLORS } from '@/types'

// Figma: trip-color-swatches. Radio group with roving tabindex and arrow-key navigation.
const model = defineModel<number>({ required: true })
const { t } = useI18n()
const refs = ref<HTMLElement[]>([])

function move(delta: number) {
  const n = TRIP_COLORS.length
  const next = (model.value + delta + n) % n
  model.value = next
  refs.value[next]?.focus()
}
function onKey(e: KeyboardEvent) {
  const map: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
  if (e.key in map) { e.preventDefault(); move(map[e.key]) }
}
</script>

<template>
  <div role="radiogroup" :aria-label="t('trips.color')" class="mx-auto grid w-full max-w-[288px] grid-cols-4 gap-2" @keydown="onKey">
    <button
      v-for="(c, i) in TRIP_COLORS"
      :key="c"
      :ref="(el) => { if (el) refs[i] = el as HTMLElement }"
      type="button"
      role="radio"
      :aria-checked="model === i"
      :aria-label="t(`trips.colors[${i}]`)"
      :tabindex="model === i ? 0 : -1"
      class="press pop-selected relative flex aspect-square w-full items-center justify-center rounded-full"
      :style="{ background: c }"
      @click="model = i; haptic('select')"
    >
      <PhCheck v-if="model === i" :size="40" weight="regular" class="check-in text-white" aria-hidden="true" />
      <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_-8px_10px_#0000002b]" />
    </button>
  </div>
</template>
