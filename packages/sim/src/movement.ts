import {
  type Command,
  type Hero,
  type Match,
  type Point,
  type Reason,
  type Side,
} from '@friendly/protocol'
import { B, HZ, ticks } from './config'
import { attackRange, cancel, enemies, speed, unavailable } from './combat'
import { gainXp, has } from './economy'
import { accessible, bed, bowl, dist, spout, moveAlong, active } from './map'
import { fx } from './match'
import { walkRoute } from './routes'

type Order = Extract<Command, { type: 'move' | 'attack' | 'interact' | 'recall' }>
export function order(m: Match, s: Side, cmd: Order): Reason | null {
  const h = m.players[s].hero
  if (h.hp <= 0) return 'rest'
  if (unavailable(h, m.tick)) return 'stun'
  if (cmd.type === 'recall') {
    if (h.intent.type !== 'recall') {
      cancel(h)
      h.intent = cmd
    }
    return null
  }
  if (cmd.type === 'attack') {
    if (m.tick < ticks(B.open)) return 'closed'
    if (!enemies(m, s).some((t) => t.id === cmd.target)) return 'target'
    cancel(h)
    h.intent = cmd
    return null
  }
  if (cmd.type === 'move') {
    if (!accessible(m, s, cmd.to)) return m.phase === 'prep' ? 'closed' : 'enemyYard'
    const path = walkRoute(m, s, h.pos, cmd.to)
    if (!path) return 'occupied'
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
    const obj = m.places[id]
    if (!obj) return 'target'
    if (obj.owner === s) return 'mine'
    if (h.bladder < B.mark.cost) return 'empty'
    to = obj.pos
  } else to = id === 'bowl' ? bowl(s, m.players.length) : spout(fountainSide, m.players.length)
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
  if (a.type === 'mark') return m.places[a.target].pos
  if (a.type === 'drink')
    return a.target === 'bowl'
      ? bowl(h.id, m.players.length)
      : spout(a.fountainSide ?? h.id, m.players.length)
  if (a.type === 'move') return a.to
  if (a.type === 'attack') return enemies(m, h.id).find((t) => t.id === a.target)?.pos ?? null
  return null
}
export function moveHeroes(m: Match) {
  for (const s of active(m)) {
    const p = m.players[s],
      h = p.hero,
      a = h.intent
    if (unavailable(h, m.tick) || a.type === 'idle' || a.type === 'recall') continue
    const to = interactionPoint(m, h)
    if (!to) {
      cancel(h)
      continue
    }
    const range = a.type === 'attack' ? attackRange(p) : a.type === 'move' ? 0 : B.mark.range
    if (dist(h.pos, to) <= range + 1e-8) {
      if (a.type === 'move') cancel(h)
      else h.path = []
      continue
    }
    if (a.type === 'attack' || !h.path.length) h.path = walkRoute(m, s, h.pos, to) ?? []
    if (!h.path.length) {
      cancel(h)
      continue
    }
    const last = h.pos
    h.pos = moveAlong(h.pos, h.path, Math.min(speed(m, p) / HZ, dist(last, to) - range))
    h.focus = 0
    h.facing = Math.atan2(h.pos.x - last.x, h.pos.y - last.y)
    if (!h.path.length && a.type === 'move') cancel(h)
  }
}
export function focusTime(m: Match, s: Side) {
  const p = m.players[s]
  switch (p.hero.intent.type) {
    case 'mark':
      return ticks(has(p, 'fastMark') ? B.perks.fastMark : B.mark.time)
    case 'recall':
      return ticks(B.combat.recall)
    case 'drink':
      return ticks(B.mark.drink)
    default:
      return 0
  }
}
export function contested(m: Match, id: number) {
  return (
    m.players.filter((p) => {
      const h = p.hero,
        a = h.intent
      return (
        p.outAt === null &&
        a.type === 'mark' &&
        a.target === id &&
        !unavailable(h, m.tick) &&
        dist(h.pos, m.places[id].pos) <= B.mark.range + 1e-8
      )
    }).length >= 2
  )
}
export function focusStep(m: Match) {
  for (const s of active(m)) {
    const p = m.players[s],
      h = p.hero,
      a = h.intent
    if (unavailable(h, m.tick)) continue
    if (a.type === 'recall') {
      if (++h.focus >= ticks(B.combat.recall)) {
        fx(m, 'return', h.pos, bed(s, m.players.length), s)
        h.pos = bed(s, m.players.length)
        cancel(h)
      }
      continue
    }
    if (a.type !== 'mark' && a.type !== 'drink') continue
    const to = interactionPoint(m, h)!
    if (dist(h.pos, to) > B.mark.range + 1e-8) continue
    h.facing = Math.atan2(to.x - h.pos.x, to.y - h.pos.y)
    if (h.hit === m.tick) {
      cancel(h)
      continue
    }
    if (a.type === 'mark') {
      const obj = m.places[a.target]
      if (obj.owner === s || h.bladder < B.mark.cost) {
        cancel(h)
        continue
      }
      if (contested(m, a.target)) continue
      if (++h.focus >= focusTime(m, s)) {
        h.bladder -= B.mark.cost
        obj.owner = s
        if (obj.kind === 'tree') p.marks++
        if (obj.xpAt[s] <= m.tick) {
          gainXp(m, s, B.xp.mark)
          obj.xpAt[s] = m.tick + ticks(B.mark.repeat)
        }
        fx(m, 'mark', h.pos, to, s)
        cancel(h)
      }
    } else if (++h.focus >= ticks(B.mark.drink)) {
      h.bladder = h.bladderMax
      fx(m, 'drink', to, h.pos, s)
      cancel(h)
    }
  }
}
