// Real browser sessions. No game globals, test commands, or clock overrides.
import { chromium, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import {
  tap,
  button,
  join,
  collectErrors,
  startPublic,
  sprinkler,
  exitMatch,
  ensureLayout,
} from '../tests/browser/helpers'

const baseURL = process.argv[2]
if (!baseURL || !/^https?:\/\//.test(baseURL)) throw Error('Podaj adres własnej gry.')
const stem = 'docs/artifacts/' + (baseURL.startsWith('https://') ? 'sites' : 'local') + '-10-ui'
mkdirSync('docs/artifacts', { recursive: true })
const names = ['Figa', 'Bąbel', 'Burek', 'Reks', 'Kropka', 'Uszko', 'Łatka', 'Fuks', 'Biszkopt', 'Pusia']
const browser = await chromium.launch({ channel: process.env.GAME_CHROME ? 'chrome' : 'chromium' })
const pages: Page[] = []
const everyone = (fn: (p: Page, i: number) => Promise<void>) => Promise.all(pages.map(fn))
const errors: string[][] = []
const create = async (s: number) => {
  const page = await browser.newPage({
    baseURL,
    viewport: s % 2 ? { width: 360, height: 640 } : { width: 390, height: 844 },
    hasTouch: true,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(14000)
  errors.push(collectErrors(page))
  return page
}
const tick = async (p: Page) =>
  (await p.locator('.watch b').innerText())
    .split(':')
    .map(Number)
    .reduce((a, b) => a * 60 + b)
const hostCheck = async (page: Page) => {
  await tap(page, 'Menu meczu')
  await expect(page.getByText('Jesteś gospodarzem.')).toBeVisible({ timeout: 8000 })
  await tap(page, 'Wróć do gry')
}
const settle = async (page: Page) => {
  await expect(button(page, 'Budowa')).toBeVisible({ timeout: 18000 })
  await expect(page.locator('.watch small')).toHaveText('10/10')
}
let stage = 'wejście'
try {
  const owner = await create(0)
  pages.push(owner)
  const invite = await startPublic(owner, 10, names[0])
  for (let i = 1; i < 10; i++) {
    const p = await create(i)
    pages.push(p)
    await join(p, invite, names[i])
  }
  await everyone(async (p) => {
    await expect(button(p, 'Gracze')).toContainText('10/10', { timeout: 12000 })
  })
  const extra = await create(10)
  await extra.goto(invite)
  await expect(extra.getByText(/pełny/)).toBeVisible({ timeout: 12000 })
  await extra.close()
  stage = 'wybór dziesięciu psów'
  await everyone(async (p, i) => {
    await p.getByText(['Labrador', 'Husky', 'Chihuahua'][i % 3], { exact: true }).tap()
    await tap(p, 'Gotowe')
  })
  await everyone(settle)
  console.log('10 niezależnych sesji na planszy. Jedenasta próba odrzucona.')
  stage = 'budowa i widoki'
  await everyone(async (p) => {
    await ensureLayout(p)
    await sprinkler(p)
    await tap(p, 'Atak')
    await ensureLayout(p)
    expect(await p.getByLabel('Cel ataku').locator('option').count()).toBe(9)
    await tap(p, 'Zamknij panel')
  })
  await tap(pages[1], 'Wyniki graczy')
  const rows = pages[1].locator('button.person')
  await expect(rows).toHaveCount(10)
  await rows.last().tap()
  await tap(pages[1], 'Atak')
  await expect(pages[1].getByLabel('Cel ataku')).toHaveValue('9')
  await tap(pages[1], 'Zamknij panel')
  await tap(pages[1], 'Centruj na psie')
  await owner.setViewportSize({ width: 1366, height: 768 })
  await delay(400)
  await owner.mouse.move(683, 380)
  await owner.mouse.wheel(0, 2000)
  await delay(400)
  await owner.mouse.down()
  await owner.mouse.move(683, 561, { steps: 10 })
  await owner.mouse.up()
  await delay(550)
  await owner.screenshot({ path: stem + '-mapa.png' })
  await pages[2].screenshot({ path: stem + '-telefon.png' })
  stage = 'wybór rywala i najazd'
  await expect.poll(() => tick(owner), { timeout: 38000 }).toBeGreaterThanOrEqual(31)
  await everyone(async (p, i) => {
    await tap(p, 'Atak')
    const select = p.getByLabel('Cel ataku')
    await select.selectOption(String((i + 1) % 10))
    const coins = p.getByTestId('coins')
    const before = Number(await coins.innerText())
    await p.locator('.recruits .item').first().tap()
    await expect(coins).toHaveText(String(before - 20), { timeout: 5500 })
    await tap(p, 'Zamknij panel')
  })
  const times = await Promise.all(pages.map(tick))
  expect(Math.max(...times) - Math.min(...times)).toBeLessThanOrEqual(1)
  await delay(1550)
  await owner.screenshot({ path: stem + '-najazd.png' })
  console.log('Dziesięć zraszaczy, dziesięć ataków, zegary', times)
  stage = 'zmiana gospodarza'
  await exitMatch(owner)
  await hostCheck(pages[1])
  stage = 'zapis'
  await Promise.all(pages.slice(1).map(exitMatch))
  await delay(1750)
  const returning = pages[5]
  await returning.goto(invite)
  await expect(button(returning, 'Wznów mecz')).toBeEnabled({ timeout: 14000 })
  await tap(returning, 'Wznów mecz')
  await expect(returning.getByText('Wznowienie meczu')).toBeVisible()
  stage = 'wznowienie przez wszystkich'
  await everyone(async (p) => {
    if (p !== returning) await p.goto(invite)
  })
  await everyone(async (p) => {
    await settle(p)
    await expect(p.locator('.connection')).toHaveCount(0, { timeout: 15000 })
    const t = await tick(p)
    expect(t).toBeGreaterThanOrEqual(Math.min(...times))
    expect(p.url()).toBe(invite)
  })
  await hostCheck(returning)
  expect(errors.flat()).toEqual([])
  const result = {
    browser: browser.version(),
    sessions: 10,
    rejectedEleventh: true,
    defences: 10,
    attacks: 10,
    clocks: times,
    transfer: true,
    resumed: pages.length,
    hostAfterReturn: 6,
    errors: 0,
  }
  await everyone(exitMatch)
  await delay(1000)
  writeFileSync(stem + '.json', JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify(result))
} catch (e) {
  console.warn('Etap', stage)
  mkdirSync('.temp', { recursive: true })
  await everyone(async (p, i) => {
    await p.screenshot({ path: '.temp/crowd-fail-' + i + '.png', timeout: 3000 }).catch(() => {})
  })
  throw e
} finally {
  await browser.close()
}
