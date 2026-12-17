<script setup lang="ts">
import { computed } from 'vue'
import { PhCalendarCheck, PhMapTrifold, PhStamp, PhPlus, PhLightbulb, PhSealCheck } from '@phosphor-icons/vue'
import { useI18n } from 'vue-i18n'
import { tripColor } from '@/utils/tripColor'
import { onColor } from '@/utils/brand'
import { haptic } from '@/utils/haptics'

// Figma: bottom-navbar (Active=Today|Planner|Stamps). Dark pill with sliding indicator + a trip-coloured
// squircle action button ("+" on Today/Stamps, lightbulb on Planner = open ideas drawer).
const props = defineProps<{ tripId: string; active: 'today' | 'planner' | 'stamps'; colorIndex: number; color?: string }>()
const emit = defineEmits<{ action: [] }>()
const { t } = useI18n()

const tabs = computed(() => [
  { key: 'today', to: { name: 'today', params: { id: props.tripId } }, icon: PhCalendarCheck, label: t('nav.today') },
  { key: 'planner', to: { name: 'planner', params: { id: props.tripId } }, icon: PhMapTrifold, label: t('nav.planner') },
  { key: 'stamps', to: { name: 'stamps', params: { id: props.tripId } }, icon: PhStamp, label: t('nav.stamps') },
] as const)
// The round button changes meaning per tab: Today = add an activity, Planner = ideas drawer, Stamps = stamp the next activity
const actionLabel = computed(() => (props.active === 'planner' ? t('nav.ideas') : props.active === 'stamps' ? t('nav.stampNext') : t('nav.add')))
const index = computed(() => tabs.value.findIndex((x) => x.key === props.active))
</script>

<template>
  <nav :aria-label="t('nav.label')" class="flex h-[70px] items-center gap-2.5">
    <div class="relative h-[70px] flex-1 rounded-full bg-ink p-2">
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
            class="press flex h-full min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold"
            :class="tab.key === active ? 'text-ink' : 'text-chip'"
          >
            <component :is="tab.icon" :size="24" :weight="'regular'" aria-hidden="true" />
            {{ tab.label }}
          </RouterLink>
        </li>
      </ul>
    </div>
    <button
      type="button"
      data-drawer-ignore
      :aria-label="actionLabel"
      class="flex size-[70px] shrink-0 items-center justify-center rounded-[24px] press"
      :style="{ background: tripColor(props), color: onColor(tripColor(props)) }"
      @click="haptic('tick'); emit('action')"
    >
      <PhLightbulb v-if="active === 'planner'" :size="24" aria-hidden="true" />
      <PhSealCheck v-else-if="active === 'stamps'" :size="28" aria-hidden="true" />
      <PhPlus v-else :size="28" aria-hidden="true" />
    </button>
  </nav>
</template>
