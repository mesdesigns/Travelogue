import { AVATAR_MAX_CHARS, AVATAR_SIZE } from '@/utils/avatar'
import { decode, ImageError, nextQuality } from '@/utils/image'

/**
 * Cropping a profile picture. The person sees a square window (`view` px wide) over the photo and can zoom and drag.
 * `zoom` is 1 (the photo just covers the window) to MAX_ZOOM; `x`/`y` move the photo from the window's center, in window pixels.
 */
export const MAX_ZOOM = 4
export interface Crop { zoom: number; x: number; y: number }
export interface Size { width: number; height: number }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Photo pixels -> window pixels at zoom 1. */
export const coverScale = (img: Size, view: number) => view / Math.min(img.width, img.height)

/** Keeps the photo covering the whole window: no empty strip can ever end up inside the crop. Garbage in (NaN) gives a centered crop. */
export function clampCrop(c: Crop, img: Size, view: number): Crop {
  const zoom = clamp(Number.isFinite(c.zoom) ? c.zoom : 1, 1, MAX_ZOOM)
  const s = coverScale(img, view) * zoom
  const maxX = Math.max(0, (img.width * s - view) / 2)
  const maxY = Math.max(0, (img.height * s - view) / 2)
  return { zoom, x: clamp(Number.isFinite(c.x) ? c.x : 0, -maxX, maxX), y: clamp(Number.isFinite(c.y) ? c.y : 0, -maxY, maxY) }
}

/** Changes the zoom while the point `(px, py)` (window pixels from the window's center) stays under the finger or cursor. */
export function zoomAround(c: Crop, nextZoom: number, px: number, py: number, img: Size, view: number): Crop {
  const from = clampCrop(c, img, view)
  const to = clamp(nextZoom, 1, MAX_ZOOM)
  const k = to / from.zoom
  return clampCrop({ zoom: to, x: px - (px - from.x) * k, y: py - (py - from.y) * k }, img, view)
}

/** The square of the original photo the window shows, in photo pixels. */
export function sourceRect(c: Crop, img: Size, view: number): { sx: number; sy: number; size: number } {
  const k = clampCrop(c, img, view)
  const s = coverScale(img, view) * k.zoom
  const size = view / s
  return { sx: (img.width * s / 2 - view / 2 - k.x) / s, sy: (img.height * s / 2 - view / 2 - k.y) / s, size }
}

/** A photo that has been opened for cropping. `url` is for showing it; `render` makes the final small picture. */
export interface OpenedPhoto { url: string; width: number; height: number; render(c: Crop, view: number): string; close(): void }

export async function openPhoto(file: File): Promise<OpenedPhoto> {
  // No file-type check on purpose: some browsers give photos an empty type, so anything that decodes as an image is accepted.
  const img = await decode(file)
  if (!(img.width > 0 && img.height > 0)) { img.close(); throw new ImageError('decode-failed') }
  const url = URL.createObjectURL(file)
  return {
    url, width: img.width, height: img.height,
    render(c, view) {
      const { sx, sy, size } = sourceRect(c, img, view)
      const canvas = document.createElement('canvas')
      canvas.width = AVATAR_SIZE; canvas.height = AVATAR_SIZE
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new ImageError('encode-failed')
      ctx.imageSmoothingQuality = 'high'
      ctx.fillStyle = '#fff' // JPEG has no transparency
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
      ctx.drawImage(img.source, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
      let quality: number | null = 0.86
      while (quality !== null) {
        const out = canvas.toDataURL('image/jpeg', quality)
        if (!out.startsWith('data:image/jpeg')) throw new ImageError('encode-failed')
        if (out.length <= AVATAR_MAX_CHARS) return out
        quality = nextQuality(quality)
      }
      throw new ImageError('encode-failed')
    },
    close() { URL.revokeObjectURL(url); img.close() },
  }
}
