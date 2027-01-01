<script setup lang="ts">
import { useId } from 'vue'
// Figma: text-field (Default | Focus). Focus ring is the real :focus-within state.
const model = defineModel<string>({ default: '' })
const props = defineProps<{
  label: string
  placeholder?: string
  type?: string
  autocomplete?: string
  inputmode?: 'text' | 'url' | 'email' | 'numeric' | 'decimal' | 'search'
  maxlength?: number
  invalid?: boolean
  error?: string
  hideLabel?: boolean
  // Dark variant used on the onboarding screens (Figma field/* tokens on the dark stamp background)
  tone?: 'light' | 'dark'
  disabled?: boolean
  required?: boolean
  name?: string
  autocapitalize?: string
  spellcheck?: boolean
  enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
}>()
const id = useId()
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <label :for="id" :class="hideLabel ? 'sr-only' : tone === 'dark' ? 'text-sm text-on-dark' : 'text-sm text-muted'">{{ label }}</label>
    <div
      class="relative border transition-colors"
      :class="[
        tone === 'dark' ? 'rounded-[14px] border-[1.4px] border-scrollbar bg-muted' : 'rounded-[10px] bg-card focus-within:bg-white',
        tone !== 'dark' && (props.invalid ? 'border-danger' : 'border-line'),
      ]"
    >
      <input
        :id="id"
        v-model="model"
        :type="type ?? 'text'"
        :placeholder="placeholder"
        :autocomplete="autocomplete ?? 'off'"
        :inputmode="inputmode"
        :maxlength="maxlength"
        :name="name"
        :disabled="disabled"
        :aria-required="required || undefined"
        :autocapitalize="autocapitalize"
        :spellcheck="spellcheck"
        :enterkeyhint="enterkeyhint"
        :aria-invalid="props.invalid || undefined"
        :aria-describedby="error ? `${id}-err` : undefined"
        class="peer w-full bg-transparent outline-none"
        :class="tone === 'dark'
          ? 'h-[56px] min-h-[48px] rounded-[14px] p-[14px] text-on-dark placeholder:text-line disabled:cursor-not-allowed'
          : 'h-12 min-h-12 rounded-[10px] px-2.5 py-3 text-base text-stamp placeholder:text-outline sm:text-sm'"
        :style="{ fontSize: tone === 'dark' ? 'max(17px, 1.0625rem)' : 'max(16px, 1rem)' }"
      />
      <!-- 16px minimum avoids iOS Safari zooming the page on focus -->
      <span aria-hidden="true" class="pointer-events-none absolute opacity-0 peer-focus:opacity-100"
        :class="tone === 'dark' ? '-inset-[4px] rounded-[18px] border-2 border-on-accent' : '-inset-[3px] rounded-[13px] border-[1.5px] border-accent'" />
    </div>
    <p v-if="error" :id="`${id}-err`" role="alert" class="text-xs" :class="tone === 'dark' ? 'text-[#ff9d94]' : 'text-danger'">{{ error }}</p>
  </div>
</template>
