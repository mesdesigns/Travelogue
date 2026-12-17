<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import TextField from '@/components/ui/TextField.vue'

// Extra step for irreversible actions: the user types a word before the hold-to-confirm button unlocks.
// `matched` (v-model) is true only while the field equals `word` (ignoring case and surrounding spaces).
const props = defineProps<{ word: string }>()
const matched = defineModel<boolean>('matched', { default: false })
const text = defineModel<string>({ default: '' })
const { t } = useI18n()
const ok = computed(() => text.value.trim().toLowerCase() === props.word.toLowerCase())
watch(ok, (v) => { matched.value = v }, { immediate: true })
</script>

<template>
  <TextField
    v-model="text"
    :label="t('settings.typeToConfirm', { word })"
    :placeholder="word"
    autocomplete="off" autocapitalize="off" :spellcheck="false" enterkeyhint="done"
  />
</template>
