import type { Point, Side, Place, Match } from '@friendly/protocol'

export const other = (s: Side): Side => (s === 0 ? 1 : 0)
export const pos = (x: number, y: number): Point => ({ x, y })
export const sign = (side: Side) => (side === 0 ? 1 : -1)
export const local = (side: Side, p: Point) => pos(sign(side) * p.x, sign(side) * p.y)
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const at = (s: Side, x: number, y: number) => local(s, pos(x, y))
export const gate = (s: Side) => at(s, 0, 7)
export const chair = (s: Side) => at(s, 0, 13)
export const bed = (s: Side) => at(s, -2.8, 11.8)
export const bowl = (s: Side) => at(s, -2.05, 12.85)
export const fountain = pos(-2.35, 0)
export const statue = pos(0, 0)
export const bossHome = pos(1.05, 0)
export const inYard = (s: Side, p: Point) => p.y * sign(s) >= 7
export const SLOTS = Array.from({ length: 12 }, (_, i) => pos((i % 3) - 1, 8 + Math.floor(i / 3)))
export const slots = (s: Side) => SLOTS.map((t) => local(s, t))
export function places(): Place[] {
  const list: Place[] = []
  const add = (kind: Place['kind'], p: Point) =>
    list.push({ kind, pos: p, owner: null, xpAt: [0, 0], id: list.length })
  for (const s of [0, 1] as const) {
    add('tree', at(s, -4.15, 4.1))
    add('tree', at(s, 4, 3.8))
    add('lamp', at(s, -1.9, 5.55))
    add('hydrant', at(s, 4.3, 0))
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
    p = approach(p, dst, distance)
    if (d <= distance) path.shift()
    distance -= d
  }
  return p
}
export function accessible(m: Match, s: Side, p: Point) {
  const y = p.y * sign(s)
  return Math.abs(p.x) <= 6 && y <= 14 && y >= (m.phase === 'prep' ? 7 : -6.85)
}
