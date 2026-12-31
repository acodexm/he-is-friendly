import { test, expect, type Page } from '@playwright/test'
import {
  allowTimeTravel,
  button,
  collectErrors,
  ensureLayout,
  exitMatch,
  join,
  skip,
  startPublic,
  tap,
} from './helpers'

async function openTeam(page: Page, format: string) {
  await tap(page, 'Tryb i drużyny')
  await tap(page, 'Drużyny')
  await tap(page, format)
  await expect(button(page, format)).toHaveAttribute('aria-pressed', 'true')
}

test('Skład 3 × 3 × 3 z dwoma pomocnikami, 4 × 4 po rewanżu i dziewięciu rywali w grze indywidualnej', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await allowTimeTravel(page)
  await page.goto('/')
  await page.getByLabel('Twój nick').fill('Pestka')
  await tap(page, 'Graj z botami')
  await openTeam(page, '3 × 3 × 3')
  await expect(page.locator('.squad.mine')).toContainText('2 boty')
  await expect(page.locator('.squad')).toHaveCount(3)
  await expect(page.locator('.squad:not(.mine) .cpu')).toHaveText([/3 boty/, /3 boty/])
  await ensureLayout(page)
  await tap(page, 'Dołącz do drużyny Fioletowi')
  await expect(page.locator('.squad.mine')).toContainText('Fioletowi')
  await tap(page, 'Wróć do wyboru psa')
  await expect(button(page, 'Tryb i drużyny')).toContainText('Fioletowi')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  await expect(button(page, 'Wyniki graczy')).toContainText('9/9')
  await tap(page, 'Wyniki graczy')
  await expect(page.locator('.squad-title').first()).toContainText('Fioletowi · twoja drużyna')
  await expect(page.locator('.squad-title')).toHaveCount(3)
  await expect(page.locator('.person')).toHaveCount(9)
  await tap(page, 'Zamknij')
  await tap(page, 'Oznacz')
  await skip(page, 8)
  await expect(button(page, 'Latarnia')).toBeVisible()
  await tap(page, 'Latarnia')
  await skip(page, 9)
  await tap(page, 'Psikus')
  await expect(page.locator('select option')).toHaveCount(6)
  await page.getByRole('button', { name: /Wykop/ }).tap()
  await skip(page, 5)
  await expect(page.locator('.patience.right')).toContainText('94')
  await skip(page, 720)
  await expect(page.locator('.team-totals span:has(.team)')).toHaveCount(3)
  await tap(page, 'Rewanż')
  await expect(button(page, 'Tryb i drużyny')).toContainText('Fioletowi')
  await openTeam(page, '4 × 4')
  await expect(page.locator('.squad.mine')).toContainText('3 boty')
  await tap(page, 'Wróć do wyboru psa')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  await expect(button(page, 'Wyniki graczy')).toContainText('8/8')
  await exitMatch(page)
  await tap(page, 'Graj z botami')
  await tap(page, 'Tryb i drużyny')
  await tap(page, '9 botów')
  await tap(page, 'Wróć do wyboru psa')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  await expect(button(page, 'Wyniki graczy')).toContainText('10/10')
  await tap(page, 'Wyniki graczy')
  await expect(page.locator('.squad-title')).toHaveCount(0)
  await expect(page.locator('.person')).toHaveCount(10)
  expect(errors).toEqual([])
})

test('Pokój 3 × 3, dwie osoby w jednej drużynie, cztery boty, zmiana gospodarza i powrót z linku', async ({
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
    const url = await startPublic(page, 10, 'Pestka')
    await openTeam(page, '3 × 3')
    await expect(page.locator('.squad.mine')).toContainText('2 boty')
    await tap(page, 'Wróć do wyboru psa')
    await join(b, url, 'Reks')
    await expect(button(page, 'Gracze')).toContainText('2/6')
    await tap(b, 'Tryb i drużyny')
    await expect(button(b, 'Drużyny')).toHaveCount(0)
    await tap(b, 'Dołącz do drużyny Łapki')
    await expect(b.locator('.squad.mine')).toContainText('1 bot')
    await tap(b, 'Wróć do wyboru psa')
    await tap(page, 'Tryb i drużyny')
    await expect(page.getByLabel('Drużyna gracza Reks')).toHaveValue('0')
    await tap(page, 'Wróć do wyboru psa')
    await Promise.all([tap(page, 'Gotowe'), tap(b, 'Gotowe')])
    await tap(page, 'Rozpocznij · 4 boty')
    for (const p of [page, b]) {
      await expect(p.getByTestId('joystick')).toBeVisible()
      await expect(button(p, 'Wyniki graczy')).toContainText('6/6')
      await expect(p.locator('.connection')).toHaveCount(0)
    }
    await tap(page, 'Oznacz')
    await expect(button(b, 'Latarnia')).toBeVisible({ timeout: 15000 })
    await tap(b, 'Latarnia')
    await expect(button(page, 'Psikus')).toBeVisible({ timeout: 15000 })
    await tap(page, 'Psikus')
    await expect(page.locator('select option')).toHaveCount(3)
    await page.getByRole('button', { name: /Wykop/ }).tap()
    await expect(b.locator('.patience.right')).toContainText('94', { timeout: 15000 })
    await exitMatch(page)
    await tap(b, 'Menu meczu')
    await expect(b.getByText('Jesteś gospodarzem.')).toBeVisible()
    await tap(b, 'Wyjdź')
    await tap(b, 'Wyjdź')
    await expect(button(b, 'Graj z botami')).toBeVisible()
    await b.waitForTimeout(900)
    await b.goto(url)
    await tap(b, 'Wznów mecz')
    await expect(b.getByTestId('joystick')).toBeVisible()
    await page.goto(url)
    await expect(page.getByTestId('joystick')).toBeVisible()
    for (const p of [page, b]) {
      await tap(p, 'Wyniki graczy')
      await expect(p.locator('.squad-title').first()).toContainText('Łapki · twoja drużyna')
      await expect(p.locator('.squad-title').last()).toContainText('294 ♥')
      await expect(p.locator('.person')).toHaveCount(6)
      await expect(p.locator('.person').filter({ hasText: 'bot' })).toHaveCount(4)
      await tap(p, 'Zamknij')
    }
    await exitMatch(b)
    await exitMatch(page)
    expect(errors.flat()).toEqual([])
  } finally {
    await b.close()
  }
})

test('Trzy pary pod jednym linkiem. Gospodarz zamienia graczy, każdy dostaje po jednym bocie', async ({
  page,
  browser,
}) => {
  const phone = {
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    reducedMotion: 'reduce' as const,
  }
  const b = await browser.newPage(phone)
  const c = await browser.newPage(phone)
  const pages = [page, b, c]
  const errors = pages.map(collectErrors)
  try {
    const url = await startPublic(page, 6, 'Pestka')
    await openTeam(page, '2 × 2 × 2')
    await join(b, url, 'Luna')
    await join(c, url, 'Rufus')
    await expect(page.locator('.squad .cpu')).toHaveText([/1 bot$/, /1 bot$/, /1 bot$/])
    await tap(b, 'Tryb i drużyny')
    await tap(c, 'Tryb i drużyny')
    await tap(b, 'Dołącz do drużyny Łapki')
    await expect(button(c, 'Dołącz do drużyny Łapki')).toBeDisabled()
    await page.getByLabel('Drużyna gracza Rufus').selectOption('0')
    await expect(b.locator('.squad.mine')).toContainText('Fioletowi')
    await expect(c.locator('.squad.mine')).toContainText('Łapki')
    await page.getByLabel('Drużyna gracza Rufus').selectOption('1')
    await expect(c.locator('.squad.mine')).toContainText('Kostki')
    for (const p of pages) {
      await expect(p.locator('.squad.mine .cpu')).toContainText('1 bot')
      await tap(p, 'Wróć do wyboru psa')
      await tap(p, 'Gotowe')
    }
    await tap(page, 'Rozpocznij · 3 boty')
    for (const [i, p] of pages.entries()) {
      await expect(button(p, 'Wyniki graczy')).toContainText('6/6')
      await tap(p, 'Wyniki graczy')
      const groups = p.locator('.squad-title')
      await expect(groups).toHaveCount(3)
      await expect(groups.first()).toContainText(
        ['Łapki', 'Fioletowi', 'Kostki'][i] + ' · twoja drużyna',
      )
      for (const group of await groups.all()) {
        await expect(group).toContainText('200 ♥')
        const members = group.locator('..').locator('.person')
        await expect(members).toHaveCount(2)
        await expect(members.filter({ hasText: 'bot' })).toHaveCount(1)
      }
      await tap(p, 'Zamknij')
    }
    await Promise.all(pages.map(exitMatch))
    expect(errors.flat()).toEqual([])
  } finally {
    await Promise.all([b.close(), c.close()])
  }
})

test('Jeden człowiek z siedmioma botami pod linkiem może wyjść i wznowić 4 × 4 samodzielnie', async ({
  page,
}) => {
  const errors = collectErrors(page)
  const url = await startPublic(page, 8)
  await openTeam(page, '4 × 4')
  await expect(button(page, '3 × 3 × 3')).toHaveCount(0)
  await tap(page, 'Wróć do wyboru psa')
  await tap(page, 'Gotowe')
  await tap(page, 'Rozpocznij · 7 botów')
  await expect(page.getByTestId('joystick')).toBeVisible()
  await tap(page, 'Oznacz')
  await expect(button(page, 'Latarnia')).toBeVisible()
  await exitMatch(page)
  await page.waitForTimeout(850)
  await page.goto(url)
  await tap(page, 'Wznów mecz')
  await expect(button(page, 'Latarnia')).toBeVisible()
  await expect(button(page, 'Wyniki graczy')).toContainText('8/8')
  await exitMatch(page)
  expect(errors).toEqual([])
})

test('Po 3 × 3 × 3 nowy profil nie przejmuje psa, a nowy mecz przywraca pełny limit pokoju', async ({
  page,
  browser,
}) => {
  const newcomer = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = [collectErrors(page), collectErrors(newcomer)]
  try {
    const url = await startPublic(page, 10, 'Pestka')
    await openTeam(page, '3 × 3 × 3')
    await tap(page, 'Wróć do wyboru psa')
    await tap(page, 'Gotowe')
    await tap(page, 'Rozpocznij · 8 botów')
    await expect(button(page, 'Wyniki graczy')).toContainText('9/9')
    await tap(page, 'Wyniki graczy')
    await expect(page.locator('.squad-title')).toHaveText([/300 ♥/, /300 ♥/, /300 ♥/])
    await expect(page.locator('.person').filter({ hasText: 'bot' })).toHaveCount(8)
    await tap(page, 'Zamknij')
    await exitMatch(page)
    await page.waitForTimeout(900)
    await newcomer.goto(url)
    await expect(button(newcomer, 'Wznów mecz')).toBeDisabled()
    await tap(newcomer, 'Nowy mecz')
    await expect(button(newcomer, 'Gracze')).toContainText('1/10')
    await page.goto(url)
    await expect(button(page, 'Gracze')).toContainText('2/10')
    await expect(button(newcomer, 'Gracze').getByLabel('Gospodarz')).toHaveCount(1)
    await expect(button(newcomer, 'Tryb i drużyny')).toContainText('Każdy na każdego')
    await openTeam(newcomer, '5 × 5')
    await expect(newcomer.locator('.squad .cpu')).toHaveText([/4 boty/, /4 boty/])
    await tap(newcomer, 'Wróć do wyboru psa')
    await expect(button(page, 'Tryb i drużyny')).toContainText('5 × 5')
    await tap(page, 'Wróć do menu')
    await tap(newcomer, 'Wróć do menu')
    expect(errors.flat()).toEqual([])
  } finally {
    await newcomer.close()
  }
})
