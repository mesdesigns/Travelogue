<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhPlus } from '@phosphor-icons/vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import CategoryChips from './CategoryChips.vue'
import { useIdeaForm } from '@/composables/useIdeaForm'
import type { Category, Idea } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'
import { DEFAULT_PERIOD_TIME, resolveDrop, type Period } from '@/utils/planner'

// "+" on a part of the day. Type something new or tap a saved idea; it lands right there.
const props = defineProps<{ open: boolean; date: string; dayLabel: string; period: Period; ideas: Idea[] }>()
const emit = defineEmits<{ close: []; add: [title: string, category: Category, time?: string]; pick: [idea: Idea]; details: [] }>()
const { t } = useI18n()
const periodName = computed(() => t(`planner.period.${props.period}`))
const title = computed(() => t('days.slot.addTo', { period: periodName.value }))
const defaultTime = computed(() => DEFAULT_PERIOD_TIME[props.period])
const hint = computed(() => (defaultTime.value ? t('days.slot.defaultTime', { time: defaultTime.value }) : t('days.slot.noTime')))
const timeFor = (i: Idea) => resolveDrop({ date: props.date, time: i.time }, props.date, props.period).time

const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((name, c, time) => emit('add', name, c, time ?? defaultTime.value))
watch(() => props.open, (o) => { if (o) text.value = '' })
</script>

<template>
  <BottomSheet :open="open" :title="title" @close="emit('close')">
    <div class="flex flex-col gap-4 pb-2">
      <div>
        <h2 class="font-display text-[1.75rem] leading-none text-ink">{{ title }}</h2>
        <p class="mt-2 text-sm text-muted">{{ dayLabel }} · {{ hint }}</p>
      </div>
      <form class="flex items-end gap-2" novalidate @submit.prevent="submit()">
        <label class="min-w-0 flex-1">
          <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
          <input
            ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" :placeholder="t('planner.drawer.placeholder')"
            class="h-12 w-full rounded-[10px] border border-card-deep bg-card px-3 text-ink outline-none placeholder:text-[#7d746a] focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            style="font-size: max(16px, 1rem)"
          >
        </label>
        <button type="submit" :aria-label="t('planner.sheet.add')" class="press flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-ink text-on-accent"><PhPlus :size="24" aria-hidden="true" /></button>
      </form>
      <p v-if="changed" class="-my-2 text-xs text-muted" role="status">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
      <CategoryChips :model-value="finalCategory" icon-only @update:model-value="pick" />

      <section v-if="ideas.length" class="flex flex-col gap-2" :aria-label="t('planner.drawer.list')">
        <h3 class="text-sm text-muted">{{ t('days.slot.ideas') }}</h3>
        <ul class="flex flex-col gap-2">
          <li v-for="i in ideas" :key="i.id">
            <button type="button" class="press flex min-h-14 w-full items-center gap-3 rounded-xl bg-card px-3 py-2 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="emit('pick', i)">
              <span class="h-8 w-1 shrink-0 rounded-full" :style="{ background: CATEGORY_COLORS[i.category] }" aria-hidden="true" />
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="truncate text-base leading-tight text-ink">{{ i.title }}</span>
                <span class="truncate text-sm leading-tight text-muted">{{ t(`planner.categories.${i.category}`) }}</span>
              </span>
              <span v-if="timeFor(i)" class="shrink-0 rounded-full bg-card-deep px-2.5 py-1 text-sm tabular-nums text-ink">{{ timeFor(i) }}</span>
              <PhPlus :size="20" class="shrink-0 text-ink" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <button type="button" class="min-h-12 self-center px-3 text-base text-ink underline underline-offset-4" @click="emit('details')">{{ t('days.slot.details') }}</button>
    </div>
  </BottomSheet>
</template>
