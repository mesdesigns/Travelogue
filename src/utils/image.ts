// Client-side image helpers: shrink a photo to a small JPEG data URL so it fits in localStorage.

export const COVER_MAX_EDGE = 1200
export const COVER_QUALITY = 0.82
/** If the encoded cover is still bigger than this (data URL chars) we re-encode at lower quality. */
export const COVER_TARGET_CHARS = 450_000

/** Activity photos are small: a trip can have many of them and they all live in localStorage. */
export const PHOTO_MAX_EDGE = 900
export const PHOTO_QUALITY = 0.78
export const PHOTO_TARGET_CHARS = 140_000

export type ImageErrorCode = 'not-image' | 'decode-failed' | 'encode-failed'
export class ImageError extends Error {
  constructor(public code: ImageErrorCode) { super(code) }
}

export interface Size { width: number; height: number }

/** Scale `width x height` down (never up) so its longer edge is at most `maxEdge`. Always >= 1px. */
export function fitWithin(width: number, height: number, maxEdge = COVER_MAX_EDGE): Size {
  if (!(width > 0) || !(height > 0)) return { width: 1, height: 1 }
  const longest = Math.max(width, height)
  if (longest <= maxEdge) return { width: Math.round(width), height: Math.round(height) }
  const k = maxEdge / longest
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** Next JPEG quality to try when the result is too big, or null once we should give up. */
export function nextQuality(current: number, minQuality = 0.4): number | null {
  const next = Math.round((current - 0.12) * 100) / 100
  return next < minQuality ? null : next
}

/** Rough number of bytes a data URL occupies in storage (base64 payload only). */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding)
}

export async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch { /* fall through to <img> (older Safari) */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new ImageError('decode-failed')
  }
}

/** Resize + compress an image file to a JPEG data URL (longer edge <= maxEdge). */
export async function fileToCoverDataURL(file: File, opts: { maxEdge?: number; quality?: number; targetChars?: number } = {}): Promise<string> {
  if (!file.type.startsWith('image/')) throw new ImageError('not-image')
  const img = await decode(file)
  try {
    const { width, height } = fitWithin(img.width, img.height, opts.maxEdge ?? COVER_MAX_EDGE)
    const canvas = document.createElement('canvas')
    canvas.width = width; canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImageError('encode-failed')
    ctx.fillStyle = '#fff' // JPEG has no alpha
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img.source, 0, 0, width, height)
    let quality: number | null = opts.quality ?? COVER_QUALITY
    let out = ''
    while (quality !== null) {
      out = canvas.toDataURL('image/jpeg', quality)
      if (!out.startsWith('data:image/jpeg')) throw new ImageError('encode-failed')
      if (out.length <= (opts.targetChars ?? COVER_TARGET_CHARS)) break
      quality = nextQuality(quality)
    }
    return out
  } finally {
    img.close()
  }
}

/**
 * Best-effort check that localStorage can take `extraChars` more characters, by writing and removing a probe.
 * The trips key is rewritten (not appended), so this slightly over-estimates, which is the safe direction.
 */
export function canStoreExtra(extraChars: number, key = 'travelogue-v2-probe'): boolean {
  try {
    localStorage.setItem(key, 'x'.repeat(Math.max(1, extraChars)))
    localStorage.removeItem(key)
    return true
  } catch {
    try { localStorage.removeItem(key) } catch { /* ignore */ }
    return false
  }
}
