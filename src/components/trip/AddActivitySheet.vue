<script setup lang="ts">
import { parseLink } from '@/utils/links'
import { PhArrowsDownUp, PhCamera, PhImage, PhLightbulb, PhTrash } from '@phosphor-icons/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import TextField from '@/components/ui/TextField.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import CategoryChips from './CategoryChips.vue'
import CurrencyPicker from './CurrencyPicker.vue'
import TimePicker from './TimePicker.vue'
import PlannerDayChip from './PlannerDayChip.vue'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { usePhotosStore } from '@/stores/photos'
import { usePlannerActions } from '@/composables/usePlannerActions'
import type { Category } from '@/types'
import { formatWeekdayDate, fromISO } from '@/utils/dates'
import { dayNumberOf, tripDays } from '@/utils/planner'
import { parsePrice, tripCurrency } from '@/utils/money'
import { fileToCoverDataURL, ImageError, PHOTO_MAX_EDGE, PHOTO_QUALITY, PHOTO_TARGET_CHARS } from '@/utils/image'

// Add / edit an activity, or plan a saved idea ("idea" mode): title, category chips, optional time, day.
// The day strip doubles as the keyboard / screen-reader alternative to dragging.
const props = defineProps<{ open: boolean; tripId: string; mode: 'add' | 'edit' | 'idea'; activityId?: string; ideaId?: string; defaultDate?: string; defaultTime?: string; pull?: number; movable?: boolean }>()
const emit = defineEmits<{ close: []; move: [id: string] }>()
const { t, locale } = useI18n()
const store = useTripsStore()
const toast = useToastStore()
const photos = usePhotosStore()
void photos.load()
const actions = usePlannerActions(() => props.tripId)

const trip = computed(() => store.byId(props.tripId))
const days = computed(() => (trip.value ? tripDays(trip.value) : []))
const title = ref('')
const category = ref<Category>('other')
const date = ref('')
const time = ref('')
const error = ref('')
const link = ref('')
const linkError = ref('')
/** The form's photo changes, applied on Save: new pictures, removed ones, and whether the single photo of older versions stays. */
const added = ref<string[]>([])
const removed = ref(new Set<string>())
const legacy = ref('')
const large = ref('') // which picture is shown large
const saving = ref(false)
const photoError = ref('')
const photoBusy = ref(false)
const price = ref('')
const currency = ref('EUR')
const priceError = ref('')

const existing = computed(() => trip.value?.activities.find((a) => a.id === props.activityId))
const idea = computed(() => trip.value?.ideas.find((i) => i.id === props.ideaId))
/** Pictures hang on the activity's id, which it keeps while it is an idea. */
const itemId = computed(() => (props.mode === 'edit' ? props.activityId : props.mode === 'idea' ? props.ideaId : undefined))
// Live: a picture your partner adds while the sheet is open shows up too.
const shown = computed(() => [
  ...(legacy.value ? [{ key: 'legacy', src: legacy.value }] : []),
  ...(itemId.value ? photos.forActivity(itemId.value).filter((p) => !removed.value.has(p.id)).map((p) => ({ key: p.id, src: p.data })) : []),
  ...added.value.map((src, i) => ({ key: `new-${i}`, src })),
])
function removePhoto(key: string) {
  if (key === 'legacy') legacy.value = ''
  else if (key.startsWith('new-')) added.value.splice(Number(key.slice(4)), 1)
  else removed.value = new Set([...removed.value, key])
  large.value = ''
}

watch(() => props.open, (o) => {
  if (!o) return
  error.value = ''; linkError.value = ''; photoError.value = ''; priceError.value = ''; currencyOpen.value = false
  added.value = []; removed.value = new Set(); legacy.value = ''; large.value = ''
  const from = props.mode === 'edit' ? existing.value : props.mode === 'idea' ? idea.value : undefined
  price.value = from?.price === undefined ? '' : String(from.price)
  currency.value = from?.currency ?? (trip.value ? tripCurrency(trip.value) : 'EUR')
  const first = days.value[0] ?? ''
  const clamp = (d?: string) => (d && days.value.includes(d) ? d : first)
  if (props.mode === 'edit' && existing.value) {
    ({ title: title.value, category: category.value } = existing.value)
    date.value = clamp(existing.value.date); time.value = existing.value.time ?? ''; link.value = existing.value.link ?? ''; legacy.value = existing.value.photo ?? ''
  } else if (props.mode === 'idea' && idea.value) {
    title.value = idea.value.title; category.value = idea.value.category; link.value = ''
    date.value = clamp(props.defaultDate); time.value = idea.value.time ?? ''
  } else {
    title.value = ''; link.value = ''; category.value = 'other'; date.value = clamp(props.defaultDate); time.value = props.defaultTime ?? ''
  }
}, { immediate: true })

const currencyOpen = ref(false)

const sheetTitle = computed(() => t(props.mode === 'edit' ? 'planner.sheet.editTitle' : props.mode === 'idea' ? 'planner.sheet.ideaTitle' : 'planner.sheet.addTitle'))
const submitLabel = computed(() => t(props.mode === 'edit' ? 'planner.sheet.save' : props.mode === 'idea' ? 'planner.sheet.plan' : 'planner.sheet.add'))
const weekday = (iso: string) => (trip.value?.undated ? t('planner.dayChipTop') : new Intl.DateTimeFormat(locale.value, { weekday: 'short' }).format(fromISO(iso)))
const dayValue = (iso: string) => (trip.value?.undated ? dayNumberOf(trip.value, iso) : fromISO(iso).getDate())
const full = (iso: string) => (trip.value?.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, iso) }) : formatWeekdayDate(iso, locale.value))

/** Takes pictures from the camera (phones open it straight away) or the library, shrinks them and keeps them in the form until Save. */
async function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = '' // lets the same photo be picked again
  if (!files.length) return
  photoError.value = ''; photoBusy.value = true
  const into = added.value // a sheet closed and reopened meanwhile must not receive these
  for (const file of files) { // one unreadable file must not lose the others
    try {
      into.push(await fileToCoverDataURL(file, { maxEdge: PHOTO_MAX_EDGE, quality: PHOTO_QUALITY, targetChars: PHOTO_TARGET_CHARS }))
    } catch (err) {
      const code = err instanceof ImageError ? err.code : 'decode-failed'
      photoError.value = t(code === 'not-image' ? 'planner.sheet.photoErrors.notImage' : code === 'encode-failed' ? 'planner.sheet.photoErrors.encode' : 'planner.sheet.photoErrors.decode')
    }
  }
  photoBusy.value = false
}

async function submit() {
  if (photoBusy.value || saving.value) return // a chosen photo is still being shrunk: saving now would drop it
  const name = title.value.trim()
  if (!name) { error.value = t('planner.sheet.titleRequired'); return }
  const parsed = parseLink(link.value)
  if (!parsed.ok) { linkError.value = t('planner.sheet.linkInvalid'); return }
  const amount = parsePrice(price.value)
  if (Number.isNaN(amount)) { priceError.value = t('planner.sheet.priceInvalid'); return }
  const cost = amount === null ? { price: undefined, currency: undefined } : { price: amount, currency: currency.value }
  const patch = { ...cost, title: name, category: category.value, date: date.value, time: time.value || undefined, link: parsed.link, photo: legacy.value || undefined }
  saving.value = true
  try {
    // An activity that exists gets its pictures first: if the device refuses them, the sheet stays open with everything still in it.
    const id = itemId.value
    const target = id && (existing.value || idea.value) ? id : ''
    if (target && !(await photos.add(props.tripId, target, [...added.value]))) { photoError.value = t('planner.sheet.photoErrors.saveFailed'); return }
    if (target) { added.value = []; await photos.remove([...removed.value]) }
    if (props.mode === 'edit' && existing.value) {
      store.updateActivity(props.tripId, existing.value.id, patch)
      toast.show(t('planner.sheet.saved'))
    } else if (props.mode === 'idea' && idea.value) {
      store.addActivity(props.tripId, patch, idea.value.id)
      store.removeIdea(props.tripId, idea.value.id)
      toast.show(t('planner.sheet.planned', { date: full(date.value) }))
    } else {
      const act = store.addActivity(props.tripId, patch)
      toast.show(t('planner.sheet.added'))
      if (act && !(await photos.add(props.tripId, act.id, [...added.value]))) toast.show(t('planner.sheet.photoErrors.saveFailed'), { duration: 8000 })
    }
    if (patch.photo) {
      await nextTick() // lets the store's persistence watcher run so a full disk is reported
      if (store.saveFailed) toast.show(t('planner.sheet.photoErrors.saveFailed'))
    }
    emit('close')
  } finally {
    saving.value = false
  }
}
/** Edit mode: takes the activity off the plan and back into the idea drawer (toast offers undo). A stamped one stays: it already happened. */
function toIdea() {
  if (props.mode !== 'edit' || !existing.value || existing.value.done) return
  actions.activityToIdeas(existing.value)
  emit('close')
}
function remove() {
  if (props.mode === 'edit' && existing.value) actions.deleteActivity(existing.value)
  else if (props.mode === 'idea' && idea.value) actions.deleteIdea(idea.value)
  emit('close')
}
</script>

<template>
  <BottomSheet :open="open" :title="sheetTitle" :pull="pull" @close="emit('close')">
    <form class="flex flex-col gap-6 pb-2" novalidate @submit.prevent="submit">
      <!-- Move sits beside the title: the form is long, and moving is the thing you most often came for. -->
      <div class="flex min-h-11 items-center justify-between gap-3">
        <h2 class="font-display text-[1.75rem] leading-none text-ink">{{ sheetTitle }}</h2>
        <button v-if="movable && mode === 'edit' && existing" type="button" data-testid="activity-move" class="press flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-card-deep px-4 text-sm font-medium text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-ink" @click="emit('move', existing.id)">
          <PhArrowsDownUp :size="18" aria-hidden="true" />{{ t('days.move.action') }}
        </button>
      </div>

      <TextField v-model="title" :label="t('planner.sheet.titleLabel')" :placeholder="t('planner.sheet.titlePlaceholder')" :maxlength="80" :invalid="!!error" :error="error" />

      <!-- Every section is a label above its control, spaced the same: the sheet reads top to bottom as one column. -->
      <div class="flex flex-col gap-1.5">
        <span id="sheet-category" class="text-sm text-muted">{{ t('planner.categoryLabel') }}</span>
        <CategoryChips v-model="category" wrap />
      </div>

      <fieldset class="flex min-w-0 flex-col gap-1.5">
        <legend class="mb-1.5 text-sm text-muted">{{ t('planner.sheet.dayLabel') }}</legend>
        <div class="-mx-8 flex gap-2 overflow-x-auto px-8 pb-1 thin-scroll" role="group" :aria-label="t('planner.daysStrip')">
          <PlannerDayChip v-for="d in days" :key="d" :top="weekday(d)" :value="dayValue(d)" :selected="d === date" :label="full(d)" @click="date = d" />
        </div>
      </fieldset>

      <div class="flex flex-col gap-1.5">
        <span class="text-sm text-muted">{{ t('planner.sheet.timeLabel') }}</span>
        <div class="rounded-2xl bg-card p-3 shadow-[inset_0_0_0_1px_var(--color-line)]"><TimePicker v-model="time" /></div>
      </div>

      <div data-testid="price-field">
        <CurrencyPicker v-model="currency" v-model:open="currencyOpen" :suggested="trip ? tripCurrency(trip) : 'EUR'">
          <TextField v-model="price" inputmode="decimal" enterkeyhint="done" :maxlength="16" :label="t('planner.sheet.priceLabel')" :placeholder="t('planner.sheet.pricePlaceholder')" :invalid="!!priceError" :error="priceError" />
        </CurrencyPicker>
      </div>

      <TextField
        v-model="link" type="url" inputmode="url" autocomplete="off" autocapitalize="none" :spellcheck="false" enterkeyhint="done"
        :label="t('planner.sheet.linkLabel')" :placeholder="t('planner.sheet.linkPlaceholder')" :invalid="!!linkError" :error="linkError"
      />

      <div class="flex flex-col gap-1.5" data-testid="photo-field">
        <span id="sheet-photo" class="text-sm text-muted">{{ t('planner.sheet.photoLabel') }}</span>
        <ul v-if="shown.length" class="grid grid-cols-3 gap-2" aria-labelledby="sheet-photo">
          <li v-for="(p, i) in shown" :key="p.key" class="relative" :class="large === p.key || shown.length === 1 ? 'col-span-3' : ''">
            <button type="button" class="block w-full overflow-hidden rounded-2xl" :aria-pressed="large === p.key" :aria-label="t('planner.sheet.photoEnlarge', { n: i + 1 })" @click="large = large === p.key ? '' : p.key">
              <img :src="p.src" :alt="t('planner.sheet.photoAlt', { title: title || t('planner.sheet.titlePlaceholder') })" class="w-full" :class="large === p.key ? 'max-h-[60dvh] object-contain' : shown.length === 1 ? 'aspect-[4/3] object-cover' : 'aspect-square object-cover'" data-testid="photo-preview">
            </button>
            <button type="button" class="press absolute right-1 top-1 flex size-11 items-center justify-center rounded-full bg-bg/90 text-danger" :aria-label="t('planner.sheet.photoRemoveN', { n: i + 1 })" data-testid="photo-remove" @click="removePhoto(p.key)">
              <PhTrash :size="20" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <div class="grid grid-cols-2 gap-2" role="group" aria-labelledby="sheet-photo">
          <label class="press flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card-deep px-3 text-sm font-medium text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink" :class="photoBusy ? 'opacity-60' : ''">
            <PhCamera :size="20" aria-hidden="true" />{{ t('planner.sheet.photoTake') }}
            <input type="file" accept="image/*" capture="environment" class="sr-only" data-testid="photo-take" :disabled="photoBusy" @change="onPhoto">
          </label>
          <label class="press flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card-deep px-3 text-sm font-medium text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink" :class="photoBusy ? 'opacity-60' : ''">
            <PhImage :size="20" aria-hidden="true" />{{ t('planner.sheet.photoChoose') }}
            <input type="file" accept="image/*" multiple class="sr-only" data-testid="photo-choose" :disabled="photoBusy" @change="onPhoto">
          </label>
        </div>
        <p v-if="photoError" role="alert" class="text-sm text-danger">{{ photoError }}</p>
        <p v-else-if="photos.serverMissing" role="status" class="text-sm text-danger">{{ t('planner.sheet.photoServerMissing') }}</p>
        <p v-else class="text-xs text-muted">{{ t('planner.sheet.photoHint') }}</p>
      </div>

      <div class="flex flex-col gap-2">
        <ActionButton type="submit" :busy="photoBusy || saving">{{ submitLabel }}</ActionButton>
        <ActionButton v-if="mode === 'edit' && existing && !existing.done" type="button" data-testid="activity-to-idea" @click="toIdea">
          <template #icon><PhLightbulb :size="24" /></template>{{ t('planner.sheet.toIdea') }}
        </ActionButton>
        <button v-if="mode !== 'add'" type="button" class="min-h-12 self-center px-3 text-base text-danger underline underline-offset-4" @click="remove">
          {{ mode === 'idea' ? t('planner.sheet.deleteIdea') : t('planner.sheet.deleteActivity') }}
        </button>
      </div>
    </form>
  </BottomSheet>
</template>
