import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Category } from '@/types'
import { parseIdeaText } from '@/utils/ideaText'
import { periodOf } from '@/utils/planner'

/**
 * The "new idea" field shared by the idea drawer and the wide-screen ideas panel.
 * What the sentence turns into: "Go to "Musée d'Orsay" at 17:30" -> Musée d'Orsay, Sights & culture, evening 17:30.
 * A tag picked by hand always wins over the guess.
 */
export function useIdeaForm(onAdd: (title: string, category: Category, time?: string) => void, onActivity?: (title: string, category: Category, time?: string) => void) {
  const { t } = useI18n()
  const text = ref('')
  const category = ref<Category>('other')
  const chosen = ref(false)
  const input = ref<HTMLInputElement | null>(null)

  const parsed = computed(() => parseIdeaText(text.value))
  const finalCategory = computed<Category>(() => (chosen.value ? category.value : (parsed.value.category ?? category.value)))
  const changed = computed(() => !!text.value.trim() && (parsed.value.title !== text.value.trim() || parsed.value.category !== null || !!parsed.value.time))
  const preview = computed(() => {
    const p = parsed.value
    const part = p.time ? `${t(`planner.period.${periodOf(p.time)}`)} ${p.time}` : ''
    return [p.title, t(`planner.categories.${finalCategory.value}`), part].filter(Boolean).join(' · ')
  })
  function pick(c: Category) { category.value = c; chosen.value = true }

  /** Enter / the + button save an idea; `submit(true)` (the "Add to <day>" button) puts the same sentence straight onto the shown day. */
  function submit(asActivity: boolean | Event = false) {
    const v = text.value.trim()
    if (!v) { input.value?.focus(); return }
    ;(asActivity === true && onActivity ? onActivity : onAdd)(parsed.value.title || v, finalCategory.value, parsed.value.time)
    text.value = ''
    chosen.value = false
    category.value = 'other'
    nextTick(() => input.value?.focus())
  }
  return { text, input, finalCategory, changed, preview, pick, submit }
}
