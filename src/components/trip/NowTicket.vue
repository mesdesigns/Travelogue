<script setup lang="ts">
import { computed } from 'vue'
import { PhBed } from '@phosphor-icons/vue'
import type { Activity, Trip } from '@/types'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import SlimTripRow from './SlimTripRow.vue'
import NextUp from './NextUp.vue'

// The running trip's ticket on Home. With something left today it grows one row below the trip's own: how soon under the
// stub, the name, and Directions under the accommodation button. Otherwise it is the ordinary slim ticket.
const props = defineProps<{
  trip: Pick<Trip, 'code' | 'colorIndex' | 'color' | 'destination'>; title: string; subtitle: string; label: string
  accommodationUrl?: string | null; accommodationLabel: string; next?: Activity; now: string
}>()
defineEmits<{ open: [] }>()
const bg = computed(() => tripColor(props.trip))
const fg = computed(() => onColor(bg.value))
</script>

<template>
  <div class="relative flex">
    <div v-if="next" class="next-wrap block w-full drop-shadow-[0_2px_3px_rgba(43,36,29,0.12)]">
      <div class="ticket punched next-ticket relative overflow-hidden rounded-3xl bg-card">
        <div class="relative flex h-[84px] items-stretch">
          <button type="button" :aria-label="label" class="state flex min-w-0 flex-1 items-stretch text-left outline-offset-[-4px] focus-visible:outline-2 focus-visible:outline-ink" @click="$emit('open')">
            <span class="stub relative flex shrink-0 flex-col items-center justify-center gap-1 px-2 text-center" :style="{ background: bg, color: fg }">
              <span class="text-2xl font-extrabold leading-none" style="font-variation-settings: 'opsz' 96, 'wdth' 100">{{ trip.code }}</span>
              <span class="text-xs leading-tight">{{ subtitle }}</span>
            </span>
            <span class="flex min-w-0 flex-1 items-center py-2 pl-5" :class="accommodationUrl ? 'pr-16' : 'pr-3'"><span class="text-lg leading-tight text-ink">{{ title }}</span></span>
          </button>
          <a
            v-if="accommodationUrl" :href="accommodationUrl" target="_blank" rel="noopener noreferrer" :aria-label="accommodationLabel" data-testid="accommodation-link"
            class="state absolute inset-y-0 right-3 my-auto flex size-11 items-center justify-center rounded-full bg-card-deep text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
          ><PhBed :size="22" aria-hidden="true" /></a>
        </div>
        <NextUp :activity="next" :destination="trip.destination" :now="now" :stub="bg" :ink="fg" joined />
        <!-- one perforation from top to bottom: the trip and what is next are the same ticket -->
        <span class="pointer-events-none absolute inset-y-3 left-[var(--x)] border-l-2 border-dashed" :style="{ borderColor: fg === '#ffffff' ? '#ffffff80' : '#2b241d59' }" aria-hidden="true" />
      </div>
    </div>
    <SlimTripRow
      v-else class="w-full" :trip="trip" :title="title" :subtitle="subtitle" :label="label"
      :accommodation-url="accommodationUrl" :accommodation-label="accommodationLabel" @open="$emit('open')"
    />
  </div>
</template>

<style scoped>
/* both rows share the stub width (--x, also where the notches are punched); very narrow screens give the name more room */
.next-wrap { container-type: inline-size; }
.next-ticket { --x: 124px; }
.stub { width: var(--x); }
@container (max-width: 300px) { .next-ticket { --x: 96px; } }
</style>
