import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

const SETTINGS = 'travelogue-v2-settings'
const TRIPS = 'travelogue-v2-trips'

/** A fake Notification API that records what the app shows (a headless browser cannot grant the real permission prompt). */
async function fakeNotifications(page: Page, permission: 'granted' | 'default' | 'denied') {
  await page.addInitScript((perm) => {
    const shown: { title: string; body?: string; tag?: string }[] = [];
    (window as unknown as { __shown: typeof shown }).__shown = shown
    class FakeNotification {
      static permission = perm
      static async requestPermission() { return FakeNotification.permission }
      constructor(title: string, o: NotificationOptions = {}) { shown.push({ title, body: o.body, tag: o.tag }) }
    }
    Object.defineProperty(window, 'Notification', { value: FakeNotification, configurable: true })
    ServiceWorkerRegistration.prototype.showNotification = async function (title: string, o: NotificationOptions = {}) { shown.push({ title, body: o.body, tag: o.tag }) }
  }, permission)
}
const shown = (page: Page) => page.evaluate(() => (window as unknown as { __shown: { title: string; body?: string; tag?: string }[] }).__shown)

async function seed(page: Page, reminders: Record<string, unknown> = {}) {
  await page.addInitScript(([s, t, r]) => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem(s as string, JSON.stringify({ onboarded: true, reminders: r }))
    localStorage.setItem(t as string, JSON.stringify({ version: 1, selectedId: null, trips: [{
      id: 'b', destination: 'Berlin', code: 'BER', start: '2026-12-19', end: '2026-12-22', colorIndex: 0, createdAt: 1, ideas: [], todos: [],
      activities: [{ id: 'a1', title: 'Museum', date: '2026-12-21', category: 'culture', done: false }],
    }] }))
  }, [SETTINGS, TRIPS, reminders] as const)
}

test('a due reminder is shown once as a system notification', async ({ page }) => {
  await fakeNotifications(page, 'granted')
  await seed(page, { enabled: true, dailyStamp: true, stampTime: '18:00' })
  await page.clock.install({ time: new Date('2026-12-21T18:05:00') })
  await page.goto('/')
  await expect.poll(() => shown(page)).toEqual([expect.objectContaining({ title: 'Berlin: stamp your day', tag: 'stamp:b:2026-12-21' })])
  await page.clock.runFor(120_000) // two more minutes of checks: still just one
  expect(await shown(page)).toHaveLength(1)
})

test('nothing is shown while the permission is missing, and the switch asks for it', async ({ page }) => {
  await fakeNotifications(page, 'default')
  await seed(page, { enabled: true, dailyStamp: true, stampTime: '18:00' })
  await page.clock.install({ time: new Date('2026-12-21T18:05:00') })
  await page.goto('/#/settings/reminders')
  expect(await shown(page)).toEqual([])
  await expect(page.getByRole('button', { name: 'Allow notifications' })).toBeVisible()
})

test('a blocked permission is explained, not hidden', async ({ page }) => {
  await fakeNotifications(page, 'denied')
  await seed(page, { enabled: true })
  await page.goto('/#/settings/reminders')
  await expect(page.getByText(/Notifications are blocked/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send a test notification' })).toHaveCount(0)
})

test('the test button shows a notification', async ({ page }) => {
  await fakeNotifications(page, 'granted')
  await seed(page, { enabled: true })
  await page.goto('/#/settings/reminders')
  await page.getByRole('button', { name: 'Send a test notification' }).click()
  await expect.poll(() => shown(page)).toEqual([expect.objectContaining({ title: 'Reminders are on' })])
})
