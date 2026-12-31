import type { Point } from '@friendly/protocol'
import { dist, pos, world } from '@friendly/sim'
import type { Controls } from './input'

const directions: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const zero = pos(0, 0)
// Refresh a short movement lease. The server stops a dog even if a phone
// sleeps without dispatching pointerup. Repeated inputs are bounded below 15 Hz.
export class Steering {
  private held = new Set<string>()
  private timer?: ReturnType<typeof setInterval>
  private sent = zero
  private stick = zero
  private last = -Infinity
  private started = false
  private time = -Infinity
  private pad: HTMLElement | null = null
  constructor(private get: () => Controls) {}
  attach = (el: HTMLElement | null) => {
    this.pad = el
  }
  key(code: string, down: boolean) {
    if (!directions[code]) return false
    if (down) this.held.add(code)
    else this.held.delete(code)
    this.update()
    return true
  }
  point(x: number, y: number) {
    const mag = Math.hypot(x, y)
    const size = Math.max(1, mag)
    this.stick = mag < 0.14 ? zero : pos(x / size, y / size)
    this.update()
  }
  private vector() {
    let { x, y } = this.stick
    for (const k of this.held) {
      x += directions[k][0]
      y += directions[k][1]
    }
    const length = Math.max(1, Math.hypot(x, y))
    return pos(x / length, y / length)
  }
  private update = () => {
    const p = this.vector()
    if (!p.x && !p.y) {
      this.end()
      return
    }
    const ui = this.get()
    const b = ui?.view?.board
    if (!b || ui.mode.type !== 'normal' || b.frame.match.tick < 0) {
      this.reset()
      return
    }
    const { match: m, side } = b.frame,
      h = m.players[side].hero
    if (h.hp <= 0 || m.players[side].outAt !== null) {
      this.reset()
      return
    }
    if (!this.timer) this.timer = setInterval(this.update, 40)
    const now = performance.now()
    this.render(p)
    const elapsed = now - this.last
    if (elapsed < 80 || (elapsed < 200 && dist(p, this.sent) < 0.075)) return
    if (h.stun > m.tick || h.invulnerable > m.tick) return
    if (!this.started && now - this.time < 60) return
    this.last = now
    this.sent = p
    this.started = true
    b.map.follow = true
    b.stick = world(side, p, m.players.length)
    ui.send({ type: 'steer', direction: b.stick })
  }
  private render(v: Point) {
    if (!this.pad) return
    this.pad.style.setProperty('--dx', String(v.x))
    this.pad.style.setProperty('--dy', String(v.y))
    this.pad.classList.toggle('steering', !!(v.x || v.y))
  }
  private end() {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
    this.render(zero)
    this.sent = zero
    if (this.started) {
      this.started = false
      this.time = performance.now()
      const ui = this.get()
      if (ui?.view?.board) {
        ui.view.board.stick = null
        ui.send({ type: 'steer', direction: zero })
      }
    }
  }
  reset = () => {
    this.held.clear()
    this.stick = zero
    this.end()
  }
}
