import type { Point, Side, Place, Match, Prank } from '@friendly/protocol'

import { allied } from './teams'

export const other = (s: Side): Side => (s === 0 ? 1 : 0)
export const pos = (x: number, y: number): Point => ({ x: x === 0 ? 0 : x, y: y === 0 ? 0 : y })
export const sign = (side: Side) => (side === 0 ? 1 : -1)
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const angle = (s: Side, n = 2) => (2 * Math.PI * s) / n
export function rotate(p: Point, a: number) {
  const c = Math.cos(a),
    r = Math.sin(a)
  return pos(p.x * c + p.y * r, p.y * c - p.x * r)
}
export const local = (s: Side, p: Point, n = 2) =>
  n <= 2 ? pos(sign(s) * p.x, sign(s) * p.y) : rotate(p, -angle(s, n))
export const world = (s: Side, p: Point, n = 2) => (n <= 2 ? local(s, p) : rotate(p, angle(s, n)))
export const at = (s: Side, x: number, y: number, n = 2) => world(s, pos(x, y), n)
export const gate = (s: Side, n = 2) => at(s, 0, 7, n)
export const chair = (s: Side, n = 2) => at(s, 0, 13, n)
export const bed = (s: Side, n = 2) => at(s, -2.8, 11.8, n)
export const bowl = (s: Side, n = 2) => at(s, -2.05, 12.85, n)
export const fountain = pos(-2.35, 0)
export const spout = (s: Side, n = 2) =>
  n <= 2 ? fountain : n >= 7 ? at(s, 0.56, 5.25, n) : at(s, 0.83, 4.35, n)
export const statue = pos(0, 0)
export const bossHome = pos(1.05, 0)
export const inYard = (s: Side, p: Point, n = 2) => district(p, n) === s
export const grillSpot = (s: Side, n = 2) => at(s, 1.744, 13.07, n)
export const prankSpot = (kind: Prank, s: Side, n: number) =>
  kind === 'dig' ? at(s, 0.8, 8.95, n) : kind === 'sausage' ? grillSpot(s, n) : chair(s, n)
export function places(n = 2): Place[] {
  const list: Place[] = []
  const add = (kind: Place['kind'], p: Point, gateOf?: Side) =>
    list.push({
      kind,
      pos: p,
      owner: gateOf ?? null,
      ...(gateOf !== undefined ? { gateOf } : {}),
      xpAt: Array<number>(n).fill(0),
      id: list.length,
    })
  if (n <= 2) {
    for (const s of [0, 1]) {
      add('tree', at(s, -4.15, 4.1))
      add('tree', at(s, 4, 3.8))
      add('lamp', at(s, -1.42, 5.84), s)
      add('hydrant', at(s, 4.3, 0))
    }
  } else {
    for (let s = 0; s < n; s++) {
      add('tree', at(s, -0.65, 3.05, n))
      add('lamp', at(s, -1.09, 5.84, n), s)
      add('hydrant', at(s + 0.5, 0, 4.35, n))
    }
  }
  add('statue', statue)
  return list
}
export function approach(a: Point, b: Point, d: number): Point {
  const k = dist(a, b)
  if (k <= d || !k) return { ...b }
  return pos(a.x + ((b.x - a.x) * d) / k, a.y + ((b.y - a.y) * d) / k)
}
export function moveAlong(from: Point, path: Point[], distance: number) {
  let p = from
  while (path.length > 0 && distance > 0) {
    const dst = path[0],
      d = dist(p, dst)
    // Rotated plots can differ by a few ulps. A tile takes the same number
    // of simulation steps regardless of which way its gate faces.
    if (d <= distance + 1e-8) {
      p = { ...dst }
      path.shift()
    } else p = approach(p, dst, distance)
    distance -= d
  }
  return p
}
export const halfWidth = (n: number, y: number) =>
  n <= 2 ? 6 : Math.min(5.5, y * Math.tan(Math.PI / n) - 0.1)
// A point belongs to one plot, the public park (-1) or the exterior (-2).
// Classify in the nearest garden's coordinates, even when viewing from another side.
export function district(p: Point, n: number) {
  if (n <= 2) {
    if (Math.abs(p.x) > 6 + 1e-8 || Math.abs(p.y) > 14 + 1e-8) return -2
    return Math.abs(p.y) <= 7 + 1e-8 ? -1 : p.y > 0 ? 0 : 1
  }
  if (Math.hypot(p.x, p.y) <= 7 + 1e-8) return -1
  const side = (Math.round((Math.atan2(p.x, p.y) * n) / (2 * Math.PI)) + n) % n
  const q = local(side, p, n)
  if (q.y > 14 + 1e-8 || Math.abs(q.x) > halfWidth(n, q.y) + 1e-8) return -2
  if (q.y <= 7 + 1e-8) return Math.abs(q.x) <= 1.2 ? -1 : -2
  return side
}
export const lampFor = (m: Match, s: Side) => m.places.find((o) => o.gateOf === s)!
export const hasTerritory = (m: Match, s: Side) =>
  m.places.some((o) => o.kind !== 'lamp' && allied(m, s, o.owner))
export const mayVisit = (m: Match, s: Side, target: Side) =>
  target === s ||
  (!!m.players[target] &&
    m.players[target].outAt === null &&
    (allied(m, s, target) ||
      (m.players[target].guardedUntil <= m.tick && allied(m, s, lampFor(m, target).owner))))
export function accessible(m: Match, s: Side, p: Point) {
  const plot = district(p, m.players.length)
  if (m.phase === 'prep') return plot === s || dist(p, gate(s, m.players.length)) < 1e-6
  return plot === -1 || (plot >= 0 && mayVisit(m, s, plot))
}
export const active = (m: Match) => m.players.filter((p) => p.outAt === null).map((p) => p.hero.id)
export const opponents = (m: Match, s: Side) => active(m).filter((id) => !allied(m, s, id))
