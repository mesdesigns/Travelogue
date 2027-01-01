<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Activity } from '@/types'
import { tripColor } from '@/utils/tripColor'
import { useTripsStore } from '@/stores/trips'
import { usePhotosStore } from '@/stores/photos'
import { formatRange } from '@/utils/dates'
import { groupByDay, keptInBooklet, stampProgress, ordinalKey, formatDayLabel } from '@/utils/stamps'
import { PhFileImage, PhFilePdf, PhStamp } from '@phosphor-icons/vue'
import { useToastStore } from '@/stores/toast'
import { categoryLabelKey } from '@/utils/categories'
import { formatPrice, formatTotal } from '@/utils/money'
import { renderBookletImages, imageFileNames, type BookletImageModel } from '@/utils/bookletImages'
import { deliverFiles } from '@/utils/backup'
import BackButton from '@/components/ui/BackButton.vue'
import EmptyStateCallout from '@/components/ui/EmptyStateCallout.vue'
import BookletCover from '@/components/trip/BookletCover.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import TripDayHeader from '@/components/trip/TripDayHeader.vue'
import StampTicket from '@/components/trip/StampTicket.vue'

// Figma: view-booklet (156:12051). Read-only: cover, stats and the activities per day that were stamped or have a photo.
const props = defineProps<{ id: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const store = useTripsStore()
const photos = usePhotosStore()
void photos.load()
const picturesOf = (a: Activity) => [...(a.photo ? [{ key: 'legacy', src: a.photo }] : []), ...photos.forActivity(a.id).map((p) => ({ key: p.id, src: p.data }))]

const trip = computed(() => store.byId(props.id))
watchEffect(() => {
  if (!trip.value) void router.replace({ name: 'home' })
  else if (!trip.value.booklet) void router.replace({ name: 'days', params: { id: props.id } })
})

const title = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const color = computed(() => tripColor(trip.value ?? { colorIndex: 0 }))
const range = computed(() => (trip.value ? formatRange(trip.value.start, trip.value.end, locale.value) : ''))
const progress = computed(() => stampProgress(trip.value?.activities ?? []))
const days = computed(() => (trip.value ? groupByDay(trip.value, trip.value.activities.filter((a) => keptInBooklet(a, photos.forActivity(a.id).length > 0))) : []))
const tripTotal = computed(() => formatTotal(days.value.flatMap((d) => d.activities), locale.value))
const dayCount = computed(() => (trip.value ? store.dayCount(trip.value) : 0))
const stats = computed(() => [
  { key: 'stamped', value: progress.value.done, label: t('booklets.view.stampedStat') },
  { key: 'skipped', value: trip.value?.booklet?.skipped ?? progress.value.skipped, label: t('booklets.view.skippedStat') },
  { key: 'days', value: dayCount.value, label: t('booklets.view.daysStat') },
])

// Export. Images are drawn ahead of time so the tap itself can share or download at once (iOS only allows that straight from a tap).
const toast = useToastStore()
const files = ref<File[]>([])
const preparing = ref(true)
let gen = 0
const totalLine = (label: string, sum: string) => (sum ? `${label} ${sum}` : '')
const model = computed<BookletImageModel | null>(() => {
  const tr = trip.value; if (!tr?.booklet) return null
  return {
    title: title.value, range: range.value, destination: tr.destination, color: color.value, cover: tr.booklet.cover,
    stats: stats.value.map((s) => ({ label: s.label, value: s.value })),
    total: totalLine(t('days.total.trip'), tripTotal.value),
    days: days.value.map((d) => ({
      total: totalLine(t('days.total.day'), formatTotal(d.activities, locale.value)),
      label: formatDayLabel(d.date, locale.value), badge: t(`stamps.dayBadge.${ordinalKey(d.dayNumber)}`, { n: d.dayNumber }),
      activities: d.activities.map((a) => {
        const pictures = picturesOf(a) // the saved image shows the first and says how many there are
        const count = pictures.length > 1 ? t('planner.sheet.photoCount', pictures.length) : ''
        return { title: a.title, sub: [a.time, t(categoryLabelKey(a.category)), formatPrice(a, locale.value), count].filter(Boolean).join(' · '), photo: pictures[0]?.src }
      }),
    })),
    emptyText: t('booklets.view.empty'), brand: t('common.app.name'),
  }
})
watch(model, async (m) => {
  const mine = ++gen
  preparing.value = true; files.value = []
  if (!m) return
  try {
    const blobs = await renderBookletImages(m)
    if (mine !== gen) return
    const names = imageFileNames(m.title, blobs.length)
    files.value = blobs.map((b, i) => new File([b], names[i], { type: 'image/png' }))
  } catch { if (mine === gen) toast.show(t('booklets.view.export.failed')) }
  finally { if (mine === gen) preparing.value = false }
}, { immediate: true })
onBeforeUnmount(() => { gen++ })
/** Call straight from the tap. */
function saveImages() {
  if (!files.value.length) return
  Promise.resolve(deliverFiles(files.value, title.value)).then(
    (r) => { if (r === 'shared') toast.show(t('booklets.view.export.imagesShared')); else if (r === 'downloaded') toast.show(t('booklets.view.export.imagesDone')) },
    () => toast.show(t('booklets.view.export.failed')),
  )
}
const savePdf = () => window.print()
// Back goes to where you came from (Manage trips, the passport map, the stamps screen); Home only when opened directly.
const goHome = () => { if (window.history.state?.back) router.back(); else router.push({ name: 'home' }) }
</script>

<template>
  <main v-if="trip?.booklet" class="flex min-h-dvh flex-col gap-4 px-8 pb-32 pt-16 roomy:mx-auto roomy:w-full roomy:max-w-[640px] roomy:pb-16 roomy:pt-10">
    <header class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <BackButton data-no-print @click="goHome" />
        <h1 class="min-w-0 break-words font-display text-[clamp(1.75rem,8.5vw,2.25rem)] leading-tight text-ink">{{ title }}</h1>
      </div>
      <BetaBadge class="ml-14 self-start" />
      <p class="sr-only">{{ t('booklets.view.subtitle', { range }) }}</p>
    </header>

    <BookletCover :src="trip.booklet.cover" :alt="t('booklets.view.coverAlt', { title })" :label="trip.destination" :color-index="trip.colorIndex" :color="trip.color" />

    <dl class="grid grid-cols-3 gap-3 text-on-dark-muted" :aria-label="t('booklets.view.stats')">
      <div v-for="s in stats" :key="s.key" class="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-ink p-4">
        <dt class="order-2 text-xs">{{ s.label }}</dt>
        <dd class="order-1 text-[1.875rem] font-semibold leading-tight">{{ s.value }}</dd>
      </div>
    </dl>

    <section class="flex flex-col gap-2" data-no-print :aria-label="t('booklets.view.export.heading')">
      <div class="grid grid-cols-2 gap-3">
        <button
          type="button" data-testid="export-images" :disabled="preparing || !files.length" :aria-busy="preparing"
          class="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-card-deep px-4 text-sm font-medium text-ink disabled:opacity-60"
          @click="saveImages"
        >
          <PhFileImage :size="20" aria-hidden="true" />{{ preparing ? t('booklets.view.export.preparing') : t('booklets.view.export.images') }}
        </button>
        <button
          type="button" data-testid="export-pdf"
          class="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-card-deep px-4 text-sm font-medium text-ink"
          @click="savePdf"
        >
          <PhFilePdf :size="20" aria-hidden="true" />{{ t('booklets.view.export.pdf') }}
        </button>
      </div>
      <p class="text-center text-xs text-muted">{{ t('booklets.view.export.pdfHint') }}</p>
    </section>

    <p v-if="tripTotal" class="flex justify-between gap-3 text-sm text-muted">
      <span>{{ t('days.total.trip') }}</span><span class="font-medium tabular-nums text-ink" data-testid="trip-total">{{ tripTotal }}</span>
    </p>

    <EmptyStateCallout v-if="!days.length" :icon="PhStamp" :title="t('booklets.view.empty')" />
    <section v-for="day in days" :key="day.date" class="mt-2 flex flex-col gap-3">
      <TripDayHeader
        :title="formatDayLabel(day.date, locale)"
        :badge="t(`stamps.dayBadge.${ordinalKey(day.dayNumber)}`, { n: day.dayNumber })"
        :color-index="trip.colorIndex" :color="trip.color"
      />
      <p v-if="formatTotal(day.activities, locale)" class="flex justify-between gap-3 text-sm text-muted">
        <span>{{ t('days.total.day') }}</span><span class="font-medium tabular-nums text-ink" data-testid="day-total">{{ formatTotal(day.activities, locale) }}</span>
      </p>
      <ul class="flex flex-col gap-2">
        <li v-for="a in day.activities" :key="a.id">
          <StampTicket :trip-id="trip.id" :activity="a" :color="color" readonly />
          <div v-if="picturesOf(a).length" class="mt-2 grid gap-2" :class="picturesOf(a).length > 1 ? 'grid-cols-2' : ''">
            <img v-for="p in picturesOf(a)" :key="p.key" :src="p.src" :alt="t('planner.sheet.photoAlt', { title: a.title })" class="aspect-[4/3] w-full rounded-2xl object-cover" data-testid="booklet-photo" loading="lazy">
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>
