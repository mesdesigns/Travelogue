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
import { usePlannerActions } from '@/composables/usePlannerActions'
import type { Category } from '@/types'
import { formatWeekdayDate, fromISO } from '@/utils/dates'
import { dayNumberOf, tripDays } from '@/utils/planner'
import { parsePrice, tripCurrency } from '@/utils/money'
import { canStoreExtra, fileToCoverDataURL, ImageError, PHOTO_MAX_EDGE, PHOTO_QUALITY, PHOTO_TARGET_CHARS } from '@/utils/image'

// Add / edit an activity, or plan a saved idea ("idea" mode): title, category chips, optional time, day.
// The day strip doubles as the keyboard / screen-reader alternative to dragging.
const props = defineProps<{ open: boolean; tripId: string; mode: 'add' | 'edit' | 'idea'; activityId?: string; ideaId?: string; defaultDate?: string; defaultTime?: string; pull?: number; movable?: boolean }>()
const emit = defineEmits<{ close: []; move: [id: string] }>()
const { t, locale } = useI18n()
const store = useTripsStore()
const toast = useToastStore()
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
const photo = ref('')
const photoError = ref('')
const photoBusy = ref(false)
const price = ref('')
const currency = ref('EUR')
const priceError = ref('')

const existing = computed(() => trip.value?.activities.find((a) => a.id === props.activityId))
const idea = computed(() => trip.value?.ideas.find((i) => i.id === props.ideaId))

watch(() => props.open, (o) => {
  if (!o) return
  error.value = ''; linkError.value = ''; photoError.value = ''; priceError.value = ''; currencyOpen.value = false
  const from = props.mode === 'edit' ? existing.value : props.mode === 'idea' ? idea.value : undefined
  price.value = from?.price === undefined ? '' : String(from.price)
  currency.value = from?.currency ?? (trip.value ? tripCurrency(trip.value) : 'EUR')
  const first = days.value[0] ?? ''
  const clamp = (d?: string) => (d && days.value.includes(d) ? d : first)
  if (props.mode === 'edit' && existing.value) {
    ({ title: title.value, category: category.value } = existing.value)
    date.value = clamp(existing.value.date); time.value = existing.value.time ?? ''; link.value = existing.value.link ?? ''; photo.value = existing.value.photo ?? ''
  } else if (props.mode === 'idea' && idea.value) {
    title.value = idea.value.title; category.value = idea.value.category; link.value = ''; photo.value = ''
    date.value = clamp(props.defaultDate); time.value = idea.value.time ?? ''
  } else {
    title.value = ''; link.value = ''; photo.value = ''; category.value = 'other'; date.value = clamp(props.defaultDate); time.value = props.defaultTime ?? ''
  }
}, { immediate: true })

const currencyOpen = ref(false)

const sheetTitle = computed(() => t(props.mode === 'edit' ? 'planner.sheet.editTitle' : props.mode === 'idea' ? 'planner.sheet.ideaTitle' : 'planner.sheet.addTitle'))
const submitLabel = computed(() => t(props.mode === 'edit' ? 'planner.sheet.save' : props.mode === 'idea' ? 'planner.sheet.plan' : 'planner.sheet.add'))
const weekday = (iso: string) => (trip.value?.undated ? t('planner.dayChipTop') : new Intl.DateTimeFormat(locale.value, { weekday: 'short' }).format(fromISO(iso)))
const dayValue = (iso: string) => (trip.value?.undated ? dayNumberOf(trip.value, iso) : fromISO(iso).getDate())
const full = (iso: string) => (trip.value?.undated ? t('planner.dayBadge.n', { n: dayNumberOf(trip.value, iso) }) : formatWeekdayDate(iso, locale.value))

/** Takes the photo from the camera (phones open it straight away) or the library, shrinks it and keeps it in the form until Save. */
async function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // lets the same photo be picked again
  if (!file) return
  photoError.value = ''; photoBusy.value = true
  try {
    const data = await fileToCoverDataURL(file, { maxEdge: PHOTO_MAX_EDGE, quality: PHOTO_QUALITY, targetChars: PHOTO_TARGET_CHARS })
    if (!canStoreExtra(data.length)) photoError.value = t('planner.sheet.photoErrors.noSpace')
    else photo.value = data
  } catch (err) {
    const code = err instanceof ImageError ? err.code : 'decode-failed'
    photoError.value = t(code === 'not-image' ? 'planner.sheet.photoErrors.notImage' : code === 'encode-failed' ? 'planner.sheet.photoErrors.encode' : 'planner.sheet.photoErrors.decode')
  } finally {
    photoBusy.value = false
  }
}

async function submit() {
  if (photoBusy.value) return // a chosen photo is still being shrunk: saving now would drop it
  const name = title.value.trim()
  if (!name) { error.value = t('planner.sheet.titleRequired'); return }
  const parsed = parseLink(link.value)
  if (!parsed.ok) { linkError.value = t('planner.sheet.linkInvalid'); return }
  const amount = parsePrice(price.value)
  if (Number.isNaN(amount)) { priceError.value = t('planner.sheet.priceInvalid'); return }
  const cost = amount === null ? { price: undefined, currency: undefined } : { price: amount, currency: currency.value }
  const patch = { ...cost, title: name, category: category.value, date: date.value, time: time.value || undefined, link: parsed.link, photo: photo.value || undefined }
  if (props.mode === 'edit' && existing.value) {
    store.updateActivity(props.tripId, existing.value.id, patch)
    toast.show(t('planner.sheet.saved'))
  } else if (props.mode === 'idea' && idea.value) {
    store.addActivity(props.tripId, patch)
    store.removeIdea(props.tripId, idea.value.id)
    toast.show(t('planner.sheet.planned', { date: full(date.value) }))
  } else {
    store.addActivity(props.tripId, patch)
    toast.show(t('planner.sheet.added'))
  }
  if (patch.photo) {
    await nextTick() // lets the store's persistence watcher run so a full disk is reported
    if (store.saveFailed) toast.show(t('planner.sheet.photoErrors.saveFailed'))
  }
  emit('close')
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
        <img v-if="photo" :src="photo" :alt="t('planner.sheet.photoAlt', { title: title || t('planner.sheet.titlePlaceholder') })" class="aspect-[4/3] w-full rounded-2xl object-cover" data-testid="photo-preview">
        <div class="grid gap-2" :class="photo ? 'grid-cols-3' : 'grid-cols-2'" role="group" aria-labelledby="sheet-photo">
          <label class="press flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card-deep px-3 text-sm font-medium text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink" :class="photoBusy ? 'opacity-60' : ''">
            <PhCamera :size="20" aria-hidden="true" />{{ t('planner.sheet.photoTake') }}
            <input type="file" accept="image/*" capture="environment" class="sr-only" data-testid="photo-take" :disabled="photoBusy" @change="onPhoto">
          </label>
          <label class="press flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card-deep px-3 text-sm font-medium text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink" :class="photoBusy ? 'opacity-60' : ''">
            <PhImage :size="20" aria-hidden="true" />{{ t('planner.sheet.photoChoose') }}
            <input type="file" accept="image/*" class="sr-only" data-testid="photo-choose" :disabled="photoBusy" @change="onPhoto">
          </label>
          <button v-if="photo" type="button" class="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-card-deep px-3 text-sm font-medium text-danger" data-testid="photo-remove" @click="photo = ''">
            <PhTrash :size="20" aria-hidden="true" />{{ t('planner.sheet.photoRemove') }}
          </button>
        </div>
        <p v-if="photoError" role="alert" class="text-sm text-danger">{{ photoError }}</p>
        <p v-else class="text-xs text-muted">{{ t('planner.sheet.photoHint') }}</p>
      </div>

      <div class="flex flex-col gap-2">
        <ActionButton type="submit" :busy="photoBusy">{{ submitLabel }}</ActionButton>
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
