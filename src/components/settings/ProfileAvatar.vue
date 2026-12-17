<script setup lang="ts">
import { computed } from 'vue'
import { AVATAR_SHAPE_PATH, parseAvatar, type Avatar } from '@/utils/avatar'
import { onColor } from '@/utils/brand'
import { GLYPHS } from './avatarIcons'

// Figma: the rounded avatar shape of the settings profile card, with a travel glyph in the colour the person chose.
const props = withDefaults(defineProps<{ avatar?: Partial<Avatar>; size?: number }>(), { size: 94 })
const a = computed(() => parseAvatar(props.avatar))
</script>

<template>
  <span class="relative inline-flex shrink-0 items-center justify-center" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <svg viewBox="0 0 94 94" class="absolute inset-0 size-full" fill="none" xmlns="http://www.w3.org/2000/svg"><path :d="AVATAR_SHAPE_PATH" :fill="a.color" /></svg>
    <component :is="GLYPHS[a.glyph]" :size="Math.round(size * 0.44)" weight="regular" class="relative" :style="{ color: onColor(a.color) }" />
  </span>
</template>
