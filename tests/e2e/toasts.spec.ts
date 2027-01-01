import { expect, test, type Page } from '@playwright/test'
import { openIdeas } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1, activities: [], ideas: [],
  todos: [{ id: 'd1', title: 'Pack clothes', done: false }, { id: 'd2', title: 'Book taxi', done: false }],
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
  await page.goto('/#/trip/t1')
})

const check = (page: Page, title: string) => page.getByRole('checkbox', { name: `Mark “${title}” as done` }).click()
const toastFor = (page: Page, title: string) => page.getByRole('status').filter({ hasText: title })
const done = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('travelogue-v2-trips')!).trips[0].todos as { done: boolean }[]).map((x) => x.done))
/** Stretch the toast's own transitions so the in-between states can be looked at without racing them. */
const slowToasts = (page: Page) => page.addStyleTag({ content: '[role="status"], [role="status"] * { transition-duration: 4s !important }' })

test('fades in instead of popping up', async ({ page }) => {
  await slowToasts(page)
  await check(page, 'Pack clothes')
  const opacity = await toastFor(page, 'Pack clothes').evaluate((el) => {
    let o = 1
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity)
    return o
  })
  expect(opacity).toBeLessThan(0.9)
})

test('a new toast does not squeeze in beside the one that is leaving', async ({ page }) => {
  await slowToasts(page)
  await check(page, 'Pack clothes')
  await check(page, 'Book taxi')
  const next = toastFor(page, 'Book taxi')
  await expect(toastFor(page, 'Pack clothes')).toHaveCount(1) // still on its way out
  const box = await next.evaluate((el) => ({ w: (el as HTMLElement).offsetWidth, left: (el as HTMLElement).getBoundingClientRect().left, right: (el as HTMLElement).getBoundingClientRect().right }))
  const vw = page.viewportSize()!.width
  expect(box.w).toBeGreaterThanOrEqual(Math.min(338, vw - 32) - 1)
  expect(Math.abs((box.left + box.right) / 2 - vw / 2)).toBeLessThan(vw * 0.04) // centered (the enter scale keeps the middle)
})

test('tapping Undo on the leaving toast never undoes the newer action', async ({ page }) => {
  await slowToasts(page)
  await check(page, 'Pack clothes')
  const oldUndo = await toastFor(page, 'Pack clothes').getByRole('button', { name: 'Undo' }).elementHandle()
  await check(page, 'Book taxi')
  await expect(toastFor(page, 'Book taxi')).toBeVisible()
  await oldUndo!.evaluate((b) => (b as HTMLButtonElement).click())
  await page.waitForTimeout(100)
  expect((await done(page))[1]).toBe(true)
  await expect(toastFor(page, 'Book taxi')).toBeVisible()
})

test('swiping a toast away does not take the next one with it', async ({ page }) => {
  await check(page, 'Pack clothes')
  const first = toastFor(page, 'Pack clothes')
  await page.waitForTimeout(600)
  const b = (await first.boundingBox())!
  await page.mouse.move(b.x + 30, b.y + b.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + 150, b.y + b.height / 2, { steps: 6 })
  // release and replace within the fly-out window, in one go so the timing does not depend on the test runner
  const release = page.mouse.up()
  await page.getByRole('checkbox', { name: 'Mark “Book taxi” as done' }).evaluate((el) => setTimeout(() => (el as HTMLElement).click(), 40))
  await release
  await page.waitForTimeout(700)
  await expect(toastFor(page, 'Book taxi')).toBeVisible()
})

test('stays while keyboard focus is in it, even after the pointer leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a pointer that hovers')
  await check(page, 'Pack clothes')
  const toast = toastFor(page, 'Pack clothes')
  await page.waitForTimeout(600)
  await toast.getByRole('button', { name: 'Undo' }).focus()
  await toast.hover()
  await page.mouse.move(5, 5)
  await page.waitForTimeout(6500)
  await expect(toast).toBeVisible()
})

test('using a toast does not close the ideas drawer underneath', async ({ page }) => {
  await useDrawerLayout(page)
  await check(page, 'Pack clothes')
  await openIdeas(page)
  await toastFor(page, 'Pack clothes').getByRole('button', { name: 'Dismiss' }).click()
  await page.waitForTimeout(600)
  await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
})
