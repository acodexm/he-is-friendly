import { test, expect } from '@playwright/test'
import { allowTimeTravel, button, collectErrors, skip, tap, shortcuts, playSolo } from './helpers'

test('Przesuwanie i zoom kamery, dotyk panelu oraz przeciąganie zdolności', async ({
  page,
  browserName,
}) => {
  const errors = collectErrors(page)
  await allowTimeTravel(page)
  await page.goto('/')
  await tap(page, 'Graj z botami')
  await tap(page, 'Gotowe')
  await skip(page, 4)
  await shortcuts(page, ['w', 'poop', 'build', 'recall'])
  await page.touchscreen.tap(205, 300)
  await skip(page, 3)
  await tap(page, 'Do budy')
  await expect(page.getByTestId('objective')).toHaveAttribute('data-intent', 'recall')
  // Playwright exposes multi-touch through CDP. WebKit also supports a real
  // pointer drag and wheel, so cover these paths there without faking touches.
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null
  const dispatch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: number[][]) => {
    if (!cdp) {
      if (type === 'touchEnd') return page.mouse.up()
      await page.mouse.move(points[0][0], points[0][1])
      if (type === 'touchStart') await page.mouse.down()
      return
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  }
  await dispatch('touchStart', [[230, 410]])
  await dispatch('touchMove', [[174, 365]])
  await dispatch('touchEnd', [])
  if (cdp) {
    await dispatch('touchStart', [
      [113, 315],
      [213, 333],
    ])
    await dispatch('touchMove', [
      [88, 294],
      [271, 378],
    ])
    await dispatch('touchEnd', [])
  } else {
    await page.mouse.move(163, 324)
    await page.mouse.wheel(0, -554)
  }
  await tap(page, 'Akcje')
  await tap(page, 'Zamknij')
  await skip(page, 3.3)
  await tap(page, 'Centruj na psie')
  const w = await button(page, 'E · Tarzanko').boundingBox()
  expect(w).toBeTruthy()
  await dispatch('touchStart', [[w!.x + 23, w!.y + 25]])
  await dispatch('touchMove', [[w!.x + 12, w!.y - 22]])
  await expect(page.locator('.aim-note')).toBeVisible()
  await dispatch('touchMove', [[200, 343]])
  await dispatch('touchEnd', [])
  await expect(page.locator('.shortcut.w .cool-cover')).toBeVisible()
  await expect(page.locator('.aim-note')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Joystick porusza psem, a puszczenie lub utrata fokusu natychmiast go zatrzymuje', async ({
  page,
  browserName,
}) => {
  const errors = collectErrors(page)
  await playSolo(page)
  const stick = page.getByTestId('joystick'),
    goal = page.getByTestId('objective')
  const box = (await stick.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    const touch = (
      type: 'touchStart' | 'touchEnd' | 'touchMove',
      touchPoints: { x: number; y: number; id: number }[],
    ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const hand = { x, y: y - 44, id: 1 }
    await touch('touchStart', [{ x, y, id: 1 }])
    await touch('touchMove', [hand])
    await expect(goal).toHaveAttribute('data-intent', 'steer')
    await page.waitForTimeout(740)
    await expect(goal).toHaveAttribute('data-intent', 'steer')
    const drop = (await button(page, 'Zrób kupę').boundingBox())!
    const finger = { x: drop.x + 23, y: drop.y + 23, id: 2 }
    await touch('touchStart', [hand, finger])
    await touch('touchEnd', [finger])
    await expect(page.locator('.poop .cool-cover')).toBeVisible({ timeout: 1500 })
    await expect(goal).toHaveAttribute('data-intent', 'steer')
    await touch('touchEnd', [])
    await expect(goal).toHaveAttribute('data-intent', 'idle')
  }
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 55, y - 5)
  await expect(stick).toHaveClass(/steering/)
  await page.waitForTimeout(850)
  await expect(goal).toHaveAttribute('data-intent', 'steer')
  await page.mouse.up()
  await expect(goal).toHaveAttribute('data-intent', 'idle')
  await page.keyboard.down('ArrowDown')
  await expect(stick).toHaveClass(/steering/)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(goal).toHaveAttribute('data-intent', 'idle')
  await page.keyboard.up('ArrowDown')
  await expect(stick).not.toHaveClass(/steering/)
  expect(errors).toEqual([])
})

test('Pięć rewanżów zachowuje jedną pętlę grafiki i jedną symulacji', async ({ page }) => {
  await allowTimeTravel(page)
  await page.addInitScript(() => {
    const set = window.setInterval.bind(window),
      clear = window.clearInterval.bind(window)
    const pending = new Set<number>(),
      active = new Set<number>()
    const raf = window.requestAnimationFrame.bind(window),
      cancel = window.cancelAnimationFrame.bind(window)
    window.setInterval = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => {
      const id = set(fn, ms, ...args)
      if (ms === 50) active.add(id)
      return id
    }) as typeof window.setInterval
    window.clearInterval = ((id?: number) => {
      active.delete(id!)
      clear(id)
    }) as typeof window.clearInterval
    window.requestAnimationFrame = (fn) => {
      const id = raf((t) => {
        pending.delete(id)
        fn(t)
      })
      pending.add(id)
      return id
    }
    window.cancelAnimationFrame = (id) => {
      pending.delete(id)
      cancel(id)
    }
    const registry = new Map<string, Set<EventListenerOrEventListenerObject>>()
    const on = EventTarget.prototype.addEventListener,
      off = EventTarget.prototype.removeEventListener
    const tracked = (target: EventTarget, key: string) => {
      const watch =
        target === window ||
        target === document ||
        (target instanceof HTMLCanvasElement && target.id === 'world')
      if (
        !watch ||
        ![
          'pointerdown',
          'pointermove',
          'pointerup',
          'wheel',
          'keydown',
          'visibilitychange',
          'online',
        ].includes(key)
      )
        return
      const name = String(target) + key
      if (!registry.has(name)) registry.set(name, new Set())
      return registry.get(name)
    }
    EventTarget.prototype.addEventListener = function (key, fn, opts) {
      if (fn) {
        const bag = tracked(this, key)
        bag?.add(fn)
        if (bag && typeof opts === 'object')
          opts?.signal?.addEventListener('abort', () => bag.delete(fn), { once: true })
      }
      on.call(this, key, fn, opts)
    }
    EventTarget.prototype.removeEventListener = function (key, fn, opts) {
      if (fn) tracked(this, key)?.delete(fn)
      off.call(this, key, fn, opts)
    }
    Object.assign(window, {
      counts: () => ({
        frames: pending.size,
        simulation: active.size,
        listeners: Object.fromEntries([...registry].map(([key, v]) => [key, v.size])),
      }),
    })
  })
  const errors = collectErrors(page)
  const counts = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          counts: () => { simulation: number; frames: number; listeners: Record<string, number> }
        }
      ).counts(),
    )
  await page.goto('/')
  await tap(page, 'Graj z botami')
  let baseline: Awaited<ReturnType<typeof counts>> | undefined
  for (let i = 0; i < 6; i++) {
    await tap(page, 'Gotowe')
    await skip(page, 4)
    await expect(button(page, 'Budowa')).toBeVisible()
    await page.waitForTimeout(140)
    const c = await counts()
    if (!baseline) baseline = c
    expect(c).toEqual(baseline)
    expect(c.simulation).toBe(1)
    expect(c.frames).toBe(1)
    await skip(page, 730)
    await expect(button(page, 'Rewanż')).toBeEnabled()
    if (i < 5) await tap(page, 'Rewanż')
  }
  await tap(page, 'Wyjdź')
  expect((await counts()).simulation).toBe(0)
  expect(errors).toEqual([])
})
