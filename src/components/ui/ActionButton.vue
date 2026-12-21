<script setup lang="ts">
// Figma: action-button (Size=Big|Small, State=Default|Tap). "Tap" is the :active state.
withDefaults(defineProps<{ size?: 'big' | 'small'; type?: 'button' | 'submit'; disabled?: boolean; busy?: boolean }>(), {
  size: 'big', type: 'button',
})
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || busy"
    :aria-busy="busy || undefined"
    class="state group flex h-[66px] min-h-[48px] items-center justify-center rounded-xl bg-card p-3 text-ink transition-[background-color,transform] duration-100 active:scale-[0.99] active:bg-card-deep disabled:cursor-not-allowed disabled:opacity-50"
    :class="size === 'big' ? 'w-full' : 'w-[147px] max-w-full'"
  >
    <span
      class="flex items-center justify-center gap-3 group-active:gap-[11px]"
    >
      <span v-if="$slots.icon" class="flex size-6 items-center justify-center group-active:size-[22px]" aria-hidden="true"><slot name="icon" /></span>
      <span class="text-base group-active:text-sm"><slot /></span>
    </span>
  </button>
</template>
