import {
  type Defence,
  type Dog,
  type Match,
  type Player,
  type Point,
  type Tower,
  type Reason,
  type Recruit,
  type Side,
} from '@friendly/protocol'
import { B, HZ, ticks } from './config'
import { earn, gainXp, has, interval, losePatience, power, radius } from './economy'
import { gate, other, dist, moveAlong, chair, active, inYard, opponents } from './map'
import { fx } from './match'
import {
  routeDog,
  distanceLeft,
  ballTiles,
  pathToBall,
  pathLength,
  gardenRoute,
  parkRoute,
} from './routes'
import { damage } from './combat'

export const sent = (m: Match, s: Side) =>
  m.dogs.filter((d) => d.sender === s && !d.neutral && d.hp > 0).length
export function spawn(
  m: Match,
  defender: Side,
  kind: Recruit,
  neutral = true,
  sender = other(defender),
) {
  const p = m.players[sender],
    cfg = B.recruits[kind]
  const hp = cfg.hp * (!neutral && kind === 'puppy' && has(p, 'pack') ? 1 + B.perks.pack : 1)
  const speed = cfg.speed * (!neutral && kind === 'york' && has(p, 'race') ? 1 + B.perks.race : 1)
  const d: Dog = {
    id: m.nextId++,
    defender,
    kind,
    hp,
    maxHp: hp,
    speed,
    neutral,
    sender: neutral ? null : sender,
    pos: gate(neutral ? defender : sender, m.players.length),
    yard: neutral,
    path: [],
    hit: -100,
    stun: 0,
    immune: 0,
    slow: 0,
    slowFactor: 0,
    lure: 0,
    lurePath: [],
    used: false,
    squirrel: 0,
    distraction: 0,
  }
  routeDog(m, d)
  m.dogs.push(d)
  return d
}
export function recruit(m: Match, s: Side, kind: Recruit, target?: Side): Reason | null {
  if (m.tick < ticks(B.open)) return 'closed'
  const available = opponents(m, s)
  const defender = target ?? (available.length === 1 ? available[0] : -1)
  if (!available.includes(defender)) return 'target'
  const cfg = B.recruits[kind],
    p = m.players[s]
  if (sent(m, s) >= B.combat.limit) return 'limit'
  if (p.coins < cfg.cost) return 'money'
  p.coins -= cfg.cost
  p.income = Math.min(B.economy.cap, p.income + cfg.income)
  if (kind === 'puppy') p.puppies++
  spawn(m, defender, kind, false, s)
  return null
}
export function wave(m: Match) {
  if (m.tick < ticks(B.wave.first) || (m.tick - ticks(B.wave.first)) % ticks(B.wave.each) !== 0) return
  const yorks = Math.min(B.wave.maxYork, Math.floor(m.tick / ticks(B.wave.yorkEvery)))
  for (const s of active(m)) {
    for (let i = 0; i < B.wave.puppies; i++) spawn(m, s, 'puppy')
    for (let i = 0; i < yorks; i++) spawn(m, s, 'york')
  }
}
function raid(m: Match, d: Dog) {
  const s = d.defender
  const n = B.recruits[d.kind].prank * (m.tick >= ticks(B.extra) ? B.double : 1)
  if (d.sender !== null) {
    const sender = m.players[d.sender]
    sender.raids++
    gainXp(m, d.sender, B.xp.raid)
    if (sender.hero.trait === 'thief') earn(sender, B.traits.thief)
  }
  fx(m, 'raid', d.pos, chair(s, m.players.length), s, n)
  d.hp = 0
  return n
}
// Every dog reacts at most once to a particular crossing, even if a chase
// ends while the squirrel is still nearby. Keep the last destination if the
// squirrel leaves the map before the three seconds have elapsed.
function distracted(m: Match, d: Dog, amount: number) {
  const event = m.park
  if (event?.kind === 'squirrel' && event.animal && !d.neutral && !d.yard) {
    if (d.squirrel !== event.start && dist(d.pos, event.animal) <= B.events.range + 1e-8) {
      d.squirrel = event.start
      d.distraction = m.tick + ticks(B.events.chase)
    }
    if (d.distraction > m.tick) d.path = [event.animal]
  }
  if (d.distraction <= m.tick) return false
  d.pos = moveAlong(d.pos, d.path, amount)
  return true
}

export function dogStep(m: Match) {
  let losses: number[] | undefined
  for (const d of m.dogs) {
    if (d.hp <= 0) continue
    if (d.distraction && d.distraction <= m.tick) {
      d.distraction = 0
      routeDog(m, d)
    }
    if (d.lure && d.lure <= m.tick) {
      d.lure = 0
      d.lurePath = []
      routeDog(m, d)
    }
    if (d.stun > m.tick) continue
    const amount = (d.speed / HZ) * (d.slow > m.tick ? 1 - d.slowFactor : 1)
    if (d.lure > m.tick) {
      if (d.lurePath.length) {
        d.pos = moveAlong(d.pos, d.lurePath, amount)
        d.yard = inYard(d.defender, d.pos, m.players.length)
        routeDog(m, d)
      }
      continue
    }
    if (distracted(m, d, amount)) continue
    d.pos = moveAlong(d.pos, d.path, amount)
    if (!d.path.length) {
      if (!d.yard) {
        d.yard = true
        routeDog(m, d)
      } else if (dist(d.pos, chair(d.defender, m.players.length)) < 0.01) {
        losses ??= Array<number>(m.players.length).fill(0)
        losses[d.defender] += raid(m, d)
      } else routeDog(m, d)
    }
  }
  // Last Bite sees one net change of patience for simultaneous arrivals.
  // The order of IDs must not decide whether a lethal wave becomes survivable.
  losses?.forEach((value, s) => {
    if (value) losePatience(m, s, value)
  })
  m.dogs = m.dogs.filter((d) => d.hp > 0)
}

const within = (a: Point, b: Point, r: number) => dist(a, b) <= r + 1e-8
const controllable = (m: Match, d: Dog) => d.immune <= m.tick && d.lure <= m.tick && d.stun <= m.tick

export function targets(m: Match, p: Player, origin: Point, range: number, kind?: Defence) {
  const s = p.hero.id
  const control = kind === 'cat' || kind === 'ball'
  const dogs = m.dogs.filter(
    (d) =>
      d.defender === s && d.hp > 0 && (!control || controllable(m, d)) && within(origin, d.pos, range),
  )
  if (dogs.length < 2) return dogs
  // A dog just outside a long maze must not jump the queue ahead of dogs
  // already inside it. The common final leg cancels for park-only targets.
  const mixed = dogs.some((d) => d.yard) && dogs.some((d) => !d.yard)
  const yard = mixed ? pathLength(gate(s, m.players.length), gardenRoute(m, s) ?? []) : 0
  const ranking = dogs.map((d) => ({
    d,
    // A squirrel temporarily replaces d.path with the animal's last position.
    left:
      d.distraction && !d.yard
        ? pathLength(d.pos, parkRoute(s, d.pos, m.players.length)) + yard
        : distanceLeft(d, yard),
  }))
  ranking.sort((a, b) => (Math.abs(a.left - b.left) < 1e-8 ? a.d.id - b.d.id : a.left - b.left))
  return ranking.map((r) => r.d)
}

function silence(m: Match, d: Dog) {
  const cfg = B.recruits.husky
  let target: Tower | undefined
  let nearest: number = cfg.reach
  for (const t of m.towers) {
    if (t.side !== d.defender || t.kind === 'poop' || t.off > m.tick) continue
    const range = dist(d.pos, t.pos)
    if (range < nearest - 1e-8 || (!target && range <= nearest + 1e-8)) {
      nearest = range
      target = t
    }
  }
  if (!target) return
  target.off = m.tick + ticks(cfg.disable)
  d.used = true
  fx(m, 'disable', d.pos, target.pos, d.defender)
}

function trap(m: Match, t: Tower, dogs: Dog[]) {
  const cfg = B.towers.poop
  for (const d of dogs) {
    // The second charge is for a different dog, never the next animation frame.
    if (t.triggeredBy === d.id) continue
    fx(m, 'poop', t.pos, d.pos, t.side)
    if (d.kind === 'lab' && !d.used) {
      d.used = true
      t.uses = 0
      break
    }
    d.slowFactor = cfg.slow
    d.slow = m.tick + ticks(cfg.time)
    t.triggeredBy = d.id
    if (--t.uses === 0) break
  }
}

function cat(m: Match, side: Side, at: Point, dogs: Dog[], limit: number) {
  const selected = dogs.slice(0, limit)
  if (!selected.length) return false
  for (const d of selected) {
    d.stun = m.tick + ticks(B.towers.cat.time)
    d.immune = d.stun + ticks(B.combat.immunity)
    fx(m, 'stun', at, d.pos, side)
  }
  return true
}

function throwBall(m: Match, t: Tower, dogs: Dog[], limit: number) {
  const selected = dogs.slice(0, limit)
  if (!selected.length) return false
  const lead = selected[0]
  const cfg = B.towers.ball
  const water = m.towers.filter((w) => w.side === t.side && w.kind === 'water' && w.off <= m.tick)
  // Prefer a reachable side tile under a sprinkler, then the shortest detour.
  // Break exact ties in the garden's frame of reference, in ballTiles order.
  let best: Point | undefined
  let bestScore = -1,
    bestCost = Infinity
  for (const tile of ballTiles(m, lead)) {
    if (!within(t.pos, tile, cfg.range)) continue
    const route = pathToBall(m, lead, tile)
    if (!route?.length) continue
    const cost = pathLength(lead.pos, route)
    const reachable = cost <= lead.speed * cfg.time + 1e-8
    const wet = water.some((w) => within(w.pos, tile, B.towers.water.range))
    const score = (reachable ? 2 : 0) + (wet ? 1 : 0)
    if (score > bestScore || (score === bestScore && cost < bestCost - 1e-8)) {
      bestScore = score
      bestCost = cost
      best = tile
    }
  }
  if (!best) return false
  fx(m, 'ball', t.pos, best, t.side)
  for (const d of selected) {
    const route = pathToBall(m, d, best)
    if (!route) continue
    d.lurePath = route
    d.lure = m.tick + ticks(cfg.time)
    d.immune = d.lure + ticks(B.combat.immunity)
    d.distraction = 0
  }
  return true
}

export function defenceStep(m: Match) {
  if (!m.dogs.length) return
  // A newly arrived husky can silence an in-range launcher before it fires.
  for (const d of m.dogs)
    if (d.kind === 'husky' && !d.used && d.hp > 0 && d.stun <= m.tick) silence(m, d)
  let spent = false
  for (const t of m.towers) {
    if (t.off > m.tick || t.readyAt > m.tick) continue
    const p = m.players[t.side]
    const dogs = targets(m, p, t.pos, radius(p, t.kind), t.kind)
    if (!dogs.length) continue
    const strength = power(p, t)
    switch (t.kind) {
      case 'poop':
        trap(m, t, dogs)
        if (!t.uses) spent = true
        continue
      case 'granny':
        fx(m, 'slipper', t.pos, dogs[0].pos, t.side, strength)
        damage(m, dogs[0], strength, t.side)
        break
      case 'water':
        fx(m, 'spray', t.pos, t.pos, t.side)
        for (const d of dogs) damage(m, d, strength, t.side)
        break
      case 'cat':
        if (!cat(m, t.side, t.pos, dogs, strength)) continue
        break
      case 'ball':
        if (!throwBall(m, t, dogs, strength)) continue
        break
    }
    t.readyAt = m.tick + interval(p, t.kind)
  }
  if (spent) m.towers = m.towers.filter((t) => t.kind !== 'poop' || t.uses > 0)
  for (const p of m.players) {
    if (p.outAt !== null || p.catUntil <= m.tick || p.catAt > m.tick) continue
    const side = p.hero.id,
      at = gate(side, m.players.length)
    const dogs = targets(m, p, at, radius(p, 'cat'), 'cat')
    if (cat(m, side, at, dogs, B.towers.cat.base)) p.catAt = m.tick + interval(p, 'cat')
  }
}
