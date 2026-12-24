import { expect, test, type Page } from '@playwright/test'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1,
  activities: [], ideas: [], todos: [{ id: 'td1', title: 'Pack charger', done: false }, { id: 'td2', title: 'Print tickets', done: false }],
}

/** Largest single-frame vertical step of the to-do form while `action` runs, plus where it started and ended. */
async function formTravel(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const form = document.querySelector('#todo-heading')!.closest('section')!.querySelector('form')!
    const w = window as any
    w.__steps = []; w.__stop = false
    let last = form.getBoundingClientRect().top + scrollY
    w.__start = last
    const tick = () => { const y = form.getBoundingClientRect().top + scrollY; if (y !== last) w.__steps.push(Math.abs(y - last)); last = y; w.__end = y; if (!w.__stop) requestAnimationFrame(tick) }
    tick()
  })
  await action()
  await page.waitForTimeout(1600)
  return page.evaluate(() => { const w = window as any; w.__stop = true; return { start: w.__start as number, end: w.__end as number, max: Math.max(0, ...(w.__steps as number[])) } })
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.addInitScript((t) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
  }, trip)
  await page.goto('/#/trip/t1')
  await expect(page.getByRole('checkbox', { name: /Pack charger/ })).toBeVisible()
  await page.waitForTimeout(500)
})

// Adding or finishing a to-do used to move the add-field and the "Completed" button below it by a whole row in one frame.
test('adding a to-do: the form below glides down by one row instead of snapping', async ({ page }) => {
  const r = await formTravel(page, async () => { await page.getByPlaceholder('Add a to-do…').fill('Buy SIM'); await page.keyboard.press('Enter') })
  expect(r.end - r.start).toBeGreaterThan(40)
  expect(r.max, 'biggest one-frame jump (px)').toBeLessThan(20)
})

test('finishing a to-do: the form below glides up instead of snapping', async ({ page }) => {
  const r = await formTravel(page, async () => { await page.getByRole('checkbox', { name: /Pack charger/ }).click() })
  expect(r.start - r.end).toBeGreaterThan(40)
  expect(r.max, 'biggest one-frame jump (px)').toBeLessThan(20)
})
