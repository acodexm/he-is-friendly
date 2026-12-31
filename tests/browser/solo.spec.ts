import { test, expect, type Page } from '@playwright/test'
import {
  allowTimeTravel,
  button,
  collectErrors,
  ensureLayout,
  skip,
  sprinkler,
  tap,
  shortcuts,
  playSolo,
} from './helpers'

const sizes = [
  [360, 640],
  [390, 844],
  [844, 390],
  [1366, 768],
]
async function start(page: Page) {
  await allowTimeTravel(page)
  await page.goto('/')
  await page.getByLabel('Twój nick').fill('Pestka')
  await page.evaluate(() => document.fonts.ready)
}
async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(170)
}
test('Cztery rozmiary, obrót w meczu i dotykowe panele', async ({ page }) => {
  const errors = collectErrors(page)
  await start(page)
  for (const [w, h] of sizes) {
    await resize(page, w, h)
    await ensureLayout(page)
  }
  await tap(page, 'Graj z botami')
  for (const [w, h] of sizes) {
    await resize(page, w, h)
    await ensureLayout(page)
  }
  await tap(page, 'Gotowe')
  await skip(page, 4)
  for (const [w, h] of sizes) {
    await resize(page, w, h)
    await ensureLayout(page)
    await tap(page, 'Budowa')
    await ensureLayout(page)
    await tap(page, 'Zamknij panel')
    await tap(page, 'Akcje')
    await ensureLayout(page)
    await tap(page, 'Ustaw przyciski')
    await ensureLayout(page)
    await tap(page, 'Gotowe')
  }
  expect(errors).toEqual([])
})
test('Mecz bez serwera od menu do rewanżu, swobodna budowa, pierwsze znaki i osobista wizyta', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await resize(page, 360, 640)
  await start(page)
  await page.route(/\/(matchmake|api\/rooms|rooms\/matchmake)\b/, (r) => r.abort('connectionrefused'))
  await tap(page, 'Utwórz pokój')
  await tap(page, 'Utwórz')
  await expect(button(page, 'Ponów')).toBeVisible()
  await tap(page, 'Wyjdź')
  await tap(page, 'Graj z botami')
  await tap(page, 'Gotowe')
  await skip(page, 4.2)
  await expect(page.getByTestId('primary')).toHaveText(/Oznacz/)
  await expect(button(page, 'Atak')).toHaveCount(0)
  await sprinkler(page)
  await page.touchscreen.tap(249, 244)
  await tap(page, 'Ulepsz 80')
  await expect(page.getByTestId('coins')).toHaveText('40')
  await page.touchscreen.tap(249, 244)
  await tap(page, 'Sprzedaj +80')
  await expect(page.getByTestId('coins')).toHaveText('120')
  await tap(page, 'Menu meczu')
  const before = await page.locator('.watch b').innerText()
  await skip(page, 55)
  expect(await page.locator('.watch b').innerText()).toBe(before)
  await tap(page, 'Wróć do gry')
  await tap(page, 'Oznacz')
  await expect(page.getByTestId('objective')).toHaveAttribute('data-intent', 'mark')
  await skip(page, 7)
  await expect(button(page, 'Latarnia')).toBeVisible()
  await tap(page, 'Smaczki i następna wypłata')
  await expect(page.locator('.bill')).toContainText('Drzewa2')
  await expect(page.locator('.bill')).toContainText('Razem20')
  await tap(page, 'Zamknij')
  await tap(page, 'Latarnia')
  await skip(page, 9)
  await tap(page, 'Psikus')
  await expect(page.locator('.prank-list button')).toHaveCount(3)
  await ensureLayout(page)
  await page.locator('.prank-list button').filter({ hasText: 'Obszczekaj' }).tap()
  await expect(page.getByTestId('objective')).toHaveAttribute('data-intent', 'prank')
  await skip(page, 8)
  await expect(page.locator('.patience.right .patience-track')).toHaveText('86')
  await expect(page.locator('.portrait b')).toHaveText('2')
  await expect(page.getByTestId('objective')).toContainText('Furtka za')
  await tap(page, 'Napij się')
  await skip(page, 6)
  await expect(page.locator('.meters span').last()).toHaveText('100')
  await tap(page, 'Do budy')
  await expect(page.getByTestId('objective')).toContainText('Powrót do budy')
  await skip(page, 2)
  await expect(page.getByTestId('objective')).toHaveAttribute('data-intent', 'idle')
  await skip(page, 730)
  await expect(page.locator('.results')).toBeVisible()
  await expect(page.locator('.stat-row')).toHaveCount(3)
  await tap(page, 'Rewanż')
  await expect(button(page, 'Gotowe')).toBeEnabled()
  await tap(page, 'Gotowe')
  await skip(page, 4.1)
  await expect(page.getByTestId('coins')).toHaveText('200')
  await expect(page.locator('.patience.right .patience-track')).toHaveText('100')
  expect(errors).toEqual([])
})

test('Cztery własne przyciski, zamiana duplikatu, zapis na urządzeniu i przywracanie domyślnych', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await playSolo(page)
  await shortcuts(page, ['poop', 'w', 'mark', 'bark'])
  const labels = () =>
    page.locator('[data-quick]').evaluateAll((nodes) => nodes.map((el) => el.getAttribute('aria-label')))
  const custom = ['Zrób kupę', 'E · Tarzanko', 'Oznacz najbliższy punkt', 'Obszczekaj']
  expect(await labels()).toEqual(custom)
  await tap(page, 'Obszczekaj')
  await expect(page.locator('.toast')).toContainText('latarnię')
  await tap(page, 'Zrób kupę')
  await expect(page.locator('[data-quick="1"] .cool-cover')).toBeVisible()
  await page.reload()
  await tap(page, 'Graj z botami')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  expect(await labels()).toEqual(custom)
  await tap(page, 'Menu meczu')
  await tap(page, 'Ustaw przyciski')
  await tap(page, 'Domyślne')
  await tap(page, 'Gotowe')
  expect(await labels()).toEqual(['Napij się', 'Zrób kupę', 'Budowa', 'Do budy'])
  expect(errors).toEqual([])
})
test('Sterowanie klawiaturą i anulowanie bez komendy pod panelem', async ({ page }) => {
  const errors = collectErrors(page)
  await start(page)
  await tap(page, 'Graj z botami')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  const goal = page.getByTestId('objective')
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  await expect(goal).toHaveAttribute('data-intent', 'steer')
  await expect(page.getByTestId('joystick')).toHaveClass(/steering/)
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await expect(goal).toHaveAttribute('data-intent', 'idle')
  await page.keyboard.press('2')
  await expect(page.locator('.poop .cool-cover')).toBeVisible()
  await page.keyboard.press('b')
  await expect(page.getByText('Dotknij trawnika')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('x')
  await expect(page.getByRole('dialog', { name: 'Akcje psa' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('q')
  await expect(page.locator('.aim-note')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('e')
  await page.mouse.click(188, 338)
  await expect(page.locator('.aim-note')).toHaveCount(0)
  await expect(page.locator('.meters span').nth(1)).not.toHaveText('100')
  await page.keyboard.press('r')
  await expect(page.locator('.toast')).toContainText('poziomu 6')
  await page.mouse.wheel(0, -150)
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Gra z botem jest wstrzymana.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.aim-note')).toHaveCount(0)
  expect(errors).toEqual([])
})
