<script setup lang="ts">
import { computed } from 'vue'
import type { Category } from '@/types'
import { CATEGORY_ICONS } from '@/utils/categories'

const props = withDefaults(defineProps<{ category: Category; size?: number }>(), { size: 24 })
const icon = computed(() => CATEGORY_ICONS[props.category] ?? CATEGORY_ICONS.other)
</script>

<template>
  <component :is="icon" :size="size" aria-hidden="true" />
</template>
