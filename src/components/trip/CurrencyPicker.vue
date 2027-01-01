<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCaretDown, PhCheck, PhMagnifyingGlass } from '@phosphor-icons/vue'
import { CURRENCIES, currencyForDestination } from '@/utils/money'
import { foldName } from '@/utils/places'
import { scrollBehavior } from '@/utils/motion'

// The app's own currency dropdown (no system pickers): a field that opens a searchable list under the price row.
// `suggested` (where the trip goes) leads the list. Search takes a code, a currency name, or a country or city.
const model = defineModel<string>({ required: true })
const props = defineProps<{ suggested: string }>()
const open = defineModel<boolean>('open', { default: false })
const { t, locale } = useI18n()
const id = useId()

const names = computed(() => new Intl.DisplayNames(locale.value, { type: 'currency' }))
const nameOf = (code: string) => names.value.of(code) ?? code
const symbolOf = (code: string) => new Intl.NumberFormat(locale.value, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? code

const query = ref('')
const all = computed(() => [...new Set([props.suggested, model.value, ...CURRENCIES])])
const matches = computed(() => {
  const q = foldName(query.value)
  if (!q) return all.value
  const place = currencyForDestination(query.value)
  const found = all.value.filter((c) => foldName(`${c} ${nameOf(c)}`).includes(q))
  return place ? [place, ...found.filter((c) => c !== place)] : found
})

const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const search = ref<HTMLInputElement | null>(null)
async function toggle() {
  open.value = !open.value
  if (!open.value) return
  query.value = ''
  await nextTick()
  panel.value?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  // a phone would throw its keyboard over the list: there you tap the search field yourself
  if (matchMedia('(pointer: fine)').matches) search.value?.focus({ preventScroll: true })
}
function close() { open.value = false; trigger.value?.focus() }
function pick(code: string) { model.value = code; close() }
/** Up and down walk from the search field through the rows and back. */
function step(e: KeyboardEvent, by: 1 | -1) {
  const items = [search.value, ...(panel.value?.querySelectorAll<HTMLElement>('li button') ?? [])].filter(Boolean) as HTMLElement[]
  items[Math.max(0, Math.min(items.length - 1, items.indexOf(e.target as HTMLElement) + by))]?.focus()
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- the price field sits in the slot, so the list can open across the full width below both -->
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1"><slot /></div>
      <div class="flex w-[42%] shrink-0 flex-col gap-1.5">
        <span :id="`${id}-label`" class="text-sm text-muted">{{ t('planner.sheet.currencyLabel') }}</span>
        <button
          ref="trigger" type="button" data-testid="currency" :data-value="model" :aria-expanded="open" :aria-labelledby="`${id}-label ${id}-value`"
          class="press flex h-[50px] w-full items-center justify-between gap-2 rounded-[10px] border bg-card px-2.5 text-left text-base text-stamp outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
          :class="open ? 'border-accent' : 'border-line'" @click="toggle" @keydown.esc="open && ($event.preventDefault(), $event.stopPropagation(), close())"
        >
          <span :id="`${id}-value`" class="truncate">{{ symbolOf(model) === model ? model : `${symbolOf(model)}  ${model}` }}</span>
          <PhCaretDown :size="16" class="shrink-0 text-muted transition-transform duration-200 ease-spring" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="open" ref="panel" class="rounded-2xl bg-card p-2 shadow-[inset_0_0_0_1px_var(--color-line)]" role="group" :aria-label="t('planner.sheet.currencyLabel')" data-testid="currency-list" @keydown.esc.stop.prevent="close" @keydown.down.prevent="step($event, 1)" @keydown.up.prevent="step($event, -1)">
      <label class="flex h-11 items-center gap-2 rounded-xl bg-bg px-3 text-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
        <PhMagnifyingGlass :size="18" class="shrink-0" aria-hidden="true" />
        <span class="sr-only">{{ t('planner.sheet.currencySearch') }}</span>
        <input
          ref="search" v-model="query" type="text" autocomplete="off" :spellcheck="false" enterkeyhint="done" :placeholder="t('planner.sheet.currencySearch')"
          class="h-full min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted" style="font-size: max(16px, 1rem); outline: none"
          @keydown.enter.prevent="matches[0] && pick(matches[0])"
        >
      </label>
      <ul class="thin-scroll mt-1 max-h-60 overflow-y-auto">
        <li v-for="code in matches" :key="code">
          <button
            type="button" :aria-pressed="code === model" :aria-label="`${code}, ${nameOf(code)}`"
            class="state flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ink" @click="pick(code)"
          >
            <span class="flex w-9 shrink-0 justify-center text-sm text-muted" aria-hidden="true">{{ symbolOf(code) === code ? '·' : symbolOf(code) }}</span>
            <span class="min-w-0 flex-1 truncate text-base text-ink">{{ nameOf(code) }}</span>
            <span class="shrink-0 text-sm tabular-nums text-muted">{{ code }}</span>
            <span class="flex w-5 shrink-0 justify-center text-ink" aria-hidden="true"><PhCheck v-if="code === model" :size="18" weight="bold" /></span>
          </button>
        </li>
      </ul>
      <p v-if="!matches.length" role="status" class="px-2 py-3 text-sm text-muted">{{ t('planner.sheet.currencyNone') }}</p>
    </div>
  </div>
</template>
