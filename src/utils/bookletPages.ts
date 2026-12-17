export interface PageSlice { day: number; from: number; to: number } // activities [from, to) of day `day`
export interface PageConfig { pageH: number; firstPageUsed: number; dayH: number; rowH: number }

/**
 * Splits the booklet's days into image pages. A day header always comes with at least one activity, a day that is
 * longer than a page continues on the next one, and the first page has `firstPageUsed` px already taken (cover + stats).
 */
export function layoutBooklet(days: { activities: number }[], cfg: PageConfig): PageSlice[][] {
  const pages: PageSlice[][] = [[]]
  let used = cfg.firstPageUsed
  days.forEach((d, day) => {
    let from = 0
    while (from < d.activities) {
      let room = Math.floor((cfg.pageH - used - cfg.dayH) / cfg.rowH)
      if (room < 1) { pages.push([]); used = 0; room = Math.floor((cfg.pageH - cfg.dayH) / cfg.rowH) }
      const to = Math.min(d.activities, from + Math.max(1, room))
      pages[pages.length - 1].push({ day, from, to })
      used += cfg.dayH + (to - from) * cfg.rowH
      from = to
    }
  })
  return pages
}
