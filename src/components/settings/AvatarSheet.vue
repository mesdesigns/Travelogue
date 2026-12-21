<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PhMinus, PhPlus } from '@phosphor-icons/vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import ProfileAvatar from './ProfileAvatar.vue'
import { AVATAR_SHAPE_PATH } from '@/utils/avatar'
import { MAX_ZOOM, clampCrop, coverScale, openPhoto, zoomAround, type Crop, type OpenedPhoto } from '@/utils/avatarCrop'
import { canStoreExtra, ImageError } from '@/utils/image'
import { useSettingsStore } from '@/stores/settings'
import { useToastStore } from '@/stores/toast'
import { haptic } from '@/utils/haptics'

// Change the profile picture: choose a photo, move and zoom it inside a square window, then apply. The result is a small
// square picture that follows the person to their other devices (sync) and that the travel partner sees.
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const settings = useSettingsStore()
const toast = useToastStore()

const VIEW = 256 // the crop window, in CSS pixels (the stored picture is rendered from it at AVATAR_SIZE)
const fileInput = ref<HTMLInputElement | null>(null)
const photo = ref<OpenedPhoto | null>(null)
const crop = reactive<Crop>({ zoom: 1, x: 0, y: 0 })
const busy = ref(false)
const error = ref('')

const name = computed(() => settings.state.profile.displayName || settings.state.account?.name || '')
const hasImage = computed(() => !!settings.state.profile.avatar.image)
const size = computed(() => (photo.value ? { width: photo.value.width, height: photo.value.height } : { width: 1, height: 1 }))
const scale = computed(() => coverScale(size.value, VIEW) * crop.zoom)
const imgStyle = computed(() => ({
  width: `${size.value.width * scale.value}px`, height: `${size.value.height * scale.value}px`,
  transform: `translate(calc(-50% + ${crop.x}px), calc(-50% + ${crop.y}px))`,
}))

function setCrop(next: Crop) { Object.assign(crop, clampCrop(next, size.value, VIEW)) }
function discardPhoto() { photo.value?.close(); photo.value = null }
watch(() => props.open, (o) => { if (!o) { discardPhoto(); error.value = ''; pointers.clear() } })
onBeforeUnmount(discardPhoto)

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // lets the same photo be chosen again
  if (!file) return
  error.value = ''; busy.value = true
  try {
    const opened = await openPhoto(file)
    discardPhoto(); photo.value = opened
    Object.assign(crop, { zoom: 1, x: 0, y: 0 })
  } catch (err) {
    error.value = t(err instanceof ImageError && err.code === 'encode-failed' ? 'settings.profile.errors.encode' : 'settings.profile.errors.decode')
  } finally { busy.value = false }
}

function apply() {
  if (!photo.value) return
  error.value = ''
  try {
    const image = photo.value.render(crop, VIEW)
    if (!canStoreExtra(image.length * 2)) { error.value = t('settings.profile.errors.noSpace'); return }
    settings.state.profile.avatar = { image }
  } catch { error.value = t('settings.profile.errors.encode'); return }
  haptic('select')
  discardPhoto()
  toast.show(t('settings.profile.saved'))
}

function removePhoto() {
  settings.state.profile.avatar = { image: null }
  haptic('select')
}

// ---- drag to move, pinch / wheel / slider / keys to zoom
const pointers = new Map<number, { x: number; y: number }>()
let pinch = 0
const center = (el: HTMLElement, p: { x: number; y: number }) => { const r = el.getBoundingClientRect(); return { x: p.x - r.left - r.width / 2, y: p.y - r.top - r.height / 2 } }
function onDown(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture?.(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) }
}
function onMove(e: PointerEvent) {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const next = { x: e.clientX, y: e.clientY }
  pointers.set(e.pointerId, next)
  if (pointers.size === 1) setCrop({ ...crop, x: crop.x + next.x - prev.x, y: crop.y + next.y - prev.y })
  else if (pointers.size === 2 && pinch > 0) {
    const [a, b] = [...pointers.values()]
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    const c = center(e.currentTarget as HTMLElement, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
    Object.assign(crop, zoomAround(crop, crop.zoom * (d / pinch), c.x, c.y, size.value, VIEW))
    pinch = d
  }
}
function onUp(e: PointerEvent) { pointers.delete(e.pointerId); pinch = 0 }
function onWheel(e: WheelEvent) {
  const c = center(e.currentTarget as HTMLElement, { x: e.clientX, y: e.clientY })
  Object.assign(crop, zoomAround(crop, crop.zoom * Math.exp(-e.deltaY * 0.0015), c.x, c.y, size.value, VIEW))
}
const zoomBy = (delta: number) => Object.assign(crop, zoomAround(crop, crop.zoom + delta, 0, 0, size.value, VIEW))
function onKey(e: KeyboardEvent) {
  const step = e.shiftKey ? 40 : 10
  const move: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
  if (e.key in move) { e.preventDefault(); const [dx, dy] = move[e.key]; setCrop({ ...crop, x: crop.x + dx, y: crop.y + dy }) }
  else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(0.2) }
  else if (e.key === '-') { e.preventDefault(); zoomBy(-0.2) }
}
</script>

<template>
  <BottomSheet :open="open" :title="t('settings.profile.pictureTitle')" @close="emit('close')">
    <div class="flex flex-col gap-6 pb-2">
      <h2 class="font-display text-[1.75rem] leading-none text-ink">{{ photo ? t('settings.profile.cropTitle') : t('settings.profile.pictureTitle') }}</h2>
      <input ref="fileInput" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" data-testid="avatar-file" @change="onFile">

      <!-- Step 2: move and zoom the photo inside the window -->
      <template v-if="photo">
        <p id="crop-help" class="-mt-3 text-sm text-muted">{{ t('settings.profile.cropHelp') }}</p>
        <div class="flex justify-center">
          <div
            class="relative touch-none select-none overflow-hidden rounded-2xl bg-card-deep outline-offset-4" :style="{ width: `${VIEW}px`, height: `${VIEW}px` }"
            role="group" tabindex="0" :aria-label="t('settings.profile.cropArea')" aria-describedby="crop-help" data-testid="avatar-crop"
            @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp" @wheel.prevent="onWheel" @keydown="onKey"
          >
            <img :src="photo.url" alt="" draggable="false" class="pointer-events-none absolute left-1/2 top-1/2 max-w-none" :style="imgStyle" data-testid="avatar-crop-image">
            <svg viewBox="0 0 94 94" class="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
              <path :d="`M0 0H94V94H0Z ${AVATAR_SHAPE_PATH}`" fill="#000" fill-opacity="0.5" fill-rule="evenodd" />
              <path :d="AVATAR_SHAPE_PATH" fill="none" stroke="#fff" stroke-opacity="0.9" stroke-width="0.6" />
            </svg>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <button type="button" class="press flex size-11 shrink-0 items-center justify-center rounded-full bg-card-deep text-ink" :aria-label="t('settings.profile.zoomOut')" @click="zoomBy(-0.25)"><PhMinus :size="20" aria-hidden="true" /></button>
          <input
            type="range" min="1" :max="MAX_ZOOM" step="0.01" :value="crop.zoom" class="h-11 min-w-0 flex-1 accent-ink" :aria-label="t('settings.profile.zoom')"
            :aria-valuetext="`${Math.round(crop.zoom * 100)}%`" data-testid="avatar-zoom"
            @input="Object.assign(crop, zoomAround(crop, Number(($event.target as HTMLInputElement).value), 0, 0, size, VIEW))"
          >
          <button type="button" class="press flex size-11 shrink-0 items-center justify-center rounded-full bg-card-deep text-ink" :aria-label="t('settings.profile.zoomIn')" @click="zoomBy(0.25)"><PhPlus :size="20" aria-hidden="true" /></button>
        </div>
        <p v-if="error" role="alert" class="text-sm text-danger">{{ error }}</p>
        <div class="flex flex-col gap-2">
          <button type="button" class="press min-h-12 rounded-xl bg-ink px-5 text-base text-on-accent" data-testid="avatar-apply" @click="apply">{{ t('settings.profile.apply') }}</button>
          <button type="button" class="press min-h-12 rounded-xl px-5 text-base text-ink" @click="discardPhoto(); error = ''">{{ t('settings.profile.cancel') }}</button>
        </div>
      </template>

      <!-- Step 1: the current picture and where it comes from -->
      <template v-else>
        <div class="flex justify-center"><ProfileAvatar :avatar="settings.state.profile.avatar" :name="name" :size="112" /></div>
        <p class="-mt-3 text-center text-sm text-muted">{{ t('settings.profile.pictureHint') }}</p>
        <p v-if="error" role="alert" class="text-center text-sm text-danger">{{ error }}</p>
        <div class="flex flex-col gap-2">
          <button type="button" class="press min-h-12 rounded-xl bg-ink px-5 text-base text-on-accent disabled:opacity-60" :disabled="busy" data-testid="avatar-upload" @click="fileInput?.click()">
            {{ busy ? t('settings.profile.opening') : hasImage ? t('settings.profile.chooseAnother') : t('settings.profile.upload') }}
          </button>
          <button v-if="hasImage" type="button" class="press min-h-12 rounded-xl bg-card-deep px-5 text-base text-ink" data-testid="avatar-remove" @click="removePhoto">{{ t('settings.profile.remove') }}</button>
          <button type="button" class="press min-h-12 rounded-xl px-5 text-base text-ink" @click="emit('close')">{{ t('settings.profile.done') }}</button>
        </div>
      </template>
    </div>
  </BottomSheet>
</template>
