import { expect, test, type Page } from '@playwright/test'
import { openIdeas } from '../helpers/dock'
import { useDrawerLayout } from '../helpers/viewport'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }

async function seed(page: Page, extra: Record<string, unknown> = {}) {
  const trip = { id: 't1', destination: 'Paris', code: 'PAR', start: plus(0), end: plus(4), colorIndex: 0, activities: [], ideas: [{ id: 'i1', title: 'Louvre', category: 'culture' }], todos: [], createdAt: 1 }
  await page.addInitScript(([t, ex]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, ...(ex as object) }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, trips: [t], selectedId: (t as { id: string }).id }))
  }, [trip, extra] as const)
}

// Every drawer, sheet and dialog closes when the area outside it is tapped. Closing must be deliberate, though:
// pressing inside a sheet and letting go outside (selecting text, a slipped thumb) must not throw the sheet away.
test.describe('closing drawers by tapping outside', () => {
  test.beforeEach(({ page }) => useDrawerLayout(page)) // the drawer layout is for narrow windows; wide-layout.spec.ts covers the panes
  test('the idea tray stays open while the day is used: tapping outside does not close it, its button does', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('heading', { name: 'Ideas' }).click() // inside: stays
    await expect(drawer).toBeVisible()
    await page.getByRole('heading', { name: 'Days', level: 1 }).click() // outside: the day is meant to be used beside it
    await expect(drawer).toBeVisible()
    await drawer.getByRole('button', { name: 'Close ideas' }).first().click()
    await expect(drawer).toBeHidden()
  })

  test('the Ideas chip toggles it', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
    await page.getByRole('button', { name: /^Ideas, 1 saved/ }).click()
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeHidden()
    await page.getByRole('button', { name: /^Ideas, 1 saved/ }).click()
    await expect(page.getByRole('region', { name: 'Ideas', exact: true })).toBeVisible()
  })

  test('the idea drawer does not close while an idea is being dragged or scrolled', async ({ page }) => {
    await seed(page)
    await page.goto('/#/trip/t1/planner')
    await openIdeas(page)
    const drawer = page.getByRole('region', { name: 'Ideas', exact: true })
    await expect(drawer).toBeVisible()
    await page.mouse.move(200, 150); await page.mouse.down(); await page.mouse.move(200, 220, { steps: 6 }); await page.mouse.up() // a scroll, not a tap
    await expect(drawer).toBeVisible()
  })

  test('a sheet closes on a tap on the dimmed area, but not when a press that started inside ends there', async ({ page }) => {
    await seed(page)
    await page.goto('/#/')
    await page.getByRole('button', { name: /add trip/i }).first().click()
    const sheet = page.getByRole('dialog', { name: 'Add trip' })
    await expect(sheet).toBeVisible()
    const box = (await sheet.boundingBox())!
    const input = sheet.getByLabel('Destination')
    const inBox = (await input.boundingBox())!
    await page.mouse.move(inBox.x + 20, inBox.y + inBox.height / 2); await page.mouse.down()
    await page.mouse.move(Math.max(4, box.x / 2), 8, { steps: 4 }); await page.mouse.up() // press inside, let go on the dimmed area
    await expect(sheet).toBeVisible()
    await page.mouse.click(Math.max(4, box.x / 2), 8) // a real tap outside
    await expect(sheet).toBeHidden()
  })

  test('the profile picture sheet closes with a tap outside', async ({ page }) => {
    await seed(page, { account: { name: 'me@x.test', server: 'https://x.test' } })
    await page.goto('/#/settings')
    await page.getByTestId('avatar-button').click()
    const sheet = page.getByRole('dialog', { name: 'Profile picture' })
    await expect(sheet).toBeVisible()
    await page.mouse.click(10, 10)
    await expect(sheet).toBeHidden()
  })
})
