<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TravelMap from './TravelMap.vue'
import BookshelfPage from './BookshelfPage.vue'
import CategoryMixPage from './CategoryMixPage.vue'
import { haptic } from '@/utils/haptics'
import { prefersReducedMotion } from '@/utils/motion'
import { useSettingsStore } from '@/stores/settings'

// Figma: passport-profile-card. The dark card on top of the You page has three pages you swipe through
// (travel map, bookshelf, what you do). Dots below show where you are and are real buttons for mouse and keyboard.
defineProps<{ rounded: 'all' | 'top' }>()
const { t } = useI18n()
const settings = useSettingsStore()
const scroller = ref<HTMLElement | null>(null)
const page = ref(0)
const PAGES = ['map', 'shelf', 'mix'] as const

function onScroll() {
  const el = scroller.value; if (!el) return
  const i = Math.round(el.scrollLeft / el.clientWidth)
  if (i !== page.value) { page.value = i; haptic('select') }
}
function go(i: number) {
  const el = scroller.value; if (!el) return
  const smooth = !(settings.state.reduceMotion || prefersReducedMotion())
  el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
}
let ro: ResizeObserver | undefined
onMounted(() => {
  const el = scroller.value; if (!el) return
  ro = new ResizeObserver(() => { el.scrollLeft = page.value * el.clientWidth }) // keep the page when the width changes
  ro.observe(el)
})
onBeforeUnmount(() => ro?.disconnect())
</script>

<template>
  <section class="flex flex-col overflow-hidden bg-accent text-on-accent" :class="rounded === 'all' ? 'rounded-3xl' : 'rounded-t-3xl'" :aria-label="t('you.card.label')" data-testid="passport-card">
    <div
      ref="scroller"
      class="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      data-testid="passport-pages"
      @scroll.passive="onScroll"
    >
      <div class="flex w-full shrink-0 snap-center snap-always flex-col justify-center" role="group" aria-roledescription="slide" :aria-label="t('you.card.pages.map')" :inert="page !== 0 || undefined">
        <TravelMap bare />
      </div>
      <div class="flex w-full shrink-0 snap-center snap-always flex-col" role="group" aria-roledescription="slide" :aria-label="t('you.card.pages.shelf')" :inert="page !== 1 || undefined">
        <BookshelfPage />
      </div>
      <div class="flex w-full shrink-0 snap-center snap-always flex-col" role="group" aria-roledescription="slide" :aria-label="t('you.card.pages.mix')" :inert="page !== 2 || undefined">
        <CategoryMixPage />
      </div>
    </div>
    <div class="flex items-center justify-center pb-1" role="group" :aria-label="t('you.card.label')">
      <button
        v-for="(p, i) in PAGES" :key="p" type="button"
        class="group flex size-11 items-center justify-center rounded-full outline-offset-0"
        :aria-label="t('you.card.page', { n: i + 1, total: PAGES.length }) + ': ' + t(`you.card.pages.${p}`)"
        :aria-current="page === i ? 'true' : undefined"
        :data-testid="`passport-dot-${p}`"
        @click="go(i)"
      >
        <span class="size-2 rounded-full transition-colors" :class="page === i ? 'bg-on-accent' : 'bg-outline'" />
      </button>
    </div>
  </section>
</template>
