import { test, expect } from '@playwright/test'
import { button, collectErrors, exitMatch, join, sprinkler, startPublic, tap } from './helpers'

test('Zaproszenie, przekazanie roli, powrót ze stanu gry i nowy mecz pod tym samym linkiem', async ({
  page,
  browser,
}) => {
  const b = await browser.newPage({
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = [collectErrors(page), collectErrors(b)]
  try {
    const url = await startPublic(page)
    await page.getByText('Zaproś', { exact: true }).tap()
    await expect(
      page.getByRole('dialog', { name: 'Zaproś znajomych' }).locator('svg[height="180"]'),
    ).toBeVisible()
    await tap(page, 'Zamknij')
    await join(b, url)
    await expect(button(page, 'Gracze')).toContainText('2/10')
    await expect(button(page, 'Gracze').getByLabel('Gospodarz')).toHaveCount(1)
    await expect(button(b, 'Gracze').getByLabel('Gospodarz')).toHaveCount(0)
    expect(await page.locator('.traits b').allTextContents()).toEqual(
      await b.locator('.traits b').allTextContents(),
    )
    await tap(b, 'Gracze')
    await b.getByRole('dialog').getByLabel('Twój nick').fill('Piegus')
    await tap(b, 'Zapisz')
    await expect(b.locator('.person').last()).toContainText('Piegus (ty)')
    await tap(b, 'Zamknij')
    await tap(page, 'Gracze')
    await expect(page.locator('.person').last()).toContainText('Piegus')
    await tap(page, 'Zamknij')
    await b.getByText('Husky', { exact: true }).tap()
    await Promise.all([tap(page, 'Gotowe'), tap(b, 'Gotowe')])
    await page.getByRole('button', { name: /Rozpocznij/ }).tap()
    for (const p of [page, b]) await expect(button(p, 'Budowa')).toBeVisible()
    await sprinkler(b)
    await exitMatch(page)
    await expect(b.locator('.connection')).toContainText('Czekamy')
    await tap(b, 'Menu meczu')
    await expect(b.getByText('Jesteś gospodarzem.')).toBeVisible()
    await tap(b, 'Wyjdź')
    await tap(b, 'Wyjdź')
    await expect(button(b, 'Graj z botami')).toBeVisible()
    await b.waitForTimeout(850)
    await b.goto(url)
    await expect(button(b, 'Wznów mecz')).toBeEnabled()
    await tap(b, 'Wznów mecz')
    await expect(b.getByText('Wznowienie meczu')).toBeVisible()
    await page.goto(url)
    await expect(page.getByTestId('coins')).toHaveText('200')
    await expect(b.getByTestId('coins')).toHaveText('120')
    await tap(b, 'Akcje')
    await expect(button(b, 'Q · Ałuuu')).toBeVisible()
    await tap(b, 'Zamknij')
    await exitMatch(b)
    await expect(page.locator('.connection')).toContainText('Czekamy')
    await exitMatch(page)
    await page.waitForTimeout(850)
    await page.goto(url)
    await expect(button(page, 'Nowy mecz')).toBeVisible()
    await b.goto(url)
    await expect(b.getByText(/Gospodarz wybiera/)).toBeVisible()
    await expect(button(b, 'Nowy mecz')).toHaveCount(0)
    await tap(page, 'Nowy mecz')
    for (const p of [page, b]) {
      await expect(button(p, 'Gracze')).toContainText('2/10')
      await expect(button(p, 'Gotowe')).toBeEnabled()
      expect(p.url()).toBe(url)
    }
    await tap(page, 'Wróć do menu')
    await expect(button(b, 'Gracze').getByLabel('Gospodarz')).toHaveCount(1)
    await tap(b, 'Wróć do menu')
    expect(errors.flat()).toEqual([])
  } finally {
    await b.close()
  }
})

test('Pojedynek, dwie niezależne sesje, odrzucenie trzeciej osoby i utrata sieci', async ({
  page,
  browser,
}) => {
  const extra = {
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce' as const,
  }
  const b = await browser.newPage(extra),
    c = await browser.newPage(extra)
  const errors = [collectErrors(page), collectErrors(b), collectErrors(c)]
  try {
    const url = await startPublic(page, 2)
    await join(b, url)
    await c.goto(url)
    await expect(c.getByText(/pełny/)).toBeVisible()
    await tap(c, 'Wyjdź')
    await Promise.all([tap(page, 'Gotowe'), tap(b, 'Gotowe')])
    await expect(button(page, 'Budowa')).toBeVisible()
    await sprinkler(b)
    await b.context().setOffline(true)
    await b.waitForTimeout(10500)
    await b.context().setOffline(false)
    await expect(b.getByTestId('coins')).toHaveText('138')
    await expect(b.locator('.connection')).toHaveCount(0)
    await expect(page.locator('.connection')).toHaveCount(0)
    await expect(b.locator('.watch b')).toHaveText(/^0:1[0-9]|^0:2[0-9]/)
    await exitMatch(page)
    await exitMatch(b)
    expect(errors.flat()).toEqual([])
  } finally {
    await b.close()
    await c.close()
  }
})
