import type { Command, Match, Place, Side } from '@friendly/protocol'
import { command } from './commands'
import { B, ticks } from './config'
import {
  at,
  bed,
  bowl,
  dist,
  gate,
  hasTerritory,
  lampFor,
  local,
  mayVisit,
  opponents,
  spout,
} from './map'
import { contested, markError } from './movement'
import { unavailable } from './combat'
import { allied } from './teams'

// The neighbourhood dog explores, rests, then pays a short visit. It never
// auto-targets a player's hero. All objectives use the same commands as touch.
export function bot(m: Match, s: Side) {
  const cfg = B.bot
  if (m.tick % ticks(cfg.each) !== 0) return
  const p = m.players[s],
    h = p.hero,
    a = h.intent,
    n = m.players.length
  const play = (cmd: Command) => command(m, s, cmd) === null
  if (p.pending && p.choices.length) play({ type: 'perk', perk: p.choices[0] })
  if (unavailable(h, m.tick)) return
  const home = bed(s, n)
  if (h.hp < h.maxHp * cfg.healthToRetreat && dist(h.pos, home) > B.combat.bedRange) {
    if (a.type !== 'recall') play({ type: 'recall' })
    return
  }
  if (dist(h.pos, home) <= B.combat.bedRange && h.hp < h.maxHp * 0.88) return
  if (a.type === 'mark' && contested(m, a.target)) {
    play({ type: 'move', to: gate(s, n) })
    return
  }
  if (a.type !== 'idle') return
  const rivals = opponents(m, s)
  if (!rivals.length) return
  // A bot never spends a gate another teammate just earned.
  const open = rivals.find((t) => lampFor(m, t).owner === s && mayVisit(m, s, t))
  if (open !== undefined) {
    const choices = ['sausage', 'bark', 'dig', 'bark'] as const
    play({
      type: 'prank',
      target: open,
      kind: choices[(p.raids + ((m.seed + s) % choices.length)) % choices.length],
    })
    return
  }
  if (h.bladder < B.mark.cost * 1.6) {
    const sources = m.players
      .map((_, i) => ({ i, d: dist(h.pos, spout(i, n)) }))
      .sort((a, b) => a.d - b.d)
    if (dist(h.pos, bowl(s, n)) < sources[0].d) play({ type: 'interact', target: 'bowl' })
    else play({ type: 'interact', target: 'fountain', fountainSide: sources[0].i })
    return
  }
  const own = lampFor(m, s)
  const mark = (place: Place) => play({ type: 'interact', target: place.id })
  const fresh = (lamp: Place) =>
    lamp.takenAt !== undefined && m.tick - lamp.takenAt <= ticks(cfg.reclaimAfter)
  const claimed = (lamp: Place) =>
    m.players.some((q) => q.hero.intent.type === 'mark' && q.hero.intent.target === lamp.id)
  if (!allied(m, s, own.owner) && !fresh(own) && !claimed(own) && mark(own)) return
  // Defend an ally whose gate is still exposed, without piling onto a mark.
  if (m.lineup.size > 1) {
    const loose = m.places.find(
      (o) =>
        o.gateOf !== undefined &&
        allied(m, s, o.gateOf) &&
        m.players[o.gateOf].outAt === null &&
        !allied(m, s, o.owner) &&
        !fresh(o) &&
        !claimed(o),
    )
    if (loose && mark(loose)) return
  }
  const salt = (m.seed + 7 * s) % 11
  const visiting = m.tick >= ticks(cfg.firstVisit + salt) && m.tick - p.lastRaid >= ticks(cfg.break)
  const hasMark = hasTerritory(m, s)
  if (visiting && hasMark) {
    const start = (p.raids + s + m.seed) % rivals.length
    for (let i = 0; i < rivals.length; i++) {
      const lamp = lampFor(m, rivals[(start + i) % rivals.length])
      if (claimed(lamp) || (lamp.owner !== lamp.gateOf && fresh(lamp))) continue
      if (!markError(m, s, lamp.id) && mark(lamp)) return
    }
  }
  // Optional home defence. Never build a wall or blanket the park.
  if (m.tick >= ticks(105) && !m.towers.some((t) => t.side === s && t.kind === 'water')) {
    play({ type: 'build', kind: 'water', at: at(s, 1.35, 10.43, n) })
  }
  if (m.tick < ticks(6 + salt)) return
  if (hasMark && (m.tick + ticks(salt)) % ticks(cfg.explore) >= ticks(cfg.each)) return
  const candidates = m.places.filter(
    (o) =>
      o.kind !== 'lamp' &&
      !allied(m, s, o.owner) &&
      (o.owner === null || !hasMark || m.tick - (o.takenAt ?? 0) > ticks(60)) &&
      !claimed(o),
  )
  const score = (o: Place) =>
    dist(h.pos, o.pos) + (o.owner === null ? 0 : 8) - local(s, o.pos, n).y * 0.2
  candidates.sort((a, b) => score(a) - score(b))
  if (
    candidates.length &&
    (!hasMark || m.places.filter((o) => o.owner === s && o.kind !== 'lamp').length < 3)
  ) {
    mark(candidates[0])
    return
  }
  if (dist(h.pos, home) > 2.5) play({ type: 'recall' })
  else play({ type: 'move', to: at(s, 0, 6.45, n) })
}
