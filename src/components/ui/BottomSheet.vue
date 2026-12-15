<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
// Generic modal bottom sheet used for the Figma "drawers" (add-trip, edit-trip, pickers).
// Esc / backdrop closes, focus is trapped and restored, body scroll locked, keyboard-aware (see useKeyboardInset).
const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

const focusable = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.stopPropagation(); emit('close'); return }
  if (e.key !== 'Tab' || !panel.value) return
  const els = [...panel.value.querySelectorAll<HTMLElement>(focusable)].filter((el) => el.offsetParent !== null)
  if (!els.length) return
  const first = els[0], last = els[els.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}

watch(() => props.open, async (o) => {
  if (o) {
    opener = document.activeElement as HTMLElement
    document.body.style.overflow = 'hidden'
    await nextTick()
    panel.value?.focus()
  } else {
    document.body.style.overflow = ''
    opener?.focus?.()
  }
})
onBeforeUnmount(() => { document.body.style.overflow = '' })
</script>

<template>
  <Teleport to="body">
    <Transition enter-active-class="transition duration-200" enter-from-class="opacity-0" leave-active-class="transition duration-150" leave-to-class="opacity-0">
      <div v-if="open" class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" @click.self="emit('close')" @keydown="onKey">
        <div ref="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1"
          class="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-bg px-8 pt-6 shadow-2xl outline-none"
          style="padding-bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--keyboard-inset, 0px))">
          <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
