import { expect, test } from '@playwright/test'

// The to-do stamp (a scalloped shape) used to get the round "state layer" veil of any button, so on hover the shape
// seemed to turn into a circle. The veil must follow the shape itself, and the shape turns a little instead.
const pad = (n: number) => String(n).padStart(2, '0')
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

test.describe('to-do stamp hover', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!!info.project.use.isMobile, 'hover is for mouse devices')
    const trip = { id: 't1', destination: 'Paris', code: 'PAR', start: plus(-1), end: plus(3), colorIndex: 0, createdAt: 1, activities: [], ideas: [], todos: [{ id: 'd1', title: 'Pack clothes', done: false }] }
    await page.addInitScript((t) => {
      localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true }))
      localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: t.id }))
    }, trip)
    await page.goto('/#/trip/t1')
  })

  test('hovering does not paint a circle behind the shape; the shape itself shows the veil and turns', async ({ page }) => {
    const box = page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' })
    await box.hover()
    await expect(box.locator('svg')).not.toHaveCSS('rotate', 'none') // the stamp turns on hover
    expect(await box.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe('none') // no round state layer on the button
    await expect(box.locator('svg path').nth(1)).toHaveCSS('opacity', /^0\.0[6-9]/) // a veil in the shape's own outline
  })

  test('at rest the stamp is still and unveiled', async ({ page }) => {
    const box = page.getByRole('checkbox', { name: 'Mark “Pack clothes” as done' })
    await page.mouse.move(0, 0)
    await expect(box.locator('svg')).toHaveCSS('rotate', 'none')
    await expect(box.locator('svg path').nth(1)).toHaveCSS('opacity', '0')
  })
})
