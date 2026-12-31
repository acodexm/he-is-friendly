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
  await expect(button(page, 'Graj z botami')).toBeVisible()
}
export async function sprinkler(page: Page) {
  const width = page.viewportSize()!.width,
    height = page.viewportSize()!.height
  await tap(page, 'Budowa')
  await expect(page.getByTestId('shop')).toBeVisible()
  // Place freely on the lawn to the right of the kennel. The camera is
  // centred on our own dog in both rotated gardens.
  const ratio = Math.sin(0.91)
  const scale = Math.min(78, Math.max(32, Math.min(width / 9.3, (height - 211 - 104) / (7.9 * ratio))))
  const mid = (height + 104 - 211) / 2
  await page.touchscreen.tap(width / 2 + scale * 1.52, mid - 1.6 * scale * ratio)
  await tap(page, 'Postaw 80')
  await expect(page.getByTestId('coins')).toHaveText('120')
}
export async function shortcuts(page: Page, actions: string[]) {
  await tap(page, 'Akcje')
  await tap(page, 'Ustaw przyciski')
  for (const [i, action] of actions.entries())
    await page.getByLabel('Przycisk ' + (i + 1)).selectOption(action)
  await tap(page, 'Gotowe')
}
export async function playSolo(page: Page, breed = 'Labrador') {
  await allowTimeTravel(page)
  await page.goto('/')
  await page.getByLabel('Twój nick').fill('Pestka')
  await tap(page, 'Graj z botami')
  if (breed !== 'Labrador') await page.getByText(breed, { exact: true }).tap()
  await tap(page, 'Gotowe')
  await skip(page, 4)
  await expect(page.getByTestId('joystick')).toBeVisible()
}
export async function ensureLayout(page: Page) {
  const problems = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button:not(:disabled), select')).filter(
      (e) => e.getClientRects().length > 0 && !e.closest('[inert]'),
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
