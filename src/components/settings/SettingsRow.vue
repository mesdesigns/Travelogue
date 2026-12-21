<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { PhCaretRight } from '@phosphor-icons/vue'
// Figma: settings-menu-item and settings-value-row (Tone=Default|Danger): icon, label, optional value, caret.
// Renders a link when `to` is given, otherwise a button (or a plain div with tag="div").
const props = withDefaults(defineProps<{
  to?: RouteLocationRaw
  tag?: 'button' | 'div'
  tone?: 'default' | 'danger'
  value?: string
  caret?: boolean
  description?: string
  expanded?: boolean
}>(), { tag: 'button', tone: 'default', caret: true, expanded: undefined })
const is = computed(() => (props.to ? RouterLink : props.tag))
const interactive = computed(() => props.tag !== 'div' || !!props.to)
</script>

<template>
  <component
    :is="is"
    :to="to"
    :type="!to && tag === 'button' ? 'button' : undefined"
    :aria-expanded="expanded === undefined ? undefined : expanded"
    class="flex min-h-[66px] w-full items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 text-left outline-offset-[-2px]"
    :class="['settings-row', interactive && 'state nudge-icon cursor-pointer', tone === 'danger' ? 'text-danger' : 'text-ink']"
  >
    <span v-if="$slots.icon" class="row-icon flex size-6 shrink-0 items-center justify-center" aria-hidden="true"><slot name="icon" /></span>
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="text-base font-medium"><slot /></span>
      <span v-if="description" class="text-xs font-medium text-muted">{{ description }}</span>
    </span>
    <span v-if="value" class="shrink-0 text-sm font-normal text-muted">{{ value }}</span>
    <slot name="trailing" />
    <PhCaretRight v-if="caret && interactive" :size="24" class="nudge nudge-next shrink-0" aria-hidden="true" />
  </component>
</template>
