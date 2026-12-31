import type { Dog, Match, Point, Reason, Side, Defence } from '@friendly/protocol'
import {
  accessible,
  at,
  chair,
  dist,
  gate,
  local,
  pos,
  sign,
  SLOTS,
  clamp,
  world,
  halfWidth,
  inYard,
} from './map'

const directions = [pos(0, 1), pos(-1, 0), pos(1, 0), pos(0, -1)]
const key = (p: Point) => p.y * 32 + p.x
const same = (a: Point, b: Point) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6
// Rotating to the local grid can move an exact half-tile by a few ulps.
const tileOf = (p: Point) => pos(Math.round(p.x + 1e-8), Math.round(p.y + 1e-8))
const solid = (m: Match, s: Side) =>
  m.towers.filter((t) => t.side === s && t.kind !== 'poop').map((t) => t.pos)
export function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy)
}
// All searches use coordinates relative to the defender. Ties are resolved
// forward, left, right, back, even for the player looking south.
function bfs(start: Point, goal: (p: Point) => boolean, open: (p: Point) => boolean) {
  if (!open(start)) return null
  const q = [start]
  const parent = new Map<number, Point | null>([[key(start), null]])
  for (let i = 0; i < q.length; i++) {
    const p = q[i]
    if (goal(p)) {
      const result: Point[] = []
      for (let node: Point | null = p; node; node = parent.get(key(node))!) result.push(node)
      return result.reverse()
    }
    for (const d of directions) {
      const to = pos(p.x + d.x, p.y + d.y)
      if (parent.has(key(to)) || !open(to)) continue
      parent.set(key(to), p)
      q.push(to)
    }
  }
  return null
}
function lane(p: Point) {
  if (p.y === 7 || p.y === 13) return p.x === 0
  return Math.abs(p.x) <= 1 && p.y >= 8 && p.y <= 12
}
export function gardenRoute(
  m: Match,
  s: Side,
  from = gate(s, m.players.length),
  extra?: Point,
  end = chair(s, m.players.length),
): Point[] | null {
  const walls = new Set(solid(m, s).map((t) => key(tileOf(local(s, t, m.players.length)))))
  if (extra) walls.add(key(tileOf(local(s, extra, m.players.length))))
  const origin = local(s, from, m.players.length)
  const target = tileOf(local(s, end, m.players.length))
  const path = bfs(
    tileOf(origin),
    (p) => same(p, target),
    (p) => lane(p) && !walls.has(key(p)),
  )
  if (!path) return null
  if (path.length > 1 && segmentDistance(origin, path[0], path[1]) < 1e-6) path.shift()
  else if (same(origin, path[0])) path.shift()
  return path.map((p) => world(s, p, m.players.length))
}
export function parkRoute(s: Side, from: Point, n = 2) {
  if (n > 2) {
    const inner = local(s, from, n)
    // A dog pulled sideways just outside the gate must not go all the way
    // back to the middle of the park. Other starting sectors still visit it.
    return inner.y > 0 && Math.abs(inner.x) <= halfWidth(n, inner.y) + 1e-8
      ? [gate(s, n)]
      : [pos(0, 0), gate(s, n)]
  }
  // The two directions follow lanes on opposite sides of the drinking statue.
  const vias = [at(s, 0, -5), at(s, -0.94, -2.5), at(s, -0.94, 2.5), at(s, 0, 5), gate(s)]
  return vias.filter((p) => sign(s) * (p.y - from.y) > 0 || same(p, gate(s)))
}
export function routeDog(m: Match, d: Dog) {
  d.path = d.yard
    ? (gardenRoute(m, d.defender, d.pos) ?? [])
    : parkRoute(d.defender, d.pos, m.players.length)
}
export function pathLength(from: Point, path: Point[]) {
  let length = 0
  let previous = from
  for (const p of path) {
    length += dist(previous, p)
    previous = p
  }
  return length
}
export function distanceLeft(d: Dog, yardLength = 6) {
  return pathLength(d.pos, d.path) + (d.yard ? 0 : yardLength)
}

// One throw has one destination. A dog still in the park enters through the
// gate even when the ball lands inside a garden with a winding path.
export function pathToBall(m: Match, d: Dog, to: Point): Point[] | null {
  const side = d.defender,
    n = m.players.length
  if (!inYard(side, to, n)) return d.yard ? null : [to]
  const start = d.yard ? d.pos : gate(side, n)
  const path = gardenRoute(m, side, start, undefined, to)
  if (!path || d.yard) return path
  return [...parkRoute(side, d.pos, n), ...path]
}

export function ballTiles(m: Match, d: Dog): Point[] {
  const s = d.defender,
    n = m.players.length
  const here = tileOf(local(s, d.pos, n))
  const route = [here, ...d.path.map((p) => tileOf(local(s, p, n)))]
  const seen = new Set(route.map(key))
  const tiles: Point[] = []
  const main = (gardenRoute(m, s) ?? []).map((p) => tileOf(local(s, p, n)))
  for (const p of main) seen.add(key(p))
  if (!d.yard) {
    for (const x of [-1, 1]) tiles.push(at(s, x, clamp(here.y, 5, 6), n))
    route.push(...main)
  }
  // Only adjoining tiles qualify, including the inside of a bend in the lane.
  // Never throw onto the gate or chair; pathToBall checks walls and connectivity.
  for (const p of route) {
    for (const dir of directions) {
      const next = pos(p.x + dir.x, p.y + dir.y)
      if (!lane(next) || next.y === 7 || next.y === 13 || seen.has(key(next))) continue
      seen.add(key(next))
      tiles.push(world(s, next, n))
    }
  }
  return tiles
}

export function replanDisplaced(m: Match, d: Dog) {
  routeDog(m, d)
  const target = d.lurePath.at(-1)
  if (target && d.lure > m.tick) d.lurePath = pathToBall(m, d, target) ?? []
}
export function checkBuild(m: Match, s: Side, input: Point, kind: Defence): Reason | Point {
  const n = m.players.length
  const tile = local(s, input, n)
  const slot = SLOTS.find((p) => same(tile, p))
  if (!slot) return 'invalid'
  // Only the canonical grid position affects collisions and tower ranges.
  const point = world(s, slot, n)
  if (m.towers.some((t) => same(t.pos, point))) return 'occupied'
  const here = (p: Point) => {
    const v = local(s, pos(p.x - point.x, p.y - point.y), m.players.length)
    return Math.abs(v.x) <= 0.500001 && Math.abs(v.y) <= 0.500001
  }
  if (
    m.players.some((p) => p.outAt === null && p.hero.hp > 0 && here(p.hero.pos)) ||
    m.dogs.some((d) => d.hp > 0 && here(d.pos))
  )
    return 'dog'
  const wall = kind === 'poop' ? undefined : point
  if (!gardenRoute(m, s, gate(s, m.players.length), wall)) return 'blocked'
  if (wall) {
    // Dogs can overlap. A whole pack on one tile shares its escape route.
    const checked = new Set<number>()
    for (const d of m.dogs) {
      if (d.hp <= 0 || d.defender !== s || !d.yard) continue
      const current = key(tileOf(local(s, d.pos, n)))
      if (checked.has(current)) continue
      if (!gardenRoute(m, s, d.pos, wall)) return 'trapped'
      checked.add(current)
    }
    const h = m.players[s].hero
    if (h.hp > 0 && !walkRoute(m, s, h.pos, gate(s, m.players.length), wall)) return 'trapped'
  }
  return point
}
export function canBuild(m: Match, s: Side, input: Point, kind: Defence): Reason | null {
  const result = checkBuild(m, s, input, kind)
  return typeof result === 'string' ? result : null
}
export function replan(m: Match, s: Side) {
  for (const d of m.dogs) {
    if (d.defender === s && (d.yard || d.lure > m.tick)) replanDisplaced(m, d)
  }
  const h = m.players[s].hero
  const dest = h.path.at(-1)
  if (dest) {
    const next = walkRoute(m, s, h.pos, dest)
    h.path = next ?? []
    if (!next) {
      h.intent = { type: 'idle' }
      h.focus = 0
    }
  }
}
export function clearSegment(m: Match, s: Side, from: Point, to: Point) {
  return accessible(m, s, to) && !solid(m, s).some((p) => segmentDistance(p, from, to) < 0.49)
}
export function walkRoute(m: Match, s: Side, from: Point, to: Point, extra?: Point): Point[] | null {
  if (!accessible(m, s, to)) return null
  const walls = solid(m, s)
  if (extra) walls.push(extra)
  const n = m.players.length
  const clear = (a: Point, b: Point) => {
    if (walls.some((p) => segmentDistance(p, a, b) < 0.49)) return false
    if (n > 2) {
      const steps = Math.ceil(dist(a, b) * 3)
      for (let i = 1; i < steps; i++)
        if (!accessible(m, s, pos(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)))
          return false
    }
    return true
  }
  if (clear(from, to)) return [to]
  if (!clear(to, to)) return null
  const start = tileOf(local(s, from, n))
  const open = (p: Point) =>
    accessible(m, s, world(s, p, n)) && !walls.some((w) => same(w, world(s, p, n)))
  // Find a reachable integer waypoint from a fractional position next to a wall.
  const first = [start, ...directions.map((d) => pos(start.x + d.x, start.y + d.y))].find(
    (p) => open(p) && clear(from, world(s, p, n)),
  )
  if (!first) return null
  const path = bfs(first, (p) => clear(world(s, p, n), to), open)
  if (!path) return null
  const result: Point[] = []
  let last = from
  for (let i = 1; i < path.length; i++) {
    if (!clear(last, world(s, path[i], n))) {
      last = world(s, path[i - 1], n)
      result.push(last)
    }
  }
  if (!clear(last, to)) result.push(world(s, path.at(-1)!, n))
  result.push(to)
  return result
}
