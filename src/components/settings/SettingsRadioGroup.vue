<script setup lang="ts" generic="T extends string">
import { useId } from 'vue'
// Figma: settings-radio-group/* and settings-radio-row. Native radio inputs inside a radiogroup, so arrow keys,
// Home/End, roving focus and screen-reader announcements are the platform's own.
defineProps<{ label: string; options: { value: T; label: string }[] }>()
const model = defineModel<T>({ required: true })
const name = useId()
</script>

<template>
  <div role="radiogroup" :aria-label="label" class="flex w-full flex-col">
    <label
      v-for="o in options" :key="o.value"
      class="relative flex min-h-[66px] w-full cursor-pointer items-center gap-3 border-b border-accent bg-bg px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink"
    >
      <input v-model="model" type="radio" :name="name" :value="o.value" class="peer sr-only" />
      <span class="min-w-0 flex-1 text-base font-medium text-ink">{{ o.label }}</span>
      <span class="flex size-12 shrink-0 items-center justify-center" aria-hidden="true">
        <span class="flex size-5 items-center justify-center rounded-full border-2" :class="model === o.value ? 'border-accent' : 'border-muted'">
          <span class="size-2.5 rounded-full bg-accent transition-transform duration-100" :class="model === o.value ? 'scale-100' : 'scale-0'" />
        </span>
      </span>
    </label>
  </div>
</template>
