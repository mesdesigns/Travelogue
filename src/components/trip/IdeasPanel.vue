<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhCalendarPlus, PhLightbulb, PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import CategoryChips from './CategoryChips.vue'
import { useIdeaForm } from '@/composables/useIdeaForm'

// Wide screens: the idea drawer's content as a permanent pane next to the days, so ideas are always one drag away.
// It is also the drop spot for turning an activity back into an idea (data-drop-ideas).
// `accepting` = an activity is being dragged somewhere (the panel shows it can take it); `over` = it is right above the panel.
defineProps<{ ideas: Idea[]; draggingId?: string; over?: boolean; accepting?: boolean; dayLabel?: string }>()
const emit = defineEmits<{ add: [title: string, category: Category, time?: string]; 'add-activity': [title: string, category: Category, time?: string]; 'open-idea': [id: string] }>()
const { t } = useI18n()
const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time), (title, c, time) => emit('add-activity', title, c, time))
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <section
    data-drop-ideas data-testid="ideas-panel" :aria-label="t('planner.panel.title')"
    class="relative isolate flex flex-col gap-4 overflow-hidden rounded-3xl bg-ink px-5 pb-5 pt-5 shadow-lg transition-[box-shadow,scale] duration-300 ease-spring"
    :class="over ? 'scale-[1.015] shadow-2xl' : ''"
  >
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-2.5">
        <h2 class="font-display text-[1.875rem] leading-none text-on-accent">{{ t('planner.panel.title') }}</h2>
        <span v-if="ideas.length" class="rounded-full bg-on-accent/15 px-2.5 py-0.5 text-sm tabular-nums text-on-accent" data-testid="ideas-count">{{ ideas.length }}</span>
      </div>
      <p class="text-sm text-on-dark-muted">{{ t('planner.panel.hint') }}</p>
    </div>
    <form class="flex items-end gap-2" novalidate @submit.prevent="submit()">
      <label class="min-w-0 flex-1">
        <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
        <input
          ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
          :placeholder="t('planner.drawer.placeholder')"
          class="h-12 w-full rounded-xl border border-bg bg-bg px-3 text-ink outline-none transition-colors placeholder:text-outline focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
          style="font-size: max(16px, 1rem)"
        >
      </label>
      <button type="submit" :aria-label="t('planner.drawer.add')" class="press flex size-12 shrink-0 items-center justify-center rounded-xl bg-outline text-ink">
        <PhPlus :size="24" aria-hidden="true" />
      </button>
    </form>
    <button type="button" class="press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-on-accent px-4 text-base font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-on-accent" data-testid="add-to-day" @click="submit(true)">
              <PhCalendarPlus :size="22" aria-hidden="true" />{{ t('planner.drawer.addToDay', { day: dayLabel }) }}
            </button>
    <p v-if="changed" class="-my-2 text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
    <CategoryChips :model-value="finalCategory" dark icon-only @update:model-value="pick" />
    <!-- one idea per line; a long list scrolls inside the panel instead of pushing the to-dos away -->
    <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="thin-scroll -mr-2 flex max-h-[min(360px,38vh)] flex-col gap-2 overflow-y-auto pr-2">
      <li v-for="idea in ideas" :key="idea.id"><IdeaCard row :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
    </ul>
    <p v-else class="rounded-xl border border-dashed border-outline px-4 py-5 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>

    <!-- While an activity is being dragged the panel shows a dotted outline; right above it, it says what a drop does. -->
    <span class="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-200" :class="accepting ? 'opacity-60' : 'opacity-0'" aria-hidden="true">
      <span class="dashed-frame block size-full rounded-3xl [--frame-color:var(--color-on-accent)] [--frame-inset:8px] [--frame-radius:20px]" />
    </span>
    <span
      class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-3 rounded-3xl bg-ink/92 text-lg text-on-accent transition-opacity duration-200 ease-emphasized"
      :class="over ? 'opacity-100' : 'opacity-0'" aria-hidden="true" data-testid="ideas-drop-hint"
    ><PhLightbulb :size="28" />{{ t('planner.drag.toIdeas') }}</span>
  </section>
</template>
