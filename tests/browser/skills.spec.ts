import { test, expect } from '@playwright/test'
import { button, collectErrors, playSolo, shortcuts, skip, tap } from './helpers'

test('Husky używa skrótów, odwiedza sąsiada, awansuje i wygrywa bez budowania i gryzienia', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await playSolo(page, 'Husky')
  await shortcuts(page, ['q', 'w', 'r', 'bark'])
  await tap(page, 'Q · Ałuuu')
  await expect(page.locator('.aim-note')).toBeVisible()
  await page.touchscreen.tap(200, 280)
  await expect(page.locator('.toast')).toContainText('cel')
  await expect(page.locator('.shortcut.q .cool-cover')).toHaveCount(0)
  await tap(page, 'E · Nie idę')
  await expect(page.locator('.shortcut.w .cool-cover')).toBeVisible()
  await tap(page, 'R · Koncert osiedlowy')
  await expect(page.locator('.toast')).toContainText('poziomu 6')
  await skip(page, 3)
  const primary = page.getByTestId('primary')
  for (let turn = 1; turn <= 8; turn++) {
    if (turn > 1) await skip(page, 29)
    for (let i = 0; i < 6 && (await primary.getAttribute('aria-label')) !== 'Psikus'; i++) {
      await primary.tap()
      await skip(page, 9)
    }
    await expect(primary).toHaveAttribute('aria-label', 'Psikus')
    await tap(page, 'Obszczekaj')
    await skip(page, 8)
    if (turn === 8) break
    await expect(page.locator('.patience.right .patience-track')).toHaveText(String(100 - 14 * turn))
    if (turn === 1) {
      await page.locator('.bonus-note').tap()
      const offer = await page.locator('.bonus-grid b').allTextContents()
      expect(new Set(offer).size).toBe(3)
      await tap(page, 'Zamknij panel')
      await page.locator('.bonus-note').tap()
      expect(await page.locator('.bonus-grid b').allTextContents()).toEqual(offer)
      await page.locator('.bonus-grid button').first().tap()
      await tap(page, 'Statystyki psa')
      await expect(page.locator('.status-stats')).toContainText(offer[0])
      await expect(page.locator('.status-stats')).toContainText('Czas akcji −4%')
      await tap(page, 'Zamknij')
    }
    if (turn === 6) {
      await expect(button(page, 'R · Koncert osiedlowy')).not.toContainText('Poz. 6')
      await tap(page, 'R · Koncert osiedlowy')
      await expect(page.locator('.shortcut.r .cool-cover')).toBeVisible()
    }
  }
  await expect(page.locator('.results')).toContainText('Pestka')
  await expect(page.locator('.stat-row').nth(1)).toContainText('Pestka')
  await tap(page, 'Rewanż')
  await expect(button(page, 'Gotowe')).toBeVisible()
  expect(errors).toEqual([])
})
