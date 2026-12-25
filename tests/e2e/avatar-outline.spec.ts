import { expect, test, type Page } from '@playwright/test'

const PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

async function seed(page: Page, layoutMode: 'mobile' | 'desktop') {
  await page.addInitScript(([pic, mode]) => {
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, layoutMode: mode, account: { name: 'a@b.c', server: 'x.example.com' }, profile: { displayName: 'Me', avatar: { image: pic } }, partner: { name: 'Sam', avatar: pic } }))
    localStorage.setItem('travelogue-v2-trips', JSON.stringify({ version: 1, selectedId: 'a', trips: [{ id: 'a', destination: 'Lisbon', code: 'LIS', start: '2030-05-01', end: '2030-05-04', colorIndex: 0, color: '#2a4d8f', activities: [], ideas: [], todos: [], createdAt: 1, shared: true }] }))
  }, [PIC, layoutMode] as const)
}

test('shared-trip badge: the outline follows the avatar shape, no disc behind it', async ({ page }) => {
  await seed(page, 'mobile')
  await page.goto('/#/trip/a')
  const pair = page.getByTestId('avatar-pair').first()
  await expect(pair).toBeVisible()
  const backgrounds = await pair.evaluate((el) => [...el.children].map((c) => getComputedStyle(c).backgroundColor))
  expect(backgrounds).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'])
  await expect(pair.getByTestId('avatar-outline')).toHaveCount(2)
})

test('desktop sidebar: the partner picture has a shaped outline, not a round ring', async ({ page }) => {
  await seed(page, 'desktop')
  await page.goto('/#/settings')
  const partner = page.getByTestId('settings-profile').getByTestId('partner-avatar-small')
  await expect(partner).toBeVisible()
  expect(await partner.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none')
  await expect(partner.getByTestId('avatar-outline')).toHaveCount(1)
})
