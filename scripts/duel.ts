import { chromium, webkit, expect, type Page } from '@playwright/test'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { button, collectErrors, join, sprinkler, startPublic, tap } from '../tests/browser/helpers'

const baseURL = process.argv[2]
if (!baseURL || !/^https?:\/\//.test(baseURL)) throw Error('Podaj adres własnego serwera gry.')
const kind = baseURL.startsWith('https://') ? 'sites' : 'local'
const dir = 'docs/artifacts'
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
  await first.touchscreen.tap(155, 423)
  await first
    .locator('.tray button[aria-label="Zamknij panel"]')
    .tap({ timeout: 600 })
    .catch(() => {})
  await first.touchscreen.tap(194, 378)
  await second.touchscreen.tap(245, 345)
  await delay(1100)
  await screenshot(first, 'przygotowanie')
  await second.context().setOffline(true)
  await delay(10200)
  await second.context().setOffline(false)
  for (const p of both) await expect(p.locator('.connection')).toHaveCount(0, { timeout: 16000 })
  await delay(600)
  const clock1 = await tick(first),
    clock2 = await tick(second)
  expect(Math.abs(clock1 - clock2)).toBeLessThanOrEqual(1)
  expect(await coins(first)).toBe(120)
  expect(await coins(second)).toBe(200)
  console.log('Powrót po 10,2 s. Zegary', clock1, clock2)
  await expect.poll(() => tick(first), { timeout: 27000 }).toBeGreaterThanOrEqual(30)
  await first.touchscreen.tap(40, 251)
  await tap(first, 'Atak')
  await tap(second, 'Atak')
  await second.locator('.recruits .item').nth(1).tap()
  await tap(second, 'Zamknij panel')
  let sent = 0,
    highlight = false,
    bonus = false
  const stop = Date.now() + 13 * 60000
  while (!(await first.locator('.results').isVisible()) && Date.now() < stop) {
    try {
      if (await first.locator('.recruits').isVisible()) {
        const puppy = first.locator('.recruits .item').first()
        const count = Math.floor((await coins(first)) / 20)
        for (let i = 0; i < Math.min(10, count); i++) {
          if (await puppy.isEnabled().catch(() => false)) {
            if (
              await puppy.tap({ timeout: 1700 }).then(
                () => true,
                () => false,
              )
            )
              sent++
          }
        }
        await tap(first, 'Zamknij panel').catch(() => {})
      }
      if (await second.locator('.results').isVisible()) break
      if (await first.locator('.bonus-note').isVisible()) {
        await first.locator('.bonus-note').tap()
        await first.locator('.bonus-grid button').first().tap()
        bonus = true
      }
      if (!highlight && (await tick(first)) >= 36) {
        await screenshot(first, 'park')
        await screenshot(second, 'najazd')
        highlight = true
      }
      if ((await coins(first)) >= 20 && (await button(first, 'Atak').isVisible()))
        await tap(first, 'Atak')
      await delay(1150)
    } catch (e) {
      // The result screen can replace the HUD between checking the clock
      // and reading the balance. Only a confirmed result ends the loop here.
      if (await first.locator('.results').isVisible()) break
      throw e
    }
  }
  for (const p of both) await expect(p.locator('.results')).toBeVisible({ timeout: 16000 })
  const result = await first.locator('.result-table').innerText(),
    end = await first.locator('.verdict').innerText()
  expect(await second.locator('.result-table').innerText()).toBe(result)
  expect(await second.locator('.verdict').innerText()).toBe(end)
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
    sent,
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
} finally {
  await a.close()
  await b.close()
}
