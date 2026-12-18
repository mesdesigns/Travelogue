<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PhPlus } from '@phosphor-icons/vue'
import type { Category, Idea } from '@/types'
import IdeaCard from './IdeaCard.vue'
import CategoryChips from './CategoryChips.vue'
import { useIdeaForm } from '@/composables/useIdeaForm'

// Wide screens: the idea drawer's content as a permanent pane next to the days, so ideas are always one drag away.
// It is also the drop spot for turning an activity back into an idea (data-drop-ideas).
defineProps<{ ideas: Idea[]; draggingId?: string; over?: boolean }>()
const emit = defineEmits<{ add: [title: string, category: Category, time?: string]; 'open-idea': [id: string] }>()
const { t } = useI18n()
const { text, input, finalCategory, changed, preview, pick, submit } = useIdeaForm((title, c, time) => emit('add', title, c, time))
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <section
    data-drop-ideas data-testid="ideas-panel" :aria-label="t('planner.panel.title')"
    class="flex flex-col gap-3 rounded-2xl bg-ink px-6 pb-6 pt-5 shadow-lg transition-[box-shadow,outline-color] duration-200"
    :class="over ? 'outline outline-2 outline-offset-2 outline-ink' : ''"
  >
    <div class="flex items-baseline justify-between gap-2 pb-1">
      <h2 class="font-display text-[1.875rem] leading-none text-on-accent">{{ t('planner.panel.title') }}</h2>
      <p class="text-xs text-on-dark-muted">{{ t('planner.panel.hint') }}</p>
    </div>
    <form class="flex items-end gap-2" novalidate @submit.prevent="submit">
      <label class="min-w-0 flex-1">
        <span class="sr-only">{{ t('planner.drawer.fieldLabel') }}</span>
        <input
          ref="input" v-model="text" type="text" maxlength="80" autocomplete="off" enterkeyhint="done"
          :placeholder="t('planner.drawer.placeholder')"
          class="h-12 w-full rounded-[10px] border border-bg bg-bg px-2.5 text-ink outline-none placeholder:text-outline focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-accent"
          style="font-size: max(16px, 1rem)"
        >
      </label>
      <button type="submit" :aria-label="t('planner.drawer.add')" class="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-outline text-ink transition-colors active:bg-[#b3aaa0]">
        <PhPlus :size="24" aria-hidden="true" />
      </button>
    </form>
    <p v-if="changed" class="-my-1 text-xs text-on-dark-muted" role="status" aria-live="polite" data-testid="idea-preview">{{ t('planner.drawer.preview', { idea: preview }) }}</p>
    <CategoryChips :model-value="finalCategory" dark icon-only @update:model-value="pick" />
    <ul v-if="ideas.length" :aria-label="t('planner.drawer.list')" class="flex flex-wrap gap-[7px] rounded-lg bg-outline p-[3px]">
      <li v-for="idea in ideas" :key="idea.id" class="contents"><IdeaCard :idea="idea" :dragging="draggingId === idea.id" @click="emit('open-idea', idea.id)" /></li>
    </ul>
    <p v-else class="rounded-lg border border-dashed border-outline px-3 py-4 text-sm text-on-dark">{{ t('planner.drawer.empty') }}</p>
  </section>
</template>
