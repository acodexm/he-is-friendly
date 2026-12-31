import { chromium, webkit, expect, type Page } from '@playwright/test'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { button, collectErrors, join, sprinkler, startPublic, tap } from '../tests/browser/helpers'

const baseURL = process.argv[2]
if (!baseURL || !/^https?:\/\//.test(baseURL)) throw Error('Podaj adres własnego serwera gry.')
const kind = baseURL.startsWith('https://') ? 'sites' : 'local'
const dir = 'docs/artifacts/v4'
mkdirSync(dir, { recursive: true })
const a = await chromium.launch({ channel: process.env.GAME_CHROME ? 'chrome' : 'chromium' })
const b = await webkit.launch()
const created = performance.now()
const mobile = {
  baseURL,
  hasTouch: true,
  deviceScaleFactor: 1.75,
  reducedMotion: 'no-preference' as const,
}
const first = await a.newPage({ ...mobile, viewport: { width: 390, height: 844 } })
const second = await b.newPage({ ...mobile, viewport: { width: 360, height: 640 } })
const both = [first, second]
const errors = both.map(collectErrors)
const screenshot = async (p: Page, name: string) =>
  p.screenshot({ path: dir + '/' + kind + '-' + name + '.png' })
const tick = async (p: Page) =>
  (await p.locator('.watch b').innerText())
    .split(':')
    .map(Number)
    .reduce((a, b) => a * 60 + b)
const coins = async (p: Page) => Number(await p.getByTestId('coins').innerText({ timeout: 1800 }))
try {
  const invite = await startPublic(first, 2, 'Pestka')
  await join(second, invite, 'Bąbel')
  await second.getByText('Chihuahua', { exact: true }).tap()
  await Promise.all(both.map((p) => tap(p, 'Gotowe')))
  for (const p of both) await expect(button(p, 'Budowa')).toBeVisible({ timeout: 15000 })
  await sprinkler(first)
  await tap(first, 'Zrób kupę')
  await expect(first.locator('.poop .cool-cover')).toBeVisible()
  await screenshot(first, 'ogrod')
  await tap(first, 'Oznacz')
  await expect(first.getByTestId('objective')).toHaveAttribute('data-intent', 'mark')
  await second.context().setOffline(true)
  await delay(10200)
  await second.context().setOffline(false)
  for (const p of both) await expect(p.locator('.connection')).toHaveCount(0, { timeout: 16000 })
  await delay(600)
  const clock1 = await tick(first),
    clock2 = await tick(second)
  expect(Math.abs(clock1 - clock2)).toBeLessThanOrEqual(1)
  expect(await coins(first)).toBeGreaterThanOrEqual(140)
  expect(await coins(second)).toBeGreaterThanOrEqual(218)
  console.log('Powrót po 10,2 s. Zegary', clock1, clock2)
  await screenshot(first, 'park')
  let bonus = false
  const actions = ['Wykop dół', 'Porwij kiełbaskę', ...Array<string>(6).fill('Obszczekaj')]
  const expected = [94, 84, 70, 56, 42, 28, 14, 0]
  for (const [index, name] of actions.entries()) {
    if (await first.locator('.bonus-note').isVisible()) {
      await first.locator('.bonus-note').tap()
      await first.locator('.bonus-grid button').first().tap()
      bonus = true
    }
    // Rain may wash off the first tree, even on the way to a lamp.
    await expect(first.getByTestId('objective')).toHaveAttribute('aria-label', /^Cel · Oznacz/, {
      timeout: 39000,
    })
    for (let i = 0; i < 5 && !(await button(first, 'Psikus').isVisible()); i++) {
      await first.getByTestId('primary').tap()
      await expect(first.getByTestId('objective')).toHaveAttribute('data-intent', /mark|drink/)
      await expect(first.getByTestId('objective')).toHaveAttribute('data-intent', 'idle', {
        timeout: 14000,
      })
    }
    await expect(button(first, 'Psikus')).toBeVisible({ timeout: 2500 })
    await tap(first, 'Psikus')
    if (index === 0) await screenshot(first, 'wybor')
    await first.locator('.prank-list button').filter({ hasText: name }).tap()
    await expect(first.getByTestId('objective')).toHaveAttribute('data-intent', 'prank')
    if (index === 2) {
      await delay(2700)
      await Promise.all([screenshot(first, 'psikus'), screenshot(second, 'obrona')])
    }
    if (expected[index]) {
      await expect(first.locator('.patience.right .patience-track')).toHaveText(
        String(expected[index]),
        { timeout: 14000 },
      )
      await expect(second.locator('.patience:not(.right) .patience-track')).toHaveText(
        String(expected[index]),
        { timeout: 6000 },
      )
    }
    console.log(index + 1, name, expected[index])
  }
  for (const p of both) await expect(p.locator('.results')).toBeVisible({ timeout: 16000 })
  const result = await first.locator('.result-table').innerText(),
    end = await first.locator('.verdict').innerText()
  expect(await second.locator('.result-table').innerText()).toBe(result)
  expect(await second.locator('.verdict').innerText()).toBe(end)
  await expect(first.getByText('Pestka wygrywa mecz')).toBeVisible()
  await screenshot(first, 'wynik')
  await Promise.all(both.map((p) => tap(p, 'Rewanż')))
  for (const p of both) {
    await expect(button(p, 'Gotowe')).toBeVisible({ timeout: 10000 })
    expect(p.url()).toBe(invite)
  }
  await Promise.all(both.map((p) => tap(p, 'Gotowe')))
  for (const p of both) {
    await expect(button(p, 'Budowa')).toBeVisible({ timeout: 11000 })
    expect(await coins(p)).toBe(200)
  }
  expect(errors.flat()).toEqual([])
  const report = {
    platform: kind,
    elapsed: Math.round((performance.now() - created) / 1000),
    clients: [a.version(), b.version()],
    clock1,
    clock2,
    recovered: true,
    pranks: actions.length,
    bonus,
    rematch: true,
    end,
    result: result.replaceAll('\n', ' '),
  }
  writeFileSync(dir + '/duel-' + kind + '.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
  for (const p of both) {
    await tap(p, 'Menu meczu')
    await tap(p, 'Wyjdź')
    await tap(p, 'Wyjdź')
  }
  await delay(500)
} catch (e) {
  await Promise.all(
    both.map((p, i) => p.screenshot({ path: '.temp/v4/duel-fail-' + i + '.png' }).catch(() => {})),
  )
  throw e
} finally {
  await a.close()
  await b.close()
}
