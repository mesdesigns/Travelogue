<script setup lang="ts">
import type { Component } from 'vue'
import { PhMapTrifold } from '@phosphor-icons/vue'
// An empty place, drawn as a ticket that is still blank: a stub with an unstamped slot, a perforation, two lines of text.
// The stub is 88px so the text starts on the same column as activity names (see the Days screen).
withDefaults(defineProps<{ title: string; body?: string; icon?: Component }>(), { icon: () => PhMapTrifold })
</script>

<template>
  <div class="flex min-h-[84px] w-full shrink-0 items-stretch rounded-2xl bg-card">
    <span class="flex w-[88px] shrink-0 items-center justify-center border-r border-dashed border-outline" aria-hidden="true">
      <span class="flex size-12 items-center justify-center rounded-full border border-dashed border-stamp text-muted"><component :is="icon" :size="22" /></span>
    </span>
    <p class="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-4 pl-3 pr-4">
      <span class="text-base text-ink">{{ title }}</span>
      <span v-if="body" class="text-sm text-muted">{{ body }}</span>
    </p>
  </div>
</template>
