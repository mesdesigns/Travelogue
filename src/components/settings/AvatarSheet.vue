<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhCheck } from '@phosphor-icons/vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import ProfileAvatar from './ProfileAvatar.vue'
import { GLYPHS } from './avatarIcons'
import { AVATAR_COLORS, AVATAR_GLYPHS } from '@/utils/avatar'
import { onColor } from '@/utils/brand'
import { useSettingsStore } from '@/stores/settings'
import { haptic } from '@/utils/haptics'

// Change the profile picture. Every tap applies at once (it follows the person to their other devices through sync); "Done" just closes.
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const settings = useSettingsStore()
const glyphRefs = ref<HTMLElement[]>([])
const colorRefs = ref<HTMLElement[]>([])

const setGlyph = (g: (typeof AVATAR_GLYPHS)[number]) => { settings.state.profile.avatar = { ...settings.state.profile.avatar, glyph: g }; haptic('select') }
const setColor = (c: string) => { settings.state.profile.avatar = { ...settings.state.profile.avatar, color: c }; haptic('select') }

function roving(e: KeyboardEvent, list: readonly unknown[], current: number, pick: (i: number) => void, els: HTMLElement[], cols: number) {
  const map: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }
  if (!(e.key in map)) return
  e.preventDefault()
  const n = list.length
  const next = Math.max(0, Math.min(n - 1, current + map[e.key]))
  pick(next); els[next]?.focus()
}
</script>

<template>
  <BottomSheet :open="open" :title="t('settings.profile.pictureTitle')" @close="emit('close')">
    <div class="flex flex-col gap-6 pb-2">
      <h2 class="font-display text-[1.75rem] leading-none text-ink">{{ t('settings.profile.pictureTitle') }}</h2>
      <div class="flex justify-center"><ProfileAvatar :avatar="settings.state.profile.avatar" :size="112" /></div>

      <div role="radiogroup" :aria-label="t('settings.profile.glyph')" class="grid grid-cols-4 gap-2">
        <button
          v-for="(g, i) in AVATAR_GLYPHS" :key="g" :ref="(el) => { if (el) glyphRefs[i] = el as HTMLElement }" type="button" role="radio"
          :aria-checked="settings.state.profile.avatar.glyph === g" :aria-label="t(`settings.profile.glyphs.${g}`)"
          :tabindex="settings.state.profile.avatar.glyph === g ? 0 : -1"
          class="press pop-selected flex h-14 items-center justify-center rounded-2xl"
          :class="settings.state.profile.avatar.glyph === g ? 'bg-ink text-on-accent' : 'bg-card-deep text-ink'"
          @click="setGlyph(g)"
          @keydown="roving($event, AVATAR_GLYPHS, AVATAR_GLYPHS.indexOf(g), (n) => setGlyph(AVATAR_GLYPHS[n]), glyphRefs, 4)"
        ><component :is="GLYPHS[g]" :size="28" aria-hidden="true" /></button>
      </div>
      <p class="-mt-3 text-center text-sm text-muted">{{ t('settings.profile.placeholderNote') }}</p>

      <div role="radiogroup" :aria-label="t('settings.profile.color')" class="grid grid-cols-5 gap-2">
        <button
          v-for="(c, i) in AVATAR_COLORS" :key="c" :ref="(el) => { if (el) colorRefs[i] = el as HTMLElement }" type="button" role="radio"
          :aria-checked="settings.state.profile.avatar.color === c" :aria-label="t('settings.profile.colorN', { n: i + 1 })"
          :tabindex="settings.state.profile.avatar.color === c ? 0 : -1"
          class="press pop-selected relative flex aspect-square w-full items-center justify-center rounded-full" :style="{ background: c }"
          @click="setColor(c)"
          @keydown="roving($event, AVATAR_COLORS, AVATAR_COLORS.indexOf(c), (n) => setColor(AVATAR_COLORS[n]), colorRefs, 5)"
        >
          <PhCheck v-if="settings.state.profile.avatar.color === c" :size="28" class="check-in" :style="{ color: onColor(c) }" aria-hidden="true" />
          <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_-6px_8px_#0000002b]" />
        </button>
      </div>

      <button type="button" class="press min-h-12 rounded-xl bg-ink px-5 text-base text-on-accent" @click="emit('close')">{{ t('settings.profile.done') }}</button>
    </div>
  </BottomSheet>
</template>
