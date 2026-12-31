import type { Defence, Match, Point, Reason, Side } from '@friendly/protocol'
import { B } from './config'
import { allied } from './teams'
import {
  accessible,
  at,
  bed,
  bowl,
  chair,
  clamp,
  dist,
  district,
  gate,
  grillSpot,
  halfWidth,
  local,
  pos,
  prankSpot,
  spout,
  world,
} from './map'

export function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy)
}

const solid = (m: Match) => m.towers.filter((t) => t.kind !== 'poop').map((t) => t.pos)
const epsilon = 1e-8
function throughGate(a: Point, b: Point, plot: Side, n: number) {
  const u = local(plot, a, n),
    v = local(plot, b, n)
  if (u.y <= 7 + epsilon && v.y <= 7 + epsilon) return true
  if (u.y > 7 + epsilon && v.y > 7 + epsilon) return true
  const fraction = (7 - u.y) / (v.y - u.y)
  return Math.abs(u.x + (v.x - u.x) * fraction) <= B.steer.gateWidth + epsilon
}

// Validate the entire segment for dashes as well as stick movement. A valid
// destination alone is not enough to let a dog jump the fence.
export function clearSegment(m: Match, s: Side, from: Point, to: Point) {
  if (!accessible(m, s, to)) return false
  const n = m.players.length
  const a = district(from, n),
    b = district(to, n)
  if (a !== b) {
    if (a >= 0 && !throughGate(from, to, a, n)) return false
    if (b >= 0 && !throughGate(from, to, b, n)) return false
    if (a >= 0 && b >= 0 && n > 2) return false
  }
  return !m.towers.some(
    (t) => t.kind !== 'poop' && segmentDistance(t.pos, from, to) < B.placement.clearance - epsilon,
  )
}

// Inside a convex part of the map, use a small visibility graph only if the
// straight line hits a defence. The eight offsets are relative to that plot.
function leg(
  from: Point,
  to: Point,
  zone: number,
  n: number,
  walls: Point[],
  side: Side,
): Point[] | null {
  const clear = (a: Point, b: Point) =>
    !walls.some((p) => segmentDistance(p, a, b) < B.placement.clearance - epsilon)
  if (clear(from, to)) return [to]
  if (!clear(to, to)) return null
  const points = [from, to]
  for (const wall of walls) {
    if (district(wall, n) !== zone) continue
    for (let i = 0; i < 8; i++) {
      const v = world(
        zone < 0 ? side : zone,
        pos(Math.sin((i * Math.PI) / 4) * 0.54, Math.cos((i * Math.PI) / 4) * 0.54),
        n,
      )
      const q = pos(wall.x + v.x, wall.y + v.y)
      if (district(q, n) === zone && clear(q, q)) points.push(q)
    }
  }
  const costs = points.map(() => Infinity),
    parents = points.map(() => -1),
    done = new Set<number>()
  costs[0] = 0
  for (;;) {
    let best = -1,
      score = Infinity
    for (let i = 0; i < points.length; i++) {
      if (done.has(i)) continue
      const next = costs[i] + dist(points[i], to)
      if (next < score - epsilon) {
        best = i
        score = next
      }
    }
    if (best < 0) return null
    if (best === 1) {
      const path: Point[] = []
      for (let i = 1; i > 0; i = parents[i]) path.push(points[i])
      return path.reverse()
    }
    done.add(best)
    const p = points[best]
    for (let j = 1; j < points.length; j++) {
      if (done.has(j)) continue
      const cost = costs[best] + dist(p, points[j])
      if (cost < costs[j] - epsilon && clear(p, points[j])) {
        costs[j] = cost
        parents[j] = best
      }
    }
  }
}

export function walkRoute(m: Match, s: Side, from: Point, to: Point): Point[] | null {
  const n = m.players.length
  if (!accessible(m, s, to)) return null
  const a = district(from, n),
    b = district(to, n)
  const walls = solid(m)
  if (a === b) return leg(from, to, a, n, walls, s)
  const way: Point[] = []
  let start = from
  if (a >= 0) {
    const exit = gate(a, n)
    const road = leg(from, exit, a, n, walls, s)
    if (!road) return null
    way.push(...road)
    start = exit
  }
  const end = b < 0 ? to : gate(b, n)
  const park = leg(start, end, -1, n, walls, s)
  if (!park) return null
  way.push(...park)
  if (b >= 0) {
    const enter = leg(end, to, b, n, walls, s)
    if (!enter) return null
    way.push(...enter)
  }
  return way
}

// Slide along a boundary instead of losing the whole movement vector. Near
// a gate, guide slightly off-centre thumbs into its narrow opening.
export function steeringStep(m: Match, s: Side, from: Point, delta: Point): Point {
  const target = pos(from.x + delta.x, from.y + delta.y)
  if (clearSegment(m, s, from, target)) return target
  const n = m.players.length
  const plot = district(from, n)
  const nearest =
    plot >= 0 ? plot : (Math.round((Math.atan2(from.x, from.y) * n) / (2 * Math.PI)) + n) % n
  const p = local(nearest, from, n),
    v = local(nearest, delta, n)
  const across = (p.y <= 7 && v.y > 0) || (p.y > 7 && v.y < 0)
  // In a full park the sides converge before the front fence. Slide along
  // that taper too, so pressing forward from the kennel reaches the exit.
  const taper = plot >= 0 && v.y < 0 && Math.abs(p.x + v.x) > halfWidth(n, p.y + v.y)
  const rim = plot === -1 && n > 2 && Math.hypot(p.x, p.y) >= 6.7
  if (
    across &&
    (Math.abs(p.y - 7) < 0.35 || taper || rim) &&
    (Math.abs(p.x) < 1.5 || Math.abs(v.x) < Math.abs(v.y) * 0.3 || p.x * v.x < 0) &&
    accessible(m, s, at(nearest, 0, 7.2, n)) &&
    Math.abs(p.x) > B.steer.gateWidth
  ) {
    const towards = at(nearest, p.x - Math.sign(p.x) * Math.abs(v.y), p.y, n)
    if (clearSegment(m, s, from, towards)) return towards
  }
  const options = [pos(v.x, 0), pos(0, v.y)]
  if (Math.abs(v.y) > Math.abs(v.x)) options.reverse()
  for (const a of options) {
    if (Math.hypot(a.x, a.y) < epsilon) continue
    const q = at(nearest, p.x + a.x, p.y + a.y, n)
    if (clearSegment(m, s, from, q)) return q
  }
  return from
}

export function checkBuild(m: Match, s: Side, input: Point, kind: Defence): Reason | Point {
  if (kind === 'poop') return 'invalid'
  const n = m.players.length
  const zone = district(input, n)
  const q = local(s, input, n)
  if (zone === s) {
    if (q.y < 7.7 || q.y > 13.45 || Math.abs(q.x) > halfWidth(n, q.y) - 0.58) return 'invalid'
    if (
      [bed(s, n), bowl(s, n), chair(s, n), grillSpot(s, n)].some((p) => dist(p, input) < 1.1) ||
      dist(prankSpot('dig', s, n), input) < 0.66
    )
      return 'occupied'
  } else if (zone === -1) {
    if (
      !m.places.some(
        (p) => allied(m, s, p.owner) && p.kind !== 'lamp' && dist(p.pos, input) <= B.mark.reach,
      )
    )
      return 'invalid'
    if (
      m.places.some((o) => dist(o.pos, input) < 1.1) ||
      m.players.some((_, i) => dist(gate(i, n), input) < 1.5 || dist(spout(i, n), input) < 1.1)
    )
      return 'occupied'
  } else return 'invalid'
  if (m.towers.some((t) => dist(t.pos, input) < B.placement.spacing)) return 'occupied'
  if (m.players.some((p) => p.outAt === null && p.hero.hp > 0 && dist(p.hero.pos, input) < 0.7))
    return 'dog'
  if (m.towers.filter((t) => t.side === s && t.kind !== 'poop').length >= B.placement.max) return 'limit'
  return { ...input }
}
export const canBuild = (m: Match, s: Side, input: Point, kind: Defence): Reason | null => {
  const result = checkBuild(m, s, input, kind)
  return typeof result === 'string' ? result : null
}
export function replan(m: Match) {
  for (const { hero: h } of m.players) {
    const dest = h.path.at(-1)
    if (!dest) continue
    const path = walkRoute(m, h.id, h.pos, dest)
    h.path = path ?? []
    if (!path) {
      h.intent = { type: 'idle' }
      h.focus = 0
    }
  }
}
