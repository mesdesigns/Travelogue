import { expect, test, type Page } from '@playwright/test'

async function seed(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('__seeded')) return
    localStorage.setItem('__seeded', '1')
    localStorage.setItem('travelogue-v2-settings', JSON.stringify({ onboarded: true, account: { name: 'me@x.test', server: 'https://x.test' }, profile: { displayName: 'Dana', avatar: { glyph: 'fox', color: '#2a4d8f' } } }))
  })
}
/** A 600x300 test photo (left half red, right half blue), made in the page so no fixture file is needed. */
async function photo(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 300
    const g = c.getContext('2d')!
    g.fillStyle = '#d00'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#00d'; g.fillRect(300, 0, 300, 300)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name: 'holiday.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }
}

test.describe('profile picture upload', () => {
  test('no icons are offered, a photo can be cropped, is applied, survives a reload and old icon avatars show the initial', async ({ page }) => {
    await seed(page)
    await page.goto('/#/settings')
    // an old icon avatar from an earlier version is shown as the first letter of the name, not as an icon
    await expect(page.getByTestId('avatar-button').locator('[data-testid=avatar-image]')).toHaveCount(0)
    await page.getByTestId('avatar-button').click()
    const sheet = page.getByRole('dialog', { name: 'Profile picture' })
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('radio')).toHaveCount(0)
    await expect(sheet.getByTestId('avatar-remove')).toHaveCount(0)

    await sheet.getByTestId('avatar-file').setInputFiles(await photo(page))
    await expect(sheet.getByRole('heading', { name: 'Crop your picture' })).toBeVisible()
    const crop = sheet.getByTestId('avatar-crop')
    const img = sheet.getByTestId('avatar-crop-image')
    const before = await img.boundingBox()
    expect(before!.width).toBeCloseTo(512, 0) // 600x300 covers the 256px window: 512x256
    // zoom in with the slider and with the keyboard, then move to the right edge
    await sheet.getByTestId('avatar-zoom').fill('2')
    expect((await img.boundingBox())!.width).toBeCloseTo(1024, 0)
    await crop.focus()
    for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowRight') // the view moves right (the photo slides left), clamped at the photo's edge
    const box = (await img.boundingBox())!, win = (await crop.boundingBox())!
    expect(box.x + box.width).toBeCloseTo(win.x + win.width, 0) // stopped exactly at the photo's right edge
    expect(box.x).toBeLessThanOrEqual(win.x + 1) // and no empty strip on the left

    await sheet.getByTestId('avatar-apply').click()
    await expect(sheet.getByRole('heading', { name: 'Profile picture' })).toBeVisible()
    const shown = page.getByTestId('avatar-button').locator('[data-testid=avatar-image]').first()
    await expect(shown).toHaveAttribute('href', /^data:image\/jpeg;base64,/)
    // what was cropped is the right (blue) side
    const px = await page.evaluate(async () => {
      const href = document.querySelector('[data-testid=avatar-image]')!.getAttribute('href')!
      const im = new Image(); im.src = href; await im.decode()
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
      const g = c.getContext('2d')!; g.drawImage(im, 0, 0)
      return { w: im.width, h: im.height, data: Array.from(g.getImageData(im.width / 2, im.height / 2, 1, 1).data) }
    })
    expect([px.w, px.h]).toEqual([256, 256])
    expect(px.data[2]).toBeGreaterThan(150); expect(px.data[0]).toBeLessThan(80)

    // "Profile picture updated" lies over Done for a few seconds and stays while the mouse rests on it: move away and let it go
    await page.mouse.move(0, 0)
    await expect(page.locator('[data-toast]')).toHaveCount(0, { timeout: 10_000 })
    await sheet.getByRole('button', { name: 'Done' }).click()
    await page.reload()
    await expect(page.getByTestId('avatar-button').locator('[data-testid=avatar-image]').first()).toHaveAttribute('href', /^data:image\/jpeg/)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-settings')!).profile.avatar)
    expect(stored.image).toMatch(/^data:image\/jpeg;base64,/)

    // removing goes back to the initial
    await page.getByTestId('avatar-button').click()
    await page.getByTestId('avatar-remove').click()
    await expect(page.getByTestId('avatar-button').locator('[data-testid=avatar-image]')).toHaveCount(0)
  })

  test('cancelling the crop keeps the old picture, and a file that is not an image shows a message', async ({ page }) => {
    await seed(page)
    await page.goto('/#/settings')
    await page.getByTestId('avatar-button').click()
    const sheet = page.getByRole('dialog', { name: 'Profile picture' })
    await sheet.getByTestId('avatar-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
    await expect(sheet.getByRole('alert')).toContainText('could not be read')
    await sheet.getByTestId('avatar-file').setInputFiles(await photo(page))
    await sheet.getByRole('button', { name: 'Cancel' }).click()
    await expect(sheet.getByRole('heading', { name: 'Profile picture' })).toBeVisible()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('travelogue-v2-settings')!).profile.avatar)
    expect(stored.image ?? null).toBeNull()
  })
})
