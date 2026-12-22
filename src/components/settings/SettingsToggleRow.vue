<script setup lang="ts">
import { useId } from 'vue'
// Figma: settings-toggle-row (On=False|True) with the M3-style Switch. A real button with role="switch".
defineProps<{ label: string; description?: string; disabled?: boolean }>()
const model = defineModel<boolean>({ default: false })
const labelId = useId()
const descId = useId()
</script>

<template>
  <button
    type="button" role="switch"
    :aria-checked="model" :aria-labelledby="labelId" :aria-describedby="description ? descId : undefined" :disabled="disabled"
    class="state settings-row group flex min-h-[66px] w-full cursor-pointer items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 text-left outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-50"
    @click="model = !model"
  >
    <span v-if="$slots.icon" class="row-icon flex size-6 shrink-0 items-center justify-center" aria-hidden="true"><slot name="icon" /></span>
    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span :id="labelId" class="text-base font-medium text-ink">{{ label }}</span>
      <span v-if="description" :id="descId" class="text-xs font-medium text-muted">{{ description }}</span>
    </span>
    <span
      aria-hidden="true"
      class="relative h-8 w-[52px] shrink-0 rounded-full border-2 transition-colors duration-[250ms]"
      :class="model ? 'border-accent bg-accent' : 'border-ink bg-card-deep'"
    >
      <span
        class="switch-thumb absolute top-1/2 -translate-y-1/2 rounded-full"
        :data-on="model"
        :class="model ? 'left-[20px] size-6 bg-on-danger' : 'left-[5px] size-4 bg-ink'"
      />
    </span>
  </button>
</template>
