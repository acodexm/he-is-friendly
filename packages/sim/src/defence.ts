import type { Hero, Match, Point, Reason, Side } from '@friendly/protocol'
import { B, ticks } from './config'
import { damage, unavailable } from './combat'
import { interval, power, radius } from './economy'
import { active, dist, district, gate } from './map'
import { fx } from './match'
import { allied } from './teams'

// The trap is created at the authoritative dog's feet. It immediately affects
// other dogs. Its maker must step out first, then is as vulnerable as anyone.
export function drop(m: Match, s: Side): Reason | null {
  const h = m.players[s].hero,
    cfg = B.towers.poop
  if (h.hp <= 0) return 'rest'
  if (unavailable(h, m.tick)) return 'stun'
  if (h.dropAt > m.tick) return 'cooldown'
  if (m.towers.some((t) => t.kind === 'poop' && dist(t.pos, h.pos) < cfg.range)) return 'occupied'
  const mine = m.towers.filter((t) => t.side === s && t.kind === 'poop')
  if (mine.length >= cfg.max) m.towers.splice(m.towers.indexOf(mine[0]), 1)
  m.towers.push({
    id: m.nextId++,
    side: s,
    kind: 'poop',
    pos: { ...h.pos },
    up: false,
    uses: 1,
    spent: 0,
    triggeredBy: s,
    readyAt: m.tick,
    off: 0,
    expires: m.tick + ticks(cfg.duration),
  })
  h.dropAt = m.tick + ticks(cfg.interval)
  fx(m, 'build', h.pos, h.pos, s)
  return null
}

function slow(m: Match, h: Hero, factor: number, time: number) {
  if (h.slow <= m.tick || factor >= h.slowFactor) {
    h.slow = m.tick + ticks(time)
    h.slowFactor = factor
  }
}
function frighten(m: Match, h: Hero, from: Point, s: Side, seconds: number) {
  if (h.immune > m.tick) return
  h.stun = m.tick + ticks(seconds * (h.breed === 'husky' ? B.heroes.husky.control : 1))
  h.immune = h.stun + ticks(B.combat.immunity)
  fx(m, 'stun', from, h.pos, s)
}
export function defenceStep(m: Match) {
  if (!m.towers.length && !m.players.some((p) => p.catUntil > m.tick)) return
  const n = m.players.length
  const dogs = active(m)
    .map((s) => m.players[s].hero)
    .filter((h) => h.hp > 0)
  for (const t of m.towers) {
    const p = m.players[t.side]
    if (t.kind === 'poop') {
      if (t.expires !== undefined && t.expires <= m.tick) {
        t.uses = 0
        continue
      }
      const cfg = B.towers.poop
      if (t.triggeredBy !== undefined && dist(m.players[t.triggeredBy].hero.pos, t.pos) > cfg.range)
        t.triggeredBy = undefined
      // Simultaneous steps share the effect, with no bias toward a lower ID.
      for (const h of dogs) {
        if (h.id === t.triggeredBy || dist(h.pos, t.pos) > cfg.range) continue
        slow(m, h, cfg.slow, cfg.time)
        t.uses = 0
        fx(m, 'poop', t.pos, h.pos, h.id)
      }
      continue
    }
    if (t.readyAt > m.tick || p.outAt !== null) continue
    const zone = district(t.pos, n)
    if (
      zone === -1 &&
      !m.places.some(
        (o) => o.kind !== 'lamp' && allied(m, t.side, o.owner) && dist(o.pos, t.pos) <= B.mark.reach,
      )
    ) {
      t.off = m.tick + 1
      continue
    }
    t.off = 0
    const target = dogs
      .filter(
        (h) =>
          !allied(m, h.id, t.side) &&
          h.invulnerable <= m.tick &&
          district(h.pos, n) === zone &&
          dist(h.pos, t.pos) <= radius(p, t.kind) &&
          (t.kind !== 'cat' || h.immune <= m.tick),
      )
      .sort((a, b) => dist(t.pos, a.pos) - dist(t.pos, b.pos) || a.id - b.id)[0]
    if (!target) continue
    const strength = power(p, t)
    if (t.kind === 'cat') frighten(m, target, t.pos, t.side, strength)
    if (t.kind === 'ball') {
      slow(m, target, B.towers.ball.slow, strength)
      fx(m, 'ball', t.pos, target.pos, t.side)
    }
    if (t.kind === 'water' || t.kind === 'granny') {
      fx(m, t.kind === 'water' ? 'spray' : 'slipper', t.pos, target.pos, t.side, strength)
      damage(m, target, strength, t.side)
    }
    t.readyAt = m.tick + interval(p, t.kind)
  }
  for (const p of m.players) {
    if (p.outAt !== null || p.catUntil <= m.tick || p.catAt > m.tick) continue
    const s = p.hero.id,
      at = gate(s, n)
    const h = dogs.find(
      (h) =>
        !allied(m, h.id, s) &&
        h.invulnerable <= m.tick &&
        h.immune <= m.tick &&
        dist(at, h.pos) <= B.towers.cat.range,
    )
    if (h) {
      frighten(m, h, at, s, B.towers.cat.base)
      p.catAt = m.tick + ticks(B.towers.cat.interval)
    }
  }
  if (m.towers.some((t) => !t.uses)) m.towers = m.towers.filter((t) => t.uses > 0)
}
