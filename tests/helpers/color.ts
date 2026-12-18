import type { Locator } from '@playwright/test'

/** There are no ready-made trip colours: open the custom tile, type a hex code and press Done (which also saves it as a swatch). */
export async function mixColor(sheet: Locator, hex: string) {
  await sheet.getByTestId('color-custom').click()
  const editor = sheet.getByTestId('color-editor')
  await sheet.page().waitForTimeout(450) // the mixer unfolds (~300ms); typing into it mid-way is lost
  await editor.getByLabel('Hex code').fill(hex)
  await editor.getByRole('button', { name: 'Done' }).click()
}
