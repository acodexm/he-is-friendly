import { MAX_PLAYERS, type Match } from '@friendly/protocol'
import { damage, heal } from './combat'
import { B, HZ, ticks } from './config'
import { earn, gainXp } from './economy'
import { active, approach, bossHome, dist, inYard, pos } from './map'
import { fx } from './match'

// Starting and ending an event before regeneration makes its interval [start, end).
export function parkClock(m: Match) {
  const cfg = B.events
  if (m.park && m.tick >= m.park.end) m.park = null
  const period = ticks(cfg.each)
  if (m.tick > 0 && m.tick < ticks(B.extra) && m.tick % period === 0) {
    const kind = m.events[m.tick / period - 1]
    m.park = { kind, start: m.tick, end: m.tick + ticks(cfg[kind]), animal: null, food: [] }
    if (kind === 'rain') {
      for (const place of m.places) if (place.kind === 'tree') place.owner = null
    } else if (kind === 'grill') {
      const d = cfg.foodOffset
      m.park.food = [pos(-d, d), pos(d, d), pos(d, -d), pos(-d, -d)]
    }
  }
  if (m.park?.kind === 'squirrel' && m.park.animal === null && m.tick > m.park.start) return
  if (m.park?.kind === 'squirrel') {
    const progress = (m.tick - m.park.start) / (m.park.end - m.park.start - 1)
    m.park.animal = pos((progress * 2 - 1) * cfg.crossingRadius, 0)
  }
  if (m.tick === ticks(B.boss.time)) {
    m.boss = {
      id: MAX_PLAYERS,
      pos: { ...bossHome },
      hp: B.boss.hp,
      maxHp: B.boss.hp,
      hit: -1,
      stun: 0,
      slow: 0,
      slowFactor: 0,
      attackAt: 0,
      target: null,
      damage: m.players.map(() => 0),
      lastHit: m.players.map(() => -1),
    }
    fx(m, 'boss', bossHome)
  }
}

export function collectFood(m: Match) {
  if (m.park?.kind === 'squirrel' && m.park.animal) {
    const q = m.park.animal
    const caught = active(m).filter(
      (s) => m.players[s].hero.hp > 0 && dist(m.players[s].hero.pos, q) <= B.events.catchRange,
    )
    if (caught.length) {
      for (const s of caught) {
        gainXp(m, s, B.events.squirrelXp)
        fx(m, 'treat', q, m.players[s].hero.pos, s, B.events.squirrelXp)
      }
      m.park.animal = null
    }
  }
  if (m.park?.kind !== 'grill' || !m.park.food.length) return
  const sides = active(m)
  m.park.food = m.park.food.filter((food) => {
    // Sample everyone after movement before removing any sausage.
    const taking = sides.filter((s) => {
      const h = m.players[s].hero
      return h.hp > 0 && dist(h.pos, food) <= B.events.foodRange + 1e-8
    })
    if (!taking.length) return true
    const coins = Math.floor(B.events.foodCoins / taking.length)
    const hp = Math.floor(B.events.foodHp / taking.length)
    for (const s of taking) {
      const p = m.players[s]
      earn(p, coins)
      heal(p.hero, hp)
      fx(m, 'treat', food, p.hero.pos, s, coins)
    }
    return false
  })
}

// Commands can arrive between ticks. Close their volley before advancing the
// clock, and the automatic-attack volley once all heroes have hit.
export function settleBoss(m: Match) {
  const cat = m.boss
  if (!cat || cat.hp > 0) return
  m.boss = null
  const last = cat.lastHit.flatMap((time, s) => (time === cat.hit && time >= 0 ? [s] : []))
  const max = Math.max(...last.map((s) => cat.damage[s]))
  const leaders = last.filter((s) => max - cat.damage[s] < 1e-8)
  const winner = leaders.length === 1 ? leaders[0] : null
  for (const s of leaders) {
    const p = m.players[s]
    gainXp(m, s, Math.floor(B.xp.boss / leaders.length))
    if (p.hero.breed === 'lab') heal(p.hero, B.heroes.lab.heal)
    if (winner === s) {
      p.catAt = m.tick
      p.catUntil = m.tick + ticks(B.boss.help)
    }
  }
  const trees = m.places.filter((o) => o.kind === 'tree')
  const tree = trees.sort((a, b) => dist(a.pos, cat.pos) - dist(b.pos, cat.pos))[0]
  fx(m, 'boss', cat.pos, tree.pos, winner, B.xp.boss)
}

export function bossStep(m: Match) {
  const cat = m.boss
  if (!cat || cat.hp <= 0) return
  const cfg = B.boss
  // A single aggressor cannot draw the cat away from the park. Losing
  // aggro never erases earlier contributions toward a contested last hit.
  const targets = m.players.flatMap((p, s) => {
    if (cat.lastHit[s] < 0) return []
    const h = p.hero
    if (
      p.outAt !== null ||
      h.hp <= 0 ||
      h.invulnerable > m.tick ||
      inYard(s, h.pos, m.players.length) ||
      dist(h.pos, bossHome) > cfg.leash + 1e-8
    ) {
      cat.lastHit[s] = -1
      return []
    }
    return [h]
  })
  targets.sort(
    (a, b) =>
      cat.lastHit[b.id] - cat.lastHit[a.id] ||
      dist(a.pos, cat.pos) - dist(b.pos, cat.pos) ||
      a.id - b.id,
  )
  const focus = targets[0]
  cat.target = focus?.id ?? null
  if (cat.stun > m.tick) return
  const speed = (cfg.speed * (cat.slow > m.tick ? 1 - cat.slowFactor : 1)) / HZ
  if (!focus) {
    cat.pos = approach(cat.pos, bossHome, speed)
    return
  }
  const gap = dist(cat.pos, focus.pos) - cfg.range
  if (gap > 0) cat.pos = approach(cat.pos, focus.pos, Math.min(speed, gap))
  if (cat.attackAt > m.tick) return
  for (const h of targets) {
    if (dist(cat.pos, h.pos) > cfg.range + 1e-8) continue
    fx(m, 'bite', cat.pos, h.pos, null, cfg.attack)
    damage(m, h, cfg.attack, null)
    cat.attackAt = m.tick + ticks(cfg.delay)
  }
}
