import type { Command, Hero, Match, Player, Point, Reason, Side } from '@friendly/protocol'
import { B, HZ, ticks } from './config'
import { attackRange, cancel, enemies, speed, unavailable } from './combat'
import { earn, gainXp, has, losePatience } from './economy'
import {
  accessible,
  active,
  at,
  bed,
  bowl,
  chair,
  dist,
  district,
  hasTerritory,
  lampFor,
  mayVisit,
  moveAlong,
  pos,
  prankSpot,
  spout,
} from './map'
import { fx } from './match'
import { allied } from './teams'
import { steeringStep, walkRoute } from './routes'

type Order = Extract<Command, { type: 'move' | 'steer' | 'attack' | 'interact' | 'recall' | 'prank' }>
const eps = 1e-8
export function markError(m: Match, s: Side, id: number): Reason | null {
  const obj = m.places[id]
  if (!obj) return 'target'
  if (allied(m, s, obj.owner)) return 'mine'
  if (obj.gateOf !== undefined) {
    const defender = m.players[obj.gateOf]
    if (!defender || defender.outAt !== null) return 'target'
    if (!allied(m, s, obj.gateOf)) {
      if (defender.guardedUntil > m.tick) return 'protected'
      if (!hasTerritory(m, s)) return 'territory'
    }
  }
  if (m.players[s].hero.bladder < B.mark.cost) return 'empty'
  return null
}
export function visitError(m: Match, s: Side, target: Side): Reason | null {
  if (allied(m, s, target) || !m.players[target] || m.players[target].outAt !== null) return 'target'
  if (m.players[target].guardedUntil > m.tick) return 'protected'
  return mayVisit(m, s, target) ? null : 'enemyYard'
}
export function order(m: Match, s: Side, cmd: Order): Reason | null {
  const h = m.players[s].hero,
    n = m.players.length
  if (cmd.type === 'steer' && Math.hypot(cmd.direction.x, cmd.direction.y) < 0.001) {
    // A thumb can be released after a second finger has already tapped an action.
    if (h.intent.type === 'steer') cancel(h)
    return null
  }
  if (h.hp <= 0) return 'rest'
  if (unavailable(h, m.tick)) return 'stun'
  if (cmd.type === 'steer') {
    const { x, y } = cmd.direction,
      norm = Math.max(1, Math.hypot(x, y))
    cancel(h)
    h.intent = {
      type: 'steer',
      direction: pos(x / norm, y / norm),
      until: m.tick + ticks(B.steer.timeout),
    }
    return null
  }
  if (cmd.type === 'recall') {
    if (h.intent.type !== 'recall') {
      cancel(h)
      h.intent = cmd
    }
    return null
  }
  if (cmd.type === 'attack') {
    if (m.tick < ticks(B.open)) return 'closed'
    const target = enemies(m, s).find((t) => t.id === cmd.target)
    if (!target || !accessible(m, s, target.pos)) return 'target'
    if ('breed' in target && dist(h.pos, target.pos) > attackRange(m.players[s]) + 1.5) return 'range'
    cancel(h)
    h.intent = cmd
    return null
  }
  if (cmd.type === 'move') {
    if (!accessible(m, s, cmd.to)) {
      const zone = district(cmd.to, n)
      return m.phase === 'prep' ? 'closed' : zone < 0 ? 'range' : (visitError(m, s, zone) ?? 'blocked')
    }
    const path = walkRoute(m, s, h.pos, cmd.to)
    if (!path) return 'occupied'
    cancel(h)
    h.path = path
    h.intent = cmd
    return null
  }
  if (cmd.type === 'prank') {
    const error = visitError(m, s, cmd.target)
    if (error) return error
    if (h.intent.type === 'prank' && h.intent.target === cmd.target && h.intent.kind === cmd.kind)
      return null
    const path = walkRoute(m, s, h.pos, prankSpot(cmd.kind, cmd.target, n))
    if (!path) return 'blocked'
    cancel(h)
    h.path = path
    h.intent = cmd
    return null
  }
  const id = cmd.target
  const fountainSide = cmd.fountainSide ?? s
  if (cmd.fountainSide !== undefined && (id !== 'fountain' || !m.players[fountainSide])) return 'target'
  if (id !== 'bowl' && m.tick < ticks(B.open)) return 'closed'
  let to: Point
  if (typeof id === 'number') {
    const error = markError(m, s, id)
    if (error) return error
    to = m.places[id].pos
  } else to = id === 'bowl' ? bowl(s, n) : spout(fountainSide, n)
  if (h.intent.type === 'mark' && h.intent.target === id) return null
  if (
    h.intent.type === 'drink' &&
    h.intent.target === id &&
    (h.intent.fountainSide ?? s) === fountainSide
  )
    return null
  const path = walkRoute(m, s, h.pos, to)
  if (!path) return 'blocked'
  cancel(h)
  h.path = path
  h.intent =
    typeof id === 'number'
      ? { type: 'mark', target: id }
      : id === 'fountain'
        ? { type: 'drink', target: id, fountainSide }
        : { type: 'drink', target: id }
  return null
}
export function interactionPoint(m: Match, h: Hero): Point | null {
  const a = h.intent
  if (a.type === 'mark') return m.places[a.target]?.pos ?? null
  if (a.type === 'drink')
    return a.target === 'bowl'
      ? bowl(h.id, m.players.length)
      : spout(a.fountainSide ?? h.id, m.players.length)
  if (a.type === 'move') return a.to
  if (a.type === 'attack') return enemies(m, h.id).find((t) => t.id === a.target)?.pos ?? null
  if (a.type === 'prank') return prankSpot(a.kind, a.target, m.players.length)
  return null
}
export function moveHeroes(m: Match) {
  for (const s of active(m)) {
    const p = m.players[s],
      h = p.hero,
      a = h.intent
    if (a.type === 'steer' && a.until <= m.tick) {
      cancel(h)
      continue
    }
    if (unavailable(h, m.tick) || a.type === 'idle' || a.type === 'recall') continue
    const last = h.pos,
      stride = speed(m, p) / HZ
    if (a.type === 'steer') {
      h.pos = steeringStep(m, s, last, pos(a.direction.x * stride, a.direction.y * stride))
      h.facing = Math.atan2(a.direction.x, a.direction.y)
      continue
    }
    const to = interactionPoint(m, h)
    if (
      !to ||
      !accessible(m, s, to) ||
      (a.type === 'attack' && a.target < m.players.length && dist(last, to) > attackRange(p) + 1.5)
    ) {
      cancel(h)
      continue
    }
    const range =
      a.type === 'attack'
        ? attackRange(p)
        : a.type === 'move'
          ? 0
          : a.type === 'prank'
            ? B.visit.range
            : B.mark.range
    if (
      dist(last, to) <= range + eps &&
      (a.type !== 'prank' || district(last, m.players.length) === a.target)
    ) {
      if (a.type === 'move') cancel(h)
      else h.path = []
      continue
    }
    if (a.type === 'attack' || !h.path.length) h.path = walkRoute(m, s, h.pos, to) ?? []
    if (!h.path.length) {
      cancel(h)
      continue
    }
    h.pos = moveAlong(
      h.pos,
      h.path,
      h.path.length === 1 ? Math.min(stride, Math.max(0, dist(last, to) - range)) : stride,
    )
    h.focus = 0
    h.facing = Math.atan2(h.pos.x - last.x, h.pos.y - last.y)
    if (!h.path.length && a.type === 'move') cancel(h)
  }
}
export const actionFactor = (p: Player) =>
  1 - Math.min(B.visit.maxReduction, (p.level - 1) * B.visit.actionPerLevel)
export function prankTime(p: Player, kind: keyof typeof B.pranks) {
  return ticks(B.pranks[kind].time * actionFactor(p) * (has(p, 'nimble') ? 1 - B.perks.nimble : 1))
}
export function focusTime(m: Match, s: Side) {
  const p = m.players[s],
    a = p.hero.intent
  const k = actionFactor(p)
  switch (a.type) {
    case 'mark':
      return ticks(k * (has(p, 'fastMark') ? B.perks.fastMark : B.mark.time))
    case 'recall':
      return ticks(k * B.combat.recall)
    case 'drink':
      return ticks(k * (has(p, 'sip') ? B.perks.sip : B.mark.drink))
    case 'prank':
      return prankTime(p, a.kind)
    default:
      return 0
  }
}
export function contested(m: Match, id: number) {
  return (
    new Set(
      m.players
        .filter((p) => {
          const h = p.hero,
            a = h.intent
          return (
            p.outAt === null &&
            a.type === 'mark' &&
            a.target === id &&
            !unavailable(h, m.tick) &&
            dist(h.pos, m.places[id].pos) <= B.mark.range + eps
          )
        })
        .map((p) => p.team),
    ).size >= 2
  )
}
function score(m: Match, p: Player, a: Extract<Hero['intent'], { type: 'prank' }>) {
  const h = p.hero,
    s = h.id,
    owner = m.players[a.target]
  const cost = B.pranks[a.kind].cost * (m.tick >= ticks(B.extra) ? B.double : 1)
  p.raids++
  p.lastRaid = m.tick
  if (h.trait === 'thief') earn(p, B.traits.thief)
  gainXp(m, s, B.xp.raid)
  fx(m, a.kind, h.pos, prankSpot(a.kind, a.target, m.players.length), s, cost)
  fx(m, 'raid', h.pos, chair(a.target, m.players.length), a.target, cost)
  losePatience(m, a.target, cost)
  owner.guardedUntil = m.tick + ticks(B.visit.protection)
  lampFor(m, a.target).owner = a.target
}
export function focusStep(m: Match) {
  // Resolve every mark before pranks so the defender can win back the gate on
  // the last tick, regardless of which seat joined first.
  const finishing: Hero[] = []
  for (const s of active(m)) {
    const p = m.players[s],
      h = p.hero,
      a = h.intent
    if (unavailable(h, m.tick)) continue
    if (a.type === 'recall') {
      if (++h.focus >= focusTime(m, s)) {
        fx(m, 'return', h.pos, bed(s, m.players.length), s)
        h.pos = bed(s, m.players.length)
        cancel(h)
      }
      continue
    }
    if (a.type !== 'mark' && a.type !== 'drink' && a.type !== 'prank') continue
    const to = interactionPoint(m, h)!
    if (dist(h.pos, to) > (a.type === 'prank' ? B.visit.range : B.mark.range) + eps) continue
    h.facing = Math.atan2(to.x - h.pos.x, to.y - h.pos.y)
    if (a.type === 'prank') {
      if (visitError(m, s, a.target) || district(h.pos, m.players.length) !== a.target) {
        cancel(h)
        continue
      }
      if (++h.focus >= focusTime(m, s)) finishing.push(h)
    } else if (a.type === 'mark') {
      const obj = m.places[a.target]
      if (markError(m, s, a.target)) {
        cancel(h)
        continue
      }
      if (contested(m, a.target)) continue
      if (++h.focus >= focusTime(m, s)) {
        h.bladder -= B.mark.cost
        // Restoring an ally's gate gives it back to its own garden.
        obj.owner = obj.gateOf !== undefined && allied(m, s, obj.gateOf) ? obj.gateOf : s
        obj.takenAt = m.tick
        p.marks++
        if (obj.xpAt[s] <= m.tick) {
          gainXp(m, s, B.xp.mark)
          obj.xpAt[s] = m.tick + ticks(B.mark.repeat)
        }
        fx(m, 'mark', h.pos, to, s)
        cancel(h)
      }
    } else if (++h.focus >= focusTime(m, s)) {
      h.bladder = h.bladderMax
      fx(m, 'drink', to, h.pos, s)
      cancel(h)
    }
  }
  for (const h of finishing) {
    const a = h.intent
    if (a.type === 'prank' && !visitError(m, h.id, a.target)) score(m, m.players[h.id], a)
    cancel(h)
  }
}
export function checkGates(m: Match) {
  const n = m.players.length
  for (const s of active(m)) {
    const h = m.players[s].hero
    if (h.hp <= 0) continue
    const zone = district(h.pos, n)
    if (zone >= 0 && zone !== s && !mayVisit(m, s, zone)) {
      const outside = at(zone, 0, 6.1, n)
      fx(m, 'evict', h.pos, outside, s)
      h.pos = outside
      cancel(h)
    } else if (h.path.some((q) => !accessible(m, s, q))) cancel(h)
  }
}
