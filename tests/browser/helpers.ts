import { expect, type Page } from '@playwright/test'

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const tap = (page: Page, name: string) => button(page, name).tap()
export const allowTimeTravel = async (page: Page) => {
  // Change only the browser clock read by the offline timer. The shipping
  // game and server expose no admin events or test commands.
  await page.clock.install()
  await page.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = ((data: ArrayBufferView<ArrayBuffer>) => {
      if (data instanceof Uint32Array && data.length === 1) {
        data[0] = 4
        return data
      }
      return random(data)
    }) as typeof crypto.getRandomValues
  })
}
export async function skip(page: Page, seconds: number) {
  await page.clock.fastForward(Math.round(seconds * 1000))
  await page.waitForTimeout(230)
}
export function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}
export async function startPublic(page: Page, capacity = 10, name = 'Figa') {
  await page.goto('/')
  await page.getByLabel('Twój nick').fill(name)
  await tap(page, 'Utwórz pokój')
  await expect(page.getByLabel('Limit graczy')).toHaveValue('10')
  await page.getByLabel('Limit graczy').selectOption(String(capacity))
  await tap(page, 'Utwórz')
  const code = await page.getByTestId('room-code').innerText()
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
  expect(new URL(page.url()).search).toBe('?pokoj=' + code)
  return page.url()
}
export async function join(page: Page, url: string, name = 'Drops') {
  await page.goto('/')
  await page.getByLabel('Twój nick').fill(name)
  await page.goto(url)
  await expect(page.getByTestId('room-code')).toHaveText(new URL(url).searchParams.get('pokoj')!)
}
export async function exitMatch(page: Page) {
  await tap(page, 'Menu meczu')
  await tap(page, 'Wyjdź')
  await tap(page, 'Wyjdź')
  await expect(button(page, 'Graj z botem')).toBeVisible()
}
export async function sprinkler(page: Page) {
  const width = page.viewportSize()!.width,
    height = page.viewportSize()!.height
  await tap(page, 'Budowa')
  await expect(page.getByTestId('shop')).toBeVisible()
  const ratio = Math.sin(0.91),
    mid = (height + 116 - 208) / 2
  const dx = Math.min(92, Math.max(61, (height - 208 - 116) / (4.95 * ratio)))
  await page.touchscreen.tap(width / 2 - dx, mid + dx * ratio * 0.38)
  await tap(page, 'Postaw 80')
  await expect(page.getByTestId('coins')).toHaveText('120')
}
export async function ensureLayout(page: Page) {
  const problems = await page.evaluate(() => {
    const visible = (e: Element) => e.getClientRects().length > 0
    const buttons = Array.from(document.querySelectorAll('button:not(:disabled), select')).filter(
      visible,
    )
    const issues: string[] = []
    if (
      document.documentElement.scrollHeight > innerHeight + 1 ||
      document.documentElement.scrollWidth > innerWidth + 1
    )
      issues.push('overflow')
    for (const el of buttons) {
      const r = el.getBoundingClientRect()
      const name = el.getAttribute('aria-label') || el.textContent || el.className
      if (r.width < 47.9 || r.height < 47.9) issues.push('size ' + name + ' ' + r.width + 'x' + r.height)
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
        issues.push('bounds ' + name)
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      if (!el.contains(top)) issues.push('cover ' + name + ' ' + top?.tagName)
    }
    return issues
  })
  expect(problems).toEqual([])
}
