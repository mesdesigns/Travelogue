import { expect, test, type Page } from '@playwright/test'

const d = new Date()
const iso = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const trip = {
  id: 't1', destination: 'Lisbon', code: 'LIS', start: iso(-1), end: iso(3), colorIndex: 3, createdAt: 1,
  activities: [], ideas: [], todos: [{ id: 'td1', title: 'Pack charger', done: false }, { id: 'td2', title: 'Print tickets', done: false }],
}

/**
 * Where the to-do form is before `action`, halfway through the row's height animation, and after it. The animation is
 * paused and moved to its middle instead of being sampled over time, so a busy machine that drops frames changes nothing.
 */
async function formTravel(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const section = document.querySelector('#todo-heading')!.closest('section')!
    const form = section.querySelector('form')!
    const top = () => form.getBoundingClientRect().top + scrollY
    const w = window as any
    w.__start = top(); w.__mid = null
    const watch = () => {
      const fold = [...section.querySelectorAll('li')].flatMap((li) => li.getAnimations()).find((a) => (a as CSSTransition).transitionProperty === 'grid-template-rows')
      if (!fold) return void requestAnimationFrame(watch)
      // all of the row's transitions together: its height and the margin that cancels the list gap
      const all = (fold.effect as KeyframeEffect).target!.getAnimations()
      for (const a of all) { a.pause(); a.currentTime = Number(a.effect!.getTiming().duration) * 0.15 }
      w.__mid = top()
      for (const a of all) a.play()
    }
    watch()
  })
  await action()
  await page.waitForFunction(() => (window as any).__mid !== null, undefined, { timeout: 5000 })
  await page.waitForTimeout(1000)
  return page.evaluate(() => { const w = window as any; const form = document.querySelector('#todo-heading')!.closest('section')!.querySelector('form')!; return { start: w.__start as number, mid: w.__mid as number, end: form.getBoundingClientRect().top + scrollY } })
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
  expect(r.mid, 'still on its way during the animation').toBeGreaterThan(r.start + 5)
  expect(r.mid).toBeLessThan(r.end - 5)
})

test('finishing a to-do: the form below glides up instead of snapping', async ({ page }) => {
  const r = await formTravel(page, async () => { await page.getByRole('checkbox', { name: /Pack charger/ }).click() })
  expect(r.start - r.end).toBeGreaterThan(40)
  expect(r.mid, 'still on its way during the animation').toBeLessThan(r.start - 5)
  expect(r.mid).toBeGreaterThan(r.end + 5)
})
