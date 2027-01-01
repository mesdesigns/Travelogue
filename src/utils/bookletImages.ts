import { DEFAULT_BRAND, TILE_LIGHT, onColor } from '@/utils/brand'
import { layoutBooklet } from '@/utils/bookletPages'

export interface BookletImageModel {
  title: string
  range: string
  destination: string
  color: string
  cover?: string
  stats: { label: string; value: number }[]
  /** what the trip cost, ready to print ("Trip total €119"); empty without prices */
  total?: string
  days: { label: string; badge: string; total?: string; activities: { title: string; sub: string; photo?: string }[] }[]
  emptyText: string
  /** page footer, e.g. "Travelogue" */
  brand: string
}

export const PAGE_W = 1080
export const PAGE_H = 1620
const M = 64 // margin
const COVER_H = 420, STATS_H = 190, HEAD_H = 230
const DAY_H = 120, ROW_H = 132, FOOT_H = 90
const FONT = '"Bricolage Grotesque Variable", system-ui, -apple-system, "Segoe UI", sans-serif'
const DISPLAY = '"Yeseva One", Georgia, serif'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img); img.onerror = () => resolve(null)
    img.src = src
  })
}
function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text
  let s = text
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1)
  return `${s.trimEnd()}…`
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}

/** Draws the booklet as a series of PNG pages (cover and stats first, then the stamped activities by day). */
export async function renderBookletImages(m: BookletImageModel): Promise<Blob[]> {
  // fonts are only fetched once something uses them, so ask for the ones the pages draw with
  try {
    await Promise.all([`64px ${DISPLAY}`, `600 34px ${FONT}`, `700 40px ${FONT}`, `500 28px ${FONT}`].map((f) => document.fonts.load(f)))
    await document.fonts.ready
  } catch { /* system fonts will do */ }
  const cover = m.cover ? await loadImage(m.cover) : null
  const photos = new Map<string, HTMLImageElement>() // activity photos, drawn as a thumbnail at the end of their row
  await Promise.all(m.days.flatMap((d) => d.activities).filter((a) => a.photo).map(async (a) => { const img = await loadImage(a.photo!); if (img) photos.set(a.photo!, img) }))
  const layout = layoutBooklet(m.days.map((d) => ({ activities: d.activities.length })), {
    pageH: PAGE_H - FOOT_H, firstPageUsed: HEAD_H + COVER_H + STATS_H, dayH: DAY_H, rowH: ROW_H,
  })
  const blobs: Blob[] = []
  for (let p = 0; p < layout.length; p++) {
    const canvas = document.createElement('canvas')
    canvas.width = PAGE_W; canvas.height = PAGE_H
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('no-canvas')
    ctx.fillStyle = TILE_LIGHT; ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    let y = 0
    if (p === 0) {
      ctx.fillStyle = DEFAULT_BRAND; ctx.textBaseline = 'alphabetic'
      ctx.font = `64px ${DISPLAY}`; ctx.fillText(fitText(ctx, m.title, PAGE_W - 2 * M), M, 130)
      ctx.fillStyle = '#6b6258'; ctx.font = `600 34px ${FONT}`; ctx.fillText(m.range, M, 190)
      if (m.total) { ctx.textAlign = 'right'; ctx.fillStyle = DEFAULT_BRAND; ctx.fillText(m.total, PAGE_W - M, 190); ctx.textAlign = 'left' }
      y = HEAD_H
      ctx.save(); roundRect(ctx, M, y, PAGE_W - 2 * M, COVER_H - 30, 28); ctx.clip()
      if (cover) {
        const w = PAGE_W - 2 * M, h = COVER_H - 30, k = Math.max(w / cover.width, h / cover.height)
        ctx.drawImage(cover, M + (w - cover.width * k) / 2, y + (h - cover.height * k) / 2, cover.width * k, cover.height * k)
      } else {
        ctx.fillStyle = m.color; ctx.fillRect(M, y, PAGE_W - 2 * M, COVER_H)
        ctx.fillStyle = onColor(m.color); ctx.font = `72px ${DISPLAY}`; ctx.textAlign = 'center'
        ctx.fillText(fitText(ctx, m.destination, PAGE_W - 3 * M), PAGE_W / 2, y + COVER_H / 2 - 4); ctx.textAlign = 'left'
      }
      ctx.restore()
      y += COVER_H
      const bw = (PAGE_W - 2 * M - 2 * 24) / 3
      m.stats.forEach((s, i) => {
        const x = M + i * (bw + 24)
        ctx.fillStyle = DEFAULT_BRAND; roundRect(ctx, x, y, bw, STATS_H - 40, 28); ctx.fill()
        ctx.fillStyle = '#d6cec4'; ctx.textAlign = 'center'
        ctx.font = `700 72px ${FONT}`; ctx.fillText(String(s.value), x + bw / 2, y + 86)
        ctx.font = `500 28px ${FONT}`; ctx.fillText(s.label, x + bw / 2, y + 132); ctx.textAlign = 'left'
      })
      y += STATS_H
    }
    if (!m.days.length && p === 0) {
      ctx.fillStyle = '#6b6258'; ctx.font = `500 34px ${FONT}`; ctx.fillText(m.emptyText, M, y + 40)
    }
    for (const sl of layout[p]) {
      const day = m.days[sl.day]
      // right to left: the day badge, the day's total beside it, and the date takes what is left
      ctx.font = `600 26px ${FONT}`
      const bw = ctx.measureText(day.badge).width + 40
      let taken = bw
      if (day.total) {
        ctx.fillStyle = '#6b6258'; ctx.textAlign = 'right'; ctx.fillText(day.total, PAGE_W - M - bw - 24, y + 64); ctx.textAlign = 'left'
        taken += ctx.measureText(day.total).width + 24
      }
      ctx.fillStyle = DEFAULT_BRAND; ctx.font = `700 40px ${FONT}`; ctx.fillText(fitText(ctx, day.label, PAGE_W - 2 * M - taken - 24), M, y + 66)
      ctx.font = `600 26px ${FONT}`
      ctx.fillStyle = m.color; roundRect(ctx, PAGE_W - M - bw, y + 28, bw, 52, 26); ctx.fill()
      ctx.fillStyle = onColor(m.color); ctx.fillText(day.badge, PAGE_W - M - bw + 20, y + 64)
      y += DAY_H
      for (const a of day.activities.slice(sl.from, sl.to)) {
        ctx.fillStyle = '#e4e0db'; roundRect(ctx, M, y, PAGE_W - 2 * M, ROW_H - 20, 28); ctx.fill()
        ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(M + 56, y + (ROW_H - 20) / 2, 22, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = onColor(m.color); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.beginPath(); ctx.moveTo(M + 46, y + (ROW_H - 20) / 2); ctx.lineTo(M + 53, y + (ROW_H - 20) / 2 + 8); ctx.lineTo(M + 67, y + (ROW_H - 20) / 2 - 8); ctx.stroke()
        const rowH = ROW_H - 20, thumb = photos.get(a.photo ?? '')
        if (thumb) {
          const size = rowH - 20, px = PAGE_W - M - 14 - size, k = Math.max(size / thumb.width, size / thumb.height)
          ctx.save(); roundRect(ctx, px, y + 10, size, size, 18); ctx.clip()
          ctx.drawImage(thumb, px + (size - thumb.width * k) / 2, y + 10 + (size - thumb.height * k) / 2, thumb.width * k, thumb.height * k)
          ctx.restore()
        }
        const tx = M + 110, tw = PAGE_W - 2 * M - 110 - 28 - (thumb ? rowH - 6 : 0)
        ctx.fillStyle = DEFAULT_BRAND; ctx.font = `600 36px ${FONT}`; ctx.fillText(fitText(ctx, a.title, tw), tx, y + (a.sub ? 50 : 66))
        if (a.sub) { ctx.fillStyle = '#6b6258'; ctx.font = `500 28px ${FONT}`; ctx.fillText(fitText(ctx, a.sub, tw), tx, y + 88) }
        y += ROW_H
      }
    }
    ctx.fillStyle = '#6b6258'; ctx.font = `500 26px ${FONT}`; ctx.textAlign = 'center'
    ctx.fillText(layout.length > 1 ? `${m.brand}  ·  ${p + 1} / ${layout.length}` : m.brand, PAGE_W / 2, PAGE_H - 40); ctx.textAlign = 'left'
    blobs.push(await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/png')))
  }
  return blobs
}

/** Safe file names like "Paris-2027-1.png". */
export function imageFileNames(title: string, count: number): string[] {
  const base = title.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'booklet'
  return Array.from({ length: count }, (_, i) => `${base}${count > 1 ? `-${i + 1}` : ''}.png`)
}
