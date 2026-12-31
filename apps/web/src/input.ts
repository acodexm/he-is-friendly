import type { Board } from './scene/board'
import type { View } from './scene/view'
import type { Command, Defence, Point, Skill } from '@friendly/protocol'
import {
  ABILITIES,
  bowl,
  clamp,
  dist,
  enemies,
  spout,
  mayVisit,
  opponents,
  prankSpot,
} from '@friendly/sim'
import type { Action, Shortcut } from './actions'
import type { Steering } from './steering'

export type Mode =
  | {
      type:
        | 'normal'
        | 'actions'
        | 'customize'
        | 'pranks'
        | 'perks'
        | 'pay'
        | 'menu'
        | 'status'
        | 'players'
        | 'help'
        | 'leave'
    }
  | { type: 'build'; slot: Point | null; kind: Defence }
  | { type: 'tower'; id: number }
  | { type: 'aim'; key: Skill }

export interface Controls {
  view: View | null
  mode: Mode
  set: (mode: Mode) => void
  send: (cmd: Command) => void
  skill: (key: Skill) => void
  cancel: () => void
  simulateEnd?: () => void
  warn: (msg: string) => void
  steering: Steering
  action: (what: Shortcut) => void
  shortcuts: Action[]
  assign: (slots: Action[]) => void
}
const normal: Mode = { type: 'normal' }
const aimAt = (b: Board, screen: Point, key: Skill, ui: Controls) => {
  const { match: m, side } = b.frame,
    h = m.players[side].hero
  const info = ABILITIES[h.breed][key]
  const ground = b.map.ground(screen.x, screen.y)
  if (info.aim === 'direction') {
    const d = dist(h.pos, ground)
    if (d < 0.05) {
      ui.warn('Wskaż kierunek.')
      return
    }
    ui.send({ type: 'skill', key, to: { x: clamp(ground.x, -16, 16), y: clamp(ground.y, -16, 16) } })
  } else {
    const foe = nearestFoe(b, screen)
    if (!foe) {
      ui.warn('Dotknij przeciwnika w zasięgu.')
      return
    }
    ui.send({ type: 'skill', key, target: foe.id })
  }
  ui.set(normal)
}
function nearestFoe(b: Board, p: Point) {
  const { match: m, side } = b.frame
  return enemies(m, side)
    .map((f) => {
      const q = b.map.screen(b.point(f.id, f.pos), 0.73)
      return { id: f.id, d: dist(p, q) }
    })
    .filter((f) => f.d < Math.max(24, b.map.scale * 0.662))
    .sort((a, b) => a.d - b.d)[0]
}
export function tap(ui: Controls, screen: Point) {
  const b = ui.view?.board
  if (!b) return
  const { match: m, side } = b.frame,
    n = m.players.length
  const { mode } = ui
  const point = b.map.ground(screen.x, screen.y)
  b.tap = { point, time: performance.now() }
  if (mode.type === 'aim') return aimAt(b, screen, mode.key, ui)
  const towers = m.towers
    .filter((t) => t.side === side && t.kind !== 'poop')
    .map((t) => ({ t, d: dist(b.map.screen(t.pos, mode.type === 'build' ? 0.096 : 0.43), screen) }))
    .sort((a, b) => a.d - b.d)
  if (mode.type === 'build') {
    if (towers[0]?.d <= Math.max(14, b.map.scale * 0.43)) {
      ui.set({ type: 'tower', id: towers[0].t.id })
      return
    }
    if (Math.abs(point.x) > 16 || Math.abs(point.y) > 16) {
      ui.warn('Wskaż miejsce na planszy.')
      return
    }
    ui.set({ ...mode, slot: point })
    return
  }
  if (mode.type !== 'normal' && mode.type !== 'tower') return
  if (mode.type !== 'normal') {
    ui.set(normal)
    return
  }
  const foe = nearestFoe(b, screen)
  if (foe) {
    ui.send({ type: 'attack', target: foe.id })
    return
  }
  if (towers[0]?.d <= Math.max(23, b.map.scale * 0.56)) {
    ui.set({ type: 'tower', id: towers[0].t.id })
    return
  }
  for (const other of opponents(m, side)) {
    if (!mayVisit(m, side, other)) continue
    for (const kind of ['sausage', 'bark', 'dig'] as const) {
      const q = prankSpot(kind, other, n)
      if (
        dist(b.map.screen(q, kind === 'dig' ? 0.1 : 0.72), screen) < Math.max(20, b.map.scale * 0.68)
      ) {
        ui.send({ type: 'prank', kind, target: other })
        return
      }
    }
  }
  const interact: { target: number | 'bowl' | 'fountain'; fountainSide?: number; d: number }[] = []
  const hit = (pos: Point, h: number, target: number | 'bowl' | 'fountain', fountainSide?: number) => {
    const a = b.map.screen(pos, 0.084),
      top = b.map.screen(pos, h)
    const d = Math.hypot(a.x - screen.x, clamp(screen.y, top.y, a.y) - screen.y)
    if (d < Math.max(24, b.map.scale * 0.51)) interact.push({ target, d, fountainSide })
  }
  hit(bowl(side, n), 0.3, 'bowl')
  for (let i = 0; i < (n === 2 ? 1 : n); i++) hit(spout(i, n), 0.9, 'fountain', i)
  for (const obj of m.places)
    hit(obj.pos, { tree: 2.27, lamp: 2.01, hydrant: 1.04, statue: 1.67 }[obj.kind], obj.id)
  const obj = interact.sort((a, b) => a.d - b.d)[0]
  if (obj) {
    ui.send({
      type: 'interact',
      target: obj.target,
      ...(obj.fountainSide !== undefined ? { fountainSide: obj.fountainSide } : {}),
    })
    return
  }
  if (Math.abs(point.x) > 16 || Math.abs(point.y) > 16) {
    ui.warn('Wskaż miejsce na planszy.')
    return
  }
  ui.send({ type: 'move', to: point })
}
export function bindInput(canvas: HTMLCanvasElement, get: () => Controls) {
  const contacts = new Map<number, Point>()
  let start: Point | null = null,
    moved = false,
    gesture = false
  const p = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  function down(e: PointerEvent) {
    const ui = get()
    if (e.button !== 0 || !ui.view?.board) return
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId, p(e))
    if (contacts.size === 1) {
      start = p(e)
      moved = false
      gesture = false
    } else gesture = true
  }
  function move(e: PointerEvent) {
    const ui = get(),
      b = ui.view?.board,
      then = contacts.get(e.pointerId)
    if (!b) return
    const to = p(e)
    if (!then) {
      if (ui.mode.type === 'aim') b.focus.aimPoint = b.map.ground(to.x, to.y)
      return
    }
    if (contacts.size === 2) {
      const other = [...contacts.entries()].find(([id]) => id !== e.pointerId)![1]
      const ratio = dist(other, to) / Math.max(1, dist(then, other))
      b.map.zoom((to.x + other.x) / 2, (to.y + other.y) / 2, ratio)
    } else if (start && !gesture) {
      if (dist(start, to) > 8) moved = true
      if (moved) b.map.pan(to.x - then.x, to.y - then.y)
    }
    contacts.set(e.pointerId, to)
  }
  function up(e: PointerEvent) {
    if (!contacts.delete(e.pointerId)) return
    if (e.type === 'pointerup' && start && !gesture && !moved && dist(p(e), start) < 9) tap(get(), p(e))
    if (!contacts.size) {
      start = null
      moved = false
      gesture = false
    }
  }
  function wheel(e: WheelEvent) {
    const b = get().view?.board
    if (!b) return
    e.preventDefault()
    b.map.zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0012))
  }
  const keydown = (e: KeyboardEvent) => {
    if (
      e.repeat ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return
    const ui = get(),
      b = ui.view?.board
    if (e.key === 'Escape') {
      ui.cancel()
      return
    }
    if (!b || b.frame.match.tick < 0 || !['normal', 'tower', 'build', 'aim'].includes(ui.mode.type))
      return
    const k = e.key.toLowerCase()
    if (k === ' ' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
    if (ui.mode.type === 'normal' && ui.steering.key(e.code, true)) {
      e.preventDefault()
      return
    }
    if (k === ' ') {
      e.preventDefault()
      ui.set(normal)
      b.map.unbuild()
      b.map.centre(b.frame.match.players[b.frame.side].hero.pos)
    }
    if (k === 'b')
      ui.set(ui.mode.type === 'build' ? normal : { type: 'build', slot: null, kind: 'water' })
    if (k === 'x') ui.action('actions')
    if (k === 'f') ui.action('primary')
    if (k === 'c') ui.action('poop')
    if (k === 'v') ui.action('water')
    if (k === 'q' || k === 'e' || k === 'r') ui.skill(k === 'e' ? 'w' : k)
    if (/^[1-4]$/.test(k)) ui.action(ui.shortcuts[Number(k) - 1])
  }
  const controller = new AbortController(),
    signal = controller.signal
  canvas.addEventListener('pointerdown', down, { signal })
  canvas.addEventListener('pointermove', move, { signal })
  canvas.addEventListener('pointerup', up, { signal })
  canvas.addEventListener('pointercancel', up, { signal })
  canvas.addEventListener('lostpointercapture', up, { signal })
  canvas.addEventListener('wheel', wheel, { passive: false, signal })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  window.addEventListener('keydown', keydown, { signal })
  window.addEventListener('keyup', (e) => get().steering.key(e.code, false), { signal })
  const reset = () => {
    contacts.clear()
    start = null
    get().steering.reset()
  }
  window.addEventListener('blur', reset, { signal })
  document.addEventListener('visibilitychange', reset, { signal })
  return () => {
    reset()
    controller.abort()
  }
}
export function skillDrag(key: Skill, get: () => Controls) {
  let origin: Point | null = null,
    enabled = false
  return {
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      const ui = get(),
        b = ui.view?.board
      if (!b || e.button !== 0) return
      const h = b.frame.match.players[b.frame.side].hero
      if (ABILITIES[h.breed][key].aim === 'self') return
      origin = { x: e.clientX, y: e.clientY }
      enabled = false
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
      const b = get().view?.board
      if (!origin || !b) return
      if (dist(origin, { x: e.clientX, y: e.clientY }) > 10 && !enabled) {
        enabled = true
        get().skill(key)
      }
      if (enabled) b.focus.aimPoint = b.map.ground(e.clientX, e.clientY)
    },
    onPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
      const ui = get(),
        b = ui.view?.board
      if (origin && enabled && b && ui.mode.type === 'aim') {
        const q = { x: e.clientX, y: e.clientY }
        const under = document.elementFromPoint(q.x, q.y)
        if (under === ui.view!.canvas) aimAt(b, q, key, ui)
        else ui.cancel()
      }
      origin = null
    },
    onPointerCancel() {
      const current = get()
      if (enabled && current.mode.type === 'aim') current.set(normal)
      origin = null
      enabled = false
    },
    onClick() {
      if (!enabled) get().skill(key)
      enabled = false
    },
  }
}
