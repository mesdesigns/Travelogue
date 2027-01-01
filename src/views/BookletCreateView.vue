<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PhCamera, PhCheckCircle, PhArrowCounterClockwise, PhUsers, PhTrash } from '@phosphor-icons/vue'
import { useTripsStore } from '@/stores/trips'
import { usePhotosStore } from '@/stores/photos'
import { useSettingsStore } from '@/stores/settings'
import { canStoreExtra, fileToCoverDataURL, ImageError } from '@/utils/image'
import { keptInBooklet, stampProgress } from '@/utils/stamps'
import { canConclude } from '@/utils/dates'
import BackButton from '@/components/ui/BackButton.vue'
import HoldToConfirmButton from '@/components/ui/HoldToConfirmButton.vue'
import BetaBadge from '@/components/ui/BetaBadge.vue'
import BookletCover from '@/components/trip/BookletCover.vue'

// Figma: create-booklet (156:12021). Concluding a trip is deliberate: pick a cover, review the summary and
// press-and-hold the confirm button (no accidental taps), then the trip becomes a read-only booklet.
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const router = useRouter()
const store = useTripsStore()
const settings = useSettingsStore()

const creating = ref(false)
const trip = computed(() => store.byId(props.id))
watchEffect(() => {
  if (!trip.value) void router.replace({ name: 'home' })
  else if (trip.value.booklet && !creating.value) void router.replace({ name: 'booklet', params: { id: props.id } })
  else if (!trip.value.booklet && !canConclude(trip.value)) void router.replace({ name: 'stamps', params: { id: props.id } }) // not over yet
})

const title = computed(() => (trip.value ? `${trip.value.destination} ${trip.value.start.slice(0, 4)}` : ''))
const photos = usePhotosStore()
void photos.load()
const progress = computed(() => stampProgress(trip.value?.activities ?? []))
const skipped = computed(() => (trip.value?.activities ?? []).filter((a) => !keptInBooklet(a, photos.forActivity(a.id).length > 0)).length)

const cover = ref<string | undefined>()
const processing = ref(false)
const error = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const errorEl = ref<HTMLElement | null>(null)

async function fail(message: string) {
  error.value = message
  await nextTick()
  errorEl.value?.focus()
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // allow choosing the same file again
  if (!file) return
  error.value = ''
  processing.value = true
  try {
    cover.value = await fileToCoverDataURL(file)
  } catch (err) {
    const code = err instanceof ImageError ? err.code : 'decode-failed'
    await fail(t(code === 'not-image' ? 'booklets.create.errors.notImage' : code === 'encode-failed' ? 'booklets.create.errors.encode' : 'booklets.create.errors.decode'))
  } finally {
    processing.value = false
  }
}

async function create() {
  const current = trip.value
  if (!current || creating.value || processing.value || !canConclude(current)) return
  creating.value = true
  error.value = ''
  try {
    if (cover.value && !canStoreExtra(cover.value.length)) {
      await fail(t('booklets.create.errors.noSpace'))
      return
    }
    // Skipped activities and unplanned ideas go to the idea pool of this trip's color (done inside concludeTrip).
    store.concludeTrip(current.id, cover.value)
    await nextTick() // lets the store's persistence watcher run so a full disk is reported
    if (store.saveFailed) { await fail(t('booklets.create.errors.saveFailed')); return }
    await router.replace({ name: 'booklet', params: { id: current.id } })
  } finally {
    creating.value = false
  }
}

const goBack = () => (window.history.state?.back ? router.back() : router.push({ name: 'stamps', params: { id: props.id } }))
</script>

<template>
  <main v-if="trip" class="flex min-h-dvh flex-col gap-4 px-8 pb-32 pt-16 roomy:mx-auto roomy:w-full roomy:max-w-[640px] roomy:pb-16 roomy:pt-10">
    <header class="flex items-center gap-2">
      <BackButton @click="goBack" />
      <h1 class="min-w-0 break-words font-display text-[clamp(1.75rem,8.5vw,2.25rem)] leading-tight text-ink">{{ t('booklets.create.title') }}</h1>
      <BetaBadge />
    </header>

    <BookletCover :src="cover" :alt="t('booklets.create.coverAlt')" :label="trip.destination" :color-index="trip.colorIndex" :color="trip.color">
      <input ref="fileInput" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="onFile" />
      <button
        type="button"
        class="absolute inset-0 flex items-end justify-center gap-2 p-3 text-sm"
        :aria-label="cover ? t('booklets.create.coverChange') : t('booklets.create.coverAdd')"
        :aria-busy="processing || undefined"
        @click="fileInput?.click()"
      >
        <span class="pointer-events-none flex min-h-12 items-center gap-2 rounded-full bg-ink/80 px-4 text-bg">
          <PhCamera :size="20" aria-hidden="true" />
          {{ processing ? t('booklets.create.coverProcessing') : cover ? t('booklets.create.coverChange') : t('booklets.create.coverAddHint') }}
        </span>
      </button>
    </BookletCover>
    <button
      v-if="cover" type="button"
      class="-mt-2 flex min-h-12 items-center gap-2 self-start rounded-lg px-1 text-sm text-muted underline underline-offset-4"
      @click="cover = undefined"
    >
      <PhTrash :size="18" aria-hidden="true" />{{ t('booklets.create.coverRemove') }}
    </button>

    <p v-if="error" ref="errorEl" tabindex="-1" role="alert" class="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger outline-none">{{ error }}</p>

    <div class="flex flex-col">
      <div class="flex flex-col gap-2 rounded-t-2xl bg-dark p-4">
        <span class="text-xs text-[#b5aca2]">{{ t('booklets.create.titleLabel') }}</span>
        <span class="break-words text-base text-on-accent">{{ title }}</span>
      </div>
      <ul class="flex flex-col gap-3 rounded-b-xl bg-accent p-4 text-sm text-bg" :aria-label="t('booklets.view.stats')">
        <li class="flex items-center gap-3">
          <PhCheckCircle :size="20" class="shrink-0" aria-hidden="true" />
          {{ t('booklets.create.stamped', { done: progress.done, total: progress.total }) }}
        </li>
        <li v-if="skipped" class="flex items-center gap-3">
          <PhArrowCounterClockwise :size="20" class="shrink-0" aria-hidden="true" />
          {{ t('booklets.create.skipped', skipped) }}
        </li>
      </ul>
    </div>

    <p v-if="settings.state.account" class="flex items-center gap-3 text-sm text-[#333]">
      <PhUsers :size="20" class="shrink-0" aria-hidden="true" />
      {{ t('booklets.create.partner') }}
    </p>

    <HoldToConfirmButton :label="creating ? t('booklets.create.creating') : t('booklets.create.holdLabel')" @confirm="create" />
  </main>
</template>
