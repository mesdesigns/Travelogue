<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhCalendarBlank, PhPlus, PhTrash } from '@phosphor-icons/vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import ActionButton from '@/components/ui/ActionButton.vue'
import TextField from '@/components/ui/TextField.vue'
import TripCodeBadge from '@/components/ui/TripCodeBadge.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import PartnerAvatar from '@/components/settings/PartnerAvatar.vue'
import SettingsToggleRow from '@/components/settings/SettingsToggleRow.vue'
import TripColorSwatches from './TripColorSwatches.vue'
import DateRangeCalendar from './DateRangeCalendar.vue'
import { validateTrip, tripLength, type TripFormErrors } from './calendar'
import { useTripsStore } from '@/stores/trips'
import { useToastStore } from '@/stores/toast'
import { useSettingsStore } from '@/stores/settings'
import { addDays, canConclude, formatDayMonth, formatRange, todayISO } from '@/utils/dates'
import { codeFromDestination } from '@/utils/id'
import { parseLink } from '@/utils/links'
import { colorFields, presetHex, tripColor } from '@/utils/tripColor'

// Figma: add-trip / edit-trip drawers. Public API (used by Home and Today): props open/mode/tripId, emits close.
const props = defineProps<{ open: boolean; mode: 'add' | 'edit'; tripId?: string }>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const router = useRouter()
const trips = useTripsStore()
const toast = useToastStore()
const settings = useSettingsStore()

const form = reactive({ destination: '', start: '', end: '', undated: false, accommodation: '', color: presetHex(0) })
const submitted = ref(false)
const picking = ref(false)
const dateBtn = ref<HTMLElement | null>(null)

const trip = computed(() => (props.mode === 'edit' && props.tripId ? trips.byId(props.tripId) : undefined))

watch(() => props.open, (o) => {
  if (!o) return
  submitted.value = false
  picking.value = false
  const tr = trip.value
  if (tr) Object.assign(form, { destination: tr.destination, start: tr.undated ? todayISO() : tr.start, end: tr.undated ? addDays(todayISO(), 6) : tr.end, undated: !!tr.undated, accommodation: tr.accommodationLink ?? '', color: tripColor(tr) })
  else {
    const start = todayISO()
    Object.assign(form, { destination: '', start, end: addDays(start, 6), undated: false, accommodation: '', color: presetHex(trips.trips.length % 8) })
  }
}, { immediate: true })

const errors = computed<TripFormErrors>(() => validateTrip(form, form.undated))
const accommodation = computed(() => parseLink(form.accommodation))
const accommodationError = computed(() => (submitted.value && !accommodation.value.ok ? t('trips.accommodation.invalid') : ''))
const showErr = (k: 'destination' | 'dates') => (submitted.value && errors.value[k] ? t(`trips.errors.${errors.value[k]}`) : undefined)
const code = computed(() => (trip.value && form.destination.trim() === trip.value.destination ? trip.value.code : codeFromDestination(form.destination)))
const range = computed(() => (form.undated ? t('trips.noDates') : formatRange(form.start, form.end)))
const length = computed(() => (form.undated || errors.value.dates ? 0 : tripLength(form.start, form.end)))

function save() {
  submitted.value = true
  if (Object.keys(errors.value).length || !accommodation.value.ok) return
  const accommodationLink = accommodation.value.link
  const destination = form.destination.trim()
  if (props.mode === 'add') {
    const fields = colorFields(form.color)
    settings.rememberColor(form.color)
    const created = trips.addTrip({ destination, accommodationLink, ...(form.undated ? { undated: true } : { start: form.start, end: form.end }), ...fields })
    emit('close')
    router.push({ name: 'today', params: { id: created.id } })
  } else if (trip.value) {
    const fields = colorFields(form.color)
    settings.rememberColor(form.color)
    const patch: Parameters<typeof trips.updateTrip>[1] = { colorIndex: fields.colorIndex, color: fields.color, accommodationLink }
    if (!form.undated) Object.assign(patch, { start: form.start, end: form.end })
    if (destination !== trip.value.destination) patch.destination = destination
    trips.updateTrip(trip.value.id, patch)
    emit('close')
  }
}
/** Sharing switches right away (it is not part of Save). Offered when a partner is linked, or to switch off a trip that is shared. */
const sharingAvailable = computed(() => !!trip.value && (!!settings.state.partner || !!trip.value.shared))
const shared = computed({
  get: () => !!trip.value?.shared,
  set: (on: boolean) => { if (trip.value) trips.setShared(trip.value.id, on) },
})
/** To-dos sync with your own devices; on a trip shared with the travel partner they stay private unless switched on. */
const todosAvailable = computed(() => !!trip.value?.shared)
const todosShared = computed({
  get: () => !!trip.value?.todosShared,
  set: (on: boolean) => { if (trip.value) trips.setTodosShared(trip.value.id, on) },
})
const concludeOpen = computed(() => (trip.value ? canConclude(trip.value) : false))
const concludeFrom = computed(() => (trip.value ? formatDayMonth(addDays(trip.value.end, 1), locale.value) : ''))
function conclude() {
  if (!trip.value || !concludeOpen.value) return
  const id = trip.value.id
  emit('close')
  router.push({ name: 'booklet-create', params: { id } })
}
function remove() {
  if (!trip.value) return
  const { id, destination } = trip.value
  trips.deleteTrip(id)
  emit('close')
  router.push({ name: 'home' })
  toast.show(t('trips.deleted', { destination }))
}
async function applyRange(r: { start: string; end: string }) {
  form.start = r.start; form.end = r.end; form.undated = false
  await closePicker()
}
async function closePicker() { picking.value = false; await nextTick(); dateBtn.value?.focus() }

const title = computed(() => (picking.value ? t('trips.calendar.title') : props.mode === 'add' ? t('trips.addTitle') : t('trips.editTitle')))
</script>

<template>
  <BottomSheet :open="open && (mode === 'add' || !!trip)" :title="title" @close="emit('close')">
    <h2 class="mb-7 font-display text-2xl text-ink">{{ title }}</h2>

    <DateRangeCalendar v-if="picking" :start="form.start" :end="form.end" @apply="applyRange" @cancel="closePicker" />

    <form v-else class="flex flex-col gap-7" novalidate @submit.prevent="save">
      <div class="flex flex-col gap-2">
        <span aria-hidden="true" class="text-xs text-[#494541]">{{ t('trips.destination') }}</span>
        <div class="flex items-start gap-6">
          <TripCodeBadge :code="code" :color-index="colorFields(form.color).colorIndex" :color="colorFields(form.color).color" />
          <TextField v-model="form.destination" hide-label :label="t('trips.destination')" :placeholder="t('trips.destinationPlaceholder')" :maxlength="60" autocomplete="off" :invalid="!!showErr('destination')" :error="showErr('destination')" class="min-w-0 flex-1 self-center" />
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <div class="grid grid-cols-[auto_1fr] items-stretch gap-x-3 gap-y-1">
          <span class="text-xs text-[#494541]">{{ t('trips.tripDate') }}</span>
          <span class="text-xs text-[#494541]">{{ t('trips.tripDuration') }}</span>
          <button ref="dateBtn" type="button" aria-haspopup="dialog" :aria-label="form.undated ? t('trips.dateFieldNone') : t('trips.dateFieldLabel', { range })" class="flex items-center rounded-lg active:opacity-80" data-testid="date-field" @click="picking = true">
            <span class="flex h-[52px] items-center rounded-l-lg rounded-tr-lg bg-card px-3 text-sm font-semibold text-muted">{{ range }}</span>
            <span class="flex size-[52px] items-center justify-center rounded-full bg-muted text-bg"><PhCalendarBlank :size="24" aria-hidden="true" /></span>
          </button>
          <p class="flex min-h-[52px] items-center justify-center rounded-xl bg-card px-3 text-sm font-semibold text-muted" aria-live="polite">{{ length ? t('trips.daysInTotal', length) : '–' }}</p>
        </div>
        <p v-if="showErr('dates')" role="alert" class="text-xs text-danger">{{ showErr('dates') }}</p>
        <SettingsToggleRow v-if="mode === 'add'" v-model="form.undated" class="mt-3" :label="t('trips.setDatesLater')" :description="t('trips.setDatesLaterHint')" data-testid="trip-undated" />
      </div>

      <TextField
        v-model="form.accommodation" type="url" inputmode="url" autocomplete="off" autocapitalize="none" :spellcheck="false" enterkeyhint="done"
        :label="t('trips.accommodation.label')" :placeholder="t('trips.accommodation.placeholder')" :invalid="!!accommodationError" :error="accommodationError" data-testid="trip-accommodation"
      />

      <div class="h-0.5 w-full rounded-full bg-line" aria-hidden="true" />

      <TripColorSwatches v-model="form.color" :keep="trip ? tripColor(trip) : undefined" :code="form.destination.trim() ? code : undefined" :trip-id="trip?.id" />

      <SettingsToggleRow v-if="mode === 'edit' && sharingAvailable" v-model="shared" :label="t('trips.share.label')" :description="shared ? t('trips.share.on', { name: settings.state.partner?.name || t('settings.partner.title') }) : t('trips.share.off')" data-testid="trip-share"><template #icon><PartnerAvatar :size="28" /></template></SettingsToggleRow>

      <SettingsToggleRow v-if="mode === 'edit' && todosAvailable" v-model="todosShared" :label="t('trips.todosShare.label')" :description="todosShared ? t('trips.todosShare.on') : t('trips.todosShare.off')" data-testid="trip-todos-share" />

      <div class="flex flex-col gap-3">
        <template v-if="mode === 'add'">
          <ActionButton type="submit" data-testid="trip-save"><template #icon><PhPlus :size="24" /></template>{{ t('trips.add') }}</ActionButton>
        </template>
        <template v-else>
          <div class="flex gap-3">
            <ActionButton type="button" size="big" data-testid="trip-conclude" :disabled="!concludeOpen" aria-describedby="trip-conclude-hint" @click="conclude">{{ t('trips.concludeTrip') }}</ActionButton>
            <ActionButton type="submit" size="big" data-testid="trip-save">{{ t('trips.saveChanges') }}</ActionButton>
          </div>
          <p v-if="!concludeOpen" id="trip-conclude-hint" class="-mt-1 text-center text-xs text-muted">{{ trip?.undated ? t('stamps.concludeNoDates') : t('stamps.concludeLater', { date: concludeFrom }) }}</p>
          <div data-testid="trip-delete" class="[&_button]:border [&_button]:border-danger [&_button]:bg-[#fbe6e3]">
            <HoldToConfirmButton tone="danger" :label="t('trips.holdToDelete')" :confirm-title="t('trips.deleteConfirm.title')" :confirm-body="t('trips.deleteConfirm.body', { destination: trip?.destination ?? '' })" :confirm-label="t('trips.deleteConfirm.action')" @confirm="remove" />
          </div>
        </template>
        <button type="button" class="state min-h-12 rounded-xl text-base" @click="emit('close')"><span class="text-muted">{{ t('trips.cancel') }}</span></button>
      </div>
    </form>
  </BottomSheet>
</template>
