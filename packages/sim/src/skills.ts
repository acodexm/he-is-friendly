import type { Command, Dog, Fighter, Hero, Match, Point, Reason, Side } from '@friendly/protocol'
import { cancel, damage, enemies, heal, unavailable } from './combat'
import { B, ticks } from './config'
import { approach, dist, inYard, pos } from './map'
import { fx } from './match'
import { clearSegment, gardenRoute, replanDisplaced, segmentDistance } from './routes'

type Cast = Extract<Command, { type: 'skill' }>
const epsilon = 1e-8

// Test the whole swept path. Opposite endpoints can both be walkable even
// when a tower, a fence or the gap between two gardens lies between them.
function clip(from: Point, to: Point, valid: (p: Point) => boolean) {
  const length = dist(from, to)
  const steps = Math.ceil(length * 10)
  for (let i = 1; i <= steps; i++) {
    const p = approach(from, to, (length * i) / steps)
    if (valid(p)) continue
    let low = (length * (i - 1)) / steps,
      high = (length * i) / steps
    for (let j = 0; j < 16; j++) {
      const mid = (low + high) / 2
      if (valid(approach(from, to, mid))) low = mid
      else high = mid
    }
    return approach(from, to, low)
  }
  return { ...to }
}

function inPark(m: Match, p: Point) {
  return m.players.length <= 2
    ? Math.abs(p.x) <= 6 && Math.abs(p.y) <= 7
    : Math.hypot(p.x, p.y) <= 7 + epsilon
}

function pushDog(m: Match, d: Dog, to: Point) {
  const valid = (p: Point) =>
    inPark(m, p) ||
    (inYard(d.defender, p, m.players.length) &&
      clearSegment(m, d.defender, d.pos, p) &&
      gardenRoute(m, d.defender, p) !== null)
  d.pos = clip(d.pos, to, valid)
  d.yard = !inPark(m, d.pos)
  replanDisplaced(m, d)
}

function roll(m: Match, h: Hero, to: Point): Reason | null {
  const cfg = B.heroes.lab,
    from = h.pos
  if (dist(from, to) < epsilon) return 'target'
  const end = clip(from, approach(from, to, cfg.wRange), (p) => clearSegment(m, h.id, from, p))
  const length = dist(from, end)
  if (length < epsilon) return 'blocked'
  const dx = (end.x - from.x) / length,
    dy = (end.y - from.y) / length
  cancel(h)
  h.pos = end
  h.facing = Math.atan2(dx, dy)
  fx(m, 'dash', from, end, h.id)
  for (const target of enemies(m, h.id)) {
    if (target.hp <= 0 || segmentDistance(target.pos, from, end) > cfg.rollRadius + epsilon) continue
    const p = target.pos,
      dest = pos(p.x + dx * cfg.push, p.y + dy * cfg.push)
    if ('kind' in target) pushDog(m, target, dest)
    else if ('breed' in target) {
      target.pos = clip(p, dest, (q) => clearSegment(m, target.id, p, q))
      if (dist(target.pos, p) > epsilon) cancel(target)
    } else target.pos = clip(p, dest, (q) => inPark(m, q))
    fx(m, 'dash', p, target.pos, h.id)
  }
  return null
}

function controlTime(target: Fighter, seconds: number) {
  return ticks(seconds * ('breed' in target && target.breed === 'husky' ? B.heroes.husky.control : 1))
}

function stun(m: Match, h: Hero, global: boolean): Reason | null {
  const targets = enemies(m, h.id, global)
  let count = 0
  for (const target of targets) {
    if (target.hp <= 0 || ('kind' in target && target.immune > m.tick)) continue
    if (!global && dist(target.pos, h.pos) > B.heroes.chi.wRange + epsilon) continue
    const seconds = global
      ? 'breed' in target
        ? B.heroes.husky.rHero
        : B.heroes.husky.rDogs
      : B.heroes.chi.stun
    const until = m.tick + controlTime(target, seconds)
    if (until <= target.stun) continue
    target.stun = until
    if ('kind' in target) target.immune = until + ticks(B.combat.immunity)
    if ('breed' in target) {
      if (target.focus || target.intent.type === 'recall') cancel(target)
      if (global) fx(m, 'howl', target.pos, target.pos, h.id)
    }
    count++
  }
  if (!count) return 'target'
  fx(m, global ? 'howl' : 'stun', h.pos, h.pos, h.id)
  return null
}

function howl(m: Match, h: Hero, to: Point): Reason | null {
  const cfg = B.heroes.husky
  const length = dist(to, h.pos)
  if (length < epsilon) return 'target'
  const dx = (to.x - h.pos.x) / length,
    dy = (to.y - h.pos.y) / length
  const limit = Math.cos((cfg.angle * Math.PI) / 360)
  const targets = enemies(m, h.id).filter((t) => {
    const d = dist(h.pos, t.pos)
    const dot = (t.pos.x - h.pos.x) * dx + (t.pos.y - h.pos.y) * dy
    return d <= cfg.qRange + epsilon && dot + epsilon >= d * limit
  })
  if (!targets.length) return 'target'
  h.facing = Math.atan2(dx, dy)
  h.attacked = m.tick
  fx(m, 'howl', h.pos, approach(h.pos, to, cfg.qRange), h.id)
  for (const t of targets) {
    damage(m, t, cfg.qDamage, h.id, true)
    if (t.hp > 0 && (t.slow <= m.tick || t.slowFactor <= cfg.slow)) {
      t.slow = m.tick + controlTime(t, cfg.slowTime)
      t.slowFactor = cfg.slow
    }
  }
  return null
}

function bite(m: Match, h: Hero, id: number): Reason | null {
  const target = enemies(m, h.id).find((t) => t.id === id)
  if (!target || h.breed === 'husky') return 'target'
  const cfg = B.heroes[h.breed]
  if (dist(h.pos, target.pos) > cfg.qRange + epsilon) return 'range'
  const from = h.pos
  if (h.breed === 'chi') {
    // A leap can clear a tower but cannot land on one or inside an enemy plot.
    if (!clearSegment(m, h.id, target.pos, target.pos)) return 'blocked'
    cancel(h)
    h.pos = { ...target.pos }
    fx(m, 'dash', from, h.pos, h.id)
  }
  h.facing = Math.atan2(target.pos.x - from.x, target.pos.y - from.y)
  h.attacked = m.tick
  fx(m, 'bite', from, target.pos, h.id, cfg.qDamage)
  const initial = h.hp
  damage(m, target, cfg.qDamage, h.id, true)
  if (h.breed === 'lab') {
    heal(h, B.heroes.lab.qHeal)
    if (h.hp > initial) fx(m, 'heal', h.pos, h.pos, h.id, h.hp - initial)
  }
  return null
}

function cast(m: Match, h: Hero, cmd: Cast): Reason | null {
  if (cmd.key === 'q') {
    if (h.breed === 'husky') return cmd.to && cmd.target === undefined ? howl(m, h, cmd.to) : 'target'
    return cmd.target !== undefined && !cmd.to ? bite(m, h, cmd.target) : 'target'
  }
  if (cmd.key === 'w' && h.breed === 'lab')
    return cmd.to && cmd.target === undefined ? roll(m, h, cmd.to) : 'target'
  if (cmd.to || cmd.target !== undefined) return 'target'
  if (cmd.key === 'w') {
    if (h.breed === 'chi') return stun(m, h, false)
    cancel(h)
    h.invulnerable = m.tick + ticks(B.heroes.husky.wTime)
    fx(m, 'freeze', h.pos, h.pos, h.id)
    return null
  }
  if (h.breed === 'husky') return stun(m, h, true)
  h.ultimate = m.tick + ticks(B.heroes[h.breed].rTime)
  if (h.breed === 'chi') {
    const cfg = B.heroes.chi
    h.shield = cfg.shield
    if (h.attackAt > m.tick) h.attackAt = m.tick + Math.ceil((h.attackAt - m.tick) / cfg.rRate)
    fx(m, 'shield', h.pos, h.pos, h.id, cfg.shield)
  } else fx(m, 'dash', h.pos, h.pos, h.id)
  return null
}

export function skill(m: Match, s: Side, cmd: Cast): Reason | null {
  const p = m.players[s],
    h = p.hero
  if (m.tick < ticks(B.open)) return 'closed'
  if (h.hp <= 0) return 'rest'
  if (unavailable(h, m.tick)) return 'stun'
  if (cmd.key === 'r' && p.level < B.xp.ultimate) return 'level'
  if (h.readyAt[cmd.key] > m.tick) return 'skill'
  const cfg = B.skills[cmd.key]
  if (h.energy < cfg.energy) return 'energy'
  const error = cast(m, h, cmd)
  if (error) return error
  h.energy -= cfg.energy
  h.readyAt[cmd.key] = m.tick + ticks(cfg.cooldown)
  return null
}
