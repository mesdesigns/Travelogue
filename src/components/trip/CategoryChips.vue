<script setup lang="ts">
import { haptic } from '@/utils/haptics'
import { useI18n } from 'vue-i18n'
import { CATEGORIES, type Category } from '@/types'
import { CATEGORY_COLORS } from '@/utils/categories'
import CategoryIcon from './CategoryIcon.vue'

// Category choice chips (radio group). `dark` is the variant used on the dark ideas drawer.
const model = defineModel<Category>({ required: true })
defineProps<{ dark?: boolean; wrap?: boolean }>()
const { t } = useI18n()

const order = CATEGORIES
function onKey(e: KeyboardEvent) {
  const i = order.indexOf(model.value)
  const next = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!next) return
  e.preventDefault()
  model.value = order[(i + next + order.length) % order.length]
  ;((e.currentTarget as HTMLElement).querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus()
}
</script>

<template>
  <div role="radiogroup" :aria-label="t('planner.categoryLabel')" class="flex gap-2 thin-scroll" :class="wrap ? 'flex-wrap' : 'overflow-x-auto pb-1'" @keydown="onKey">
    <button
      v-for="c in CATEGORIES" :key="c" type="button" role="radio" :aria-checked="model === c" :tabindex="model === c ? 0 : -1"
      class="press pop-selected flex min-h-12 shrink-0 items-center gap-1.5 rounded-full text-sm"
      :class="[
        wrap ? 'px-2.5' : 'px-3',
        model === c ? (dark ? 'bg-on-accent text-ink' : 'bg-ink text-on-accent') : (dark ? 'bg-[#3d3730] text-on-accent' : 'bg-card-deep text-ink'),
      ]"
      @click="model = c; haptic('select')"
    >
      <span v-if="!wrap" class="size-2.5 rounded-full" :style="{ background: CATEGORY_COLORS[c] }" aria-hidden="true" />
      <CategoryIcon :category="c" :size="18" />
      {{ t(`planner.categories.${c}`) }}
    </button>
  </div>
</template>
