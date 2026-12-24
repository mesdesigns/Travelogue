<script lang="ts">
let seq = 0
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { AVATAR_SHAPE_PATH, avatarInitial, parseAvatar, type Avatar } from '@/utils/avatar'

// Figma: the rounded avatar shape of the settings profile card. It holds the person's photo; without one it shows the first letter of their name.
// `outline` is a CSS color: a rim along the shape itself (`outlineWidth` px), to set overlapping pictures apart.
const props = withDefaults(defineProps<{ avatar?: Partial<Avatar>; name?: string; size?: number; outline?: string; outlineWidth?: number }>(), { size: 94, outline: undefined, outlineWidth: 1.5 })
const image = computed(() => parseAvatar(props.avatar).image)
const initial = computed(() => avatarInitial(props.name))
const clipId = `avatar-clip-${++seq}`
</script>

<template>
  <span class="relative inline-flex shrink-0 items-center justify-center" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <svg viewBox="0 0 94 94" class="absolute inset-0 size-full overflow-visible" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Under the picture, so only the outer half of the stroke shows: hence twice the width, in viewBox units. -->
      <path v-if="outline" :d="AVATAR_SHAPE_PATH" :style="{ stroke: outline, fill: outline }" :stroke-width="(outlineWidth * 2 * 94) / size" stroke-linejoin="round" data-testid="avatar-outline" />
      <template v-if="image">
        <defs><clipPath :id="clipId"><path :d="AVATAR_SHAPE_PATH" /></clipPath></defs>
        <image :href="image" x="0" y="0" width="94" height="94" preserveAspectRatio="xMidYMid slice" :clip-path="`url(#${clipId})`" data-testid="avatar-image" />
      </template>
      <path v-else :d="AVATAR_SHAPE_PATH" fill="#494541" />
    </svg>
    <span v-if="!image && initial" class="relative font-display leading-none text-on-accent" :style="{ fontSize: `${Math.round(size * 0.42)}px` }">{{ initial }}</span>
  </span>
</template>
