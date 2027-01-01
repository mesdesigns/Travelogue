<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhNavigationArrow } from '@phosphor-icons/vue'
import type { Activity } from '@/types'
import { directionsUrl } from '@/utils/directions'
import { minutesUntil } from '@/utils/planner'

// What is coming up today: when, how soon, its name, and one tap to get there. It sits on the trip ticket (phone, tablet)
// or on its own card under the trip cover (desktop).
// `stub` and `ink` are the trip color and the text color on it: the stub runs on from the ticket above.
const props = defineProps<{ activity: Activity; destination: string; now: string; stub: string; ink: string; joined?: boolean }>() // joined: under the ticket's top row
const { t } = useI18n()
// only how soon it is: the clock time is on the activity's own line in the day
const soon = computed(() => {
  if (!props.activity.time) return t('days.nextUp.later')
  const left = Math.max(0, minutesUntil(props.activity.time, props.now))
  const h = Math.floor(left / 60), m = left % 60
  return !left ? t('days.nextUp.now') : !h ? t('days.nextUp.minutes', { m }) : !m ? t('days.nextUp.hours', { h }) : t('days.nextUp.hoursMinutes', { h, m })
})
const href = computed(() => directionsUrl(props.activity, props.destination))
</script>

<template>
  <!-- the ticket's next line: how soon on the stub, then the name and one round button; a hairline on each side of the perforation -->
  <div class="relative flex min-h-16 items-stretch" data-testid="next-up" role="group" :aria-label="t('days.next')">
    <p class="next-stub relative flex shrink-0 flex-col items-center justify-center px-2 py-2 text-center tabular-nums" :style="{ background: stub, color: ink }">
      <span v-if="joined" class="absolute inset-x-4 top-0 h-px bg-current opacity-30" aria-hidden="true" />
      <span class="text-base font-semibold leading-tight">{{ soon }}</span>
      <span class="pointer-events-none absolute inset-0 shadow-[inset_0_-12px_16px_-8px_#00000026]" aria-hidden="true" />
    </p>
    <span v-if="joined" class="next-rule absolute right-4 top-0 h-px bg-line" aria-hidden="true" />
    <p class="flex min-w-0 flex-1 items-center py-2 pl-5 pr-3"><span class="line-clamp-2 break-words text-lg leading-tight text-ink">{{ activity.title }}</span></p>
    <a
      :href="href" target="_blank" rel="noopener noreferrer" :aria-label="t('days.nextUp.directionsLabel', { title: activity.title })"
      class="press mr-3 flex size-11 shrink-0 items-center justify-center self-center rounded-full bg-ink text-on-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
    ><PhNavigationArrow :size="20" weight="fill" aria-hidden="true" /></a>
  </div>
</template>

<style scoped>
.next-stub { width: var(--x, 124px); }
.next-rule { left: calc(var(--x, 124px) + 1.25rem); }
</style>
