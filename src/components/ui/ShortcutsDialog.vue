<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhX } from '@phosphor-icons/vue'
// Desktop: the list of keyboard shortcuts. Same behavior as ConfirmDialog (focus moves in and back, Esc / backdrop closes, Tab stays inside).
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
let opener: HTMLElement | null = null
let pressStartedInside = false
const onBackdropDown = (e: PointerEvent) => { pressStartedInside = e.target !== e.currentTarget }
function onBackdropClick() { const inside = pressStartedInside; pressStartedInside = false; if (!inside) emit('close') }
watch(() => props.open, async (o) => {
  if (o) { opener = document.activeElement as HTMLElement; await nextTick(); closeBtn.value?.focus() }
  else opener?.focus?.()
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' || e.key === '?') { e.stopPropagation(); e.preventDefault(); emit('close'); return }
  if (e.key === 'Tab') { e.preventDefault(); closeBtn.value?.focus() } // the only control is the close button
}
const groups = [
  { key: 'go', rows: [['1', 'today'], ['2', 'planner'], ['3', 'stamps'], ['[', 'prevTrip'], [']', 'nextTrip'], ['H', 'home'], [',', 'settings']] },
  { key: 'do', rows: [['N', 'new'], ['?', 'help']] },
] as const
</script>

<template>
  <Teleport to="body">
    <Transition enter-active-class="transition duration-[260ms] ease-emphasized-decelerate" enter-from-class="opacity-0" leave-active-class="transition duration-[180ms] ease-emphasized-accelerate" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-[80] flex items-center justify-center bg-ink/40 p-6" @pointerdown="onBackdropDown" @click.self="onBackdropClick" @keydown="onKey">
        <div ref="panel" role="dialog" aria-modal="true" :aria-label="t('shell.shortcuts.title')" data-testid="shortcuts-dialog" class="dialog-in flex w-full max-w-[420px] flex-col gap-4 rounded-3xl bg-bg p-6 shadow-2xl">
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-display text-2xl text-ink">{{ t('shell.shortcuts.title') }}</h2>
            <button ref="closeBtn" type="button" class="press flex size-11 items-center justify-center rounded-full bg-card-deep/60 text-ink outline-offset-2 hover:bg-card-deep focus-visible:outline-2 focus-visible:outline-ink" :aria-label="t('common.close')" @click="emit('close')"><PhX :size="20" aria-hidden="true" /></button>
          </div>
          <section v-for="g in groups" :key="g.key" :aria-label="t(`shell.shortcuts.${g.key}`)">
            <h3 class="pb-1 text-sm font-medium text-muted">{{ t(`shell.shortcuts.${g.key}`) }}</h3>
            <dl>
              <div v-for="([k, name], i) in g.rows" :key="name" class="key-row flex min-h-11 items-center justify-between gap-4 border-b border-line last:border-0" :style="{ '--i': i }">
                <dt class="text-base text-ink">{{ t(`shell.shortcuts.${name}`) }}</dt>
                <dd><kbd class="keycap">{{ k }}</kbd></dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
