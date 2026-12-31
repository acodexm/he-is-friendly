import type { Fighter, Hero, Match, Player, Side } from '@friendly/protocol'
import { B, HZ, ticks } from './config'
import { bed, dist, district, inYard, active } from './map'
import { has, gainXp } from './economy'
import { fx } from './match'
import { allied } from './teams'

// Do not leave a phantom sliver of HP or delay a cast by one step after a
// sequence of fractional gains such as ten ticks of +0.7 energy at the kennel.
const resource = (value: number) => Math.round(value * 1e8) / 1e8

export function heal(h: Hero, amount: number) {
  if (h.hp > 0)
    h.hp = Math.min(h.maxHp, resource(h.hp + amount * (h.trait === 'foodie' ? 1 + B.traits.foodie : 1)))
}
export function restTime(p: Player) {
  const base = p.hero.trait === 'sleepy' ? B.traits.sleepy : B.combat.rest
  return ticks(Math.max(B.perks.minRest, base - (has(p, 'nap') ? B.perks.nap : 0)))
}
export function attackRange(p: Player) {
  return B.combat.range + (has(p, 'fetch') ? B.perks.fetch : 0)
}
export function basicAttack(m: Match, s: Side, target: Fighter) {
  const p = m.players[s],
    h = p.hero
  const base = B.heroes[h.breed].attack + (p.level - 1) * B.xp.attack
  let bonus = has(p, 'teeth') ? B.perks.teeth : 0
  if (h.trait === 'aggressive') bonus += B.traits.aggressive
  if (h.trait === 'homebody' && inYard(s, h.pos, m.players.length)) bonus += B.traits.homebody
  if (h.breed === 'lab' && h.ultimate > m.tick) bonus += B.heroes.lab.rBoost
  if (h.breed === 'chi' && target.maxHp > h.maxHp) bonus += B.heroes.chi.bigBonus
  return base * (1 + bonus)
}
export const unavailable = (h: Hero, tick: number) =>
  h.hp <= 0 || h.rest > tick || h.stun > tick || h.invulnerable > tick
export function speed(m: Match, p: Player) {
  const h = p.hero
  let boost = has(p, 'zoom') ? B.perks.zoom : 0
  if (h.trait === 'timid' && h.hp < h.maxHp * B.traits.threshold) boost += B.traits.timid
  if (h.breed === 'lab' && h.ultimate > m.tick) boost += B.heroes.lab.rBoost
  return B.heroes[h.breed].speed * (1 + boost) * (h.slow > m.tick ? 1 - h.slowFactor : 1)
}
export function cancel(h: Hero) {
  h.intent = { type: 'idle' }
  h.path = []
  h.focus = 0
}
export function enemies(m: Match, s: Side, global = false): Fighter[] {
  const targets: Fighter[] = []
  const zone = district(m.players[s].hero.pos, m.players.length)
  for (const p of m.players) {
    const rival = p.hero
    if (
      !allied(m, s, rival.id) &&
      p.outAt === null &&
      rival.hp > 0 &&
      rival.invulnerable <= m.tick &&
      (global || district(rival.pos, m.players.length) === zone)
    )
      targets.push(rival)
  }
  if (m.boss && (global || zone === -1) && (m.boss.hp > 0 || m.boss.hit === m.tick)) targets.push(m.boss)
  return targets
}
export function damage(m: Match, f: Fighter, amount: number, attacker: Side | null, byHero = false) {
  applyDamage(m, f, amount, attacker, byHero)?.()
}

// Basic attacks share a combat step. Awarding healing or level HP immediately
// would let the first hero in the array survive an otherwise lethal exchange.
function applyDamage(
  m: Match,
  f: Fighter,
  amount: number,
  attacker: Side | null,
  byHero: boolean,
): (() => void) | undefined {
  if (amount <= 0 || ('breed' in f && f.invulnerable > m.tick)) return
  // All hits in a lethal volley count toward Bonifacy, including overkill.
  if (f.hp <= 0 && (!('damage' in f) || m.boss !== f || f.hit !== m.tick)) return
  if ('breed' in f) {
    const absorbed = Math.min(f.shield, amount)
    amount = resource(amount - absorbed)
    f.shield = resource(f.shield - absorbed)
    if (amount <= 0) return
    if (byHero && f.intent.type === 'prank' && f.focus > 0) cancel(f)
  }
  if (attacker !== null && 'damage' in f) {
    f.damage[attacker] += amount
    f.lastHit[attacker] = m.tick
    f.target = attacker
  }
  f.hit = m.tick
  f.hp = Math.max(0, resource(f.hp - amount))
  if (f.hp > 0 || 'damage' in f) return
  fx(m, 'flee', f.pos, f.pos, f.id)
  if ('breed' in f) {
    cancel(f)
    f.rest = m.tick + restTime(m.players[f.id])
    f.stun = f.slow = f.ultimate = f.invulnerable = f.shield = 0
  }
  return () => {
    if ('breed' in f) {
      if (attacker !== null) gainXp(m, attacker, B.xp.hero)
    }
    if (byHero && attacker !== null) {
      const h = m.players[attacker].hero
      if (h.breed === 'lab') heal(h, B.heroes.lab.heal)
    }
  }
}
export function regen(m: Match, s: Side) {
  const p = m.players[s],
    h = p.hero
  if (h.hp <= 0) {
    if (h.rest <= m.tick) {
      h.pos = bed(s, m.players.length)
      h.rest = 0
      h.hp = h.maxHp
      h.energy = h.energyMax
      fx(m, 'revive', h.pos, h.pos, s)
    }
    return
  }
  if (h.ultimate <= m.tick) h.shield = 0
  if (h.ultimate > 0 && h.ultimate === m.tick && h.breed === 'chi' && h.attackAt > m.tick) {
    h.attackAt = m.tick + (h.attackAt - m.tick) * B.heroes.chi.rRate
  }
  const home = dist(h.pos, bed(s, m.players.length)) <= B.combat.bedRange + 1e-8
  const regen = (B.combat.regen + (has(p, 'fit') ? B.perks.fit : 0)) * (home ? B.combat.bedRegen : 1)
  h.energy = Math.min(h.energyMax, resource(h.energy + regen / HZ))
  h.bladder = Math.min(
    h.bladderMax,
    resource(h.bladder + (B.mark.regen * (m.park?.kind === 'rain' ? B.events.rainFactor : 1)) / HZ),
  )
  if (home) heal(h, (h.maxHp * B.combat.bedHeal) / HZ)
  // Healing covers the elapsed interval ending at this tick, including the last one.
  if (h.ultimate > 0 && h.ultimate >= m.tick && h.breed === 'lab') heal(h, B.heroes.lab.rHeal / HZ)
}
export function basicAttacks(m: Match) {
  // Select before resolving either hit. Both heroes may land a last bite.
  const hits: { s: Side; target: Fighter; value: number }[] = []
  for (const s of active(m)) {
    const p = m.players[s],
      h = p.hero
    if (unavailable(h, m.tick) || h.attackAt > m.tick) continue
    // Walking past another dog never starts a fight. One explicit tap gives one
    // bite. Bonifacy is the sole sustained PvE target.
    const intent = h.intent
    if (intent.type !== 'attack') continue
    const target = enemies(m, s).find(
      (t) => t.id === intent.target && dist(h.pos, t.pos) <= attackRange(p) + 1e-8,
    )
    if (!target) continue
    h.attacked = m.tick
    h.attackAt =
      m.tick +
      ticks(B.combat.delay / (h.breed === 'chi' && h.ultimate > m.tick ? B.heroes.chi.rRate : 1))
    h.facing = Math.atan2(target.pos.x - h.pos.x, target.pos.y - h.pos.y)
    hits.push({ s, target, value: basicAttack(m, s, target) })
    if ('breed' in target) cancel(h)
  }
  const rewards: (() => void)[] = []
  for (const hit of hits) {
    fx(m, 'bite', m.players[hit.s].hero.pos, hit.target.pos, hit.s, hit.value)
    const reward = applyDamage(m, hit.target, hit.value, hit.s, true)
    if (reward) rewards.push(reward)
  }
  for (const reward of rewards) reward()
}
