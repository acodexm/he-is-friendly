import {
  PERKS,
  type Defence,
  type Match,
  type Player,
  type Point,
  type Reason,
  type Side,
  type Tower,
  type Perk,
} from '@friendly/protocol'
import { B, ticks } from './config'
import { fx } from './match'
import { shuffled } from './random'
import { checkBuild, replan } from './routes'

export const has = (p: Player, k: Perk) => p.perks.includes(k)
export function earn(p: Player, amount: number) {
  p.coins += amount
  p.earned += amount
}
export function payInfo(m: Match, s: Side) {
  const p = m.players[s]
  const base = B.economy.base + (has(p, 'portion') ? B.perks.portion : 0)
  const territory = { tree: 0, lamp: 0, hydrant: 0, statue: 0 }
  for (const a of m.places) {
    if (a.owner !== s) continue
    territory[a.kind] += B.economy[a.kind]
    if (a.kind === 'tree' && has(p, 'green')) territory.tree += B.perks.green
    if (a.kind === 'hydrant' && has(p, 'plumber')) territory.hydrant += B.perks.plumber
  }
  const bonus = Object.values(territory).reduce((a, b) => a + b, 0)
  return { base, recruits: p.income, territory, bonus, total: base + p.income + bonus }
}
export const nextPayout = (m: Match) =>
  Math.max(ticks(B.open), Math.floor(m.tick / ticks(B.payout)) * ticks(B.payout)) + ticks(B.payout)
export const price = (p: Player, k: Defence) =>
  Math.ceil(B.towers[k].cost * (has(p, 'handy') ? 1 - B.perks.handy : 1))
export const refund = (p: Player, t: Tower) =>
  Math.floor(t.spent * (has(p, 'sale') ? B.perks.sale : B.economy.refund))
export const radius = (p: Player, k: Defence) =>
  B.towers[k].range + (k === 'granny' && has(p, 'slipper') ? B.perks.slipper : 0)
export const interval = (p: Player, k: Defence) =>
  ticks(B.towers[k].interval - (k === 'ball' && has(p, 'freshBall') ? B.perks.freshBall : 0))
export function power(p: Player, t: Tower) {
  const cfg = B.towers[t.kind]
  const base = t.up ? cfg.up : cfg.base
  return base * (t.kind === 'water' && has(p, 'wet') ? 1 + B.perks.wet : 1)
}
export function build(m: Match, s: Side, input: Point, kind: Defence): Reason | null {
  const p = m.players[s]
  const at = checkBuild(m, s, input, kind)
  if (typeof at === 'string') return at
  const cost = price(p, kind)
  if (cost > p.coins) return 'money'
  p.coins -= cost
  m.towers.push({
    id: m.nextId++,
    side: s,
    kind,
    pos: at,
    spent: cost,
    up: false,
    readyAt: 0,
    off: 0,
    uses: kind === 'poop' ? B.towers.poop.base : 1,
  })
  if (kind === 'water') p.sprinklers++
  if (kind !== 'poop') replan(m, s)
  fx(m, 'build', at, at, s)
  return null
}
export function manage(m: Match, s: Side, id: number, upgrade: boolean): Reason | null {
  const t = m.towers.find((t) => t.id === id)
  if (!t || t.side !== s) return 'notYours'
  const p = m.players[s]
  if (upgrade) {
    if (t.up) return 'max'
    const cost = price(p, t.kind)
    if (p.coins < cost) return 'money'
    p.coins -= cost
    t.up = true
    t.spent += cost
    if (t.kind === 'poop') t.uses = B.towers.poop.up
    fx(m, 'build', t.pos, t.pos, s)
  } else {
    p.coins += refund(p, t)
    m.towers.splice(m.towers.indexOf(t), 1)
    if (t.kind !== 'poop') replan(m, s)
  }
  return null
}
function deal(m: Match, p: Player) {
  if (p.pending > 0 && !p.choices.length)
    p.choices = shuffled(
      m,
      PERKS.filter((k) => !has(p, k)),
    ).slice(0, 3)
}
export function gainXp(m: Match, s: Side, value: number) {
  const p = m.players[s]
  if (p.level === B.xp.max) return
  p.xp += value
  while (p.xp >= B.xp.level && p.level < B.xp.max) {
    p.level++
    p.xp -= B.xp.level
    p.hero.maxHp += B.xp.hp
    if (p.hero.hp > 0) p.hero.hp += B.xp.hp
    p.pending++
    fx(m, 'level', p.hero.pos, p.hero.pos, s, p.level)
  }
  if (p.level === B.xp.max) p.xp = 0
  deal(m, p)
}
export function choose(m: Match, s: Side, k: Perk): Reason | null {
  const p = m.players[s],
    h = p.hero
  if (!p.pending || !p.choices.includes(k) || has(p, k)) return 'perk'
  p.perks.push(k)
  p.pending--
  p.choices = []
  if (k === 'tank') {
    h.bladderMax += B.perks.tank
    h.bladder += B.perks.tank
  }
  if (k === 'energy') {
    h.energyMax += B.perks.energy
    h.energy += B.perks.energy
  }
  if (k === 'skin') {
    h.maxHp += B.perks.skin
    if (h.hp > 0) h.hp += B.perks.skin
  }
  deal(m, p)
  return null
}
export function losePatience(m: Match, s: Side, amount: number) {
  const p = m.players[s]
  p.patience = Math.max(0, p.patience - amount)
  if (!p.biteUsed && has(p, 'lastBite') && p.patience > 0 && p.patience <= B.perks.below) {
    p.biteUsed = true
    p.patience += B.perks.lastBite
    fx(m, 'bonus', p.hero.pos, p.hero.pos, s, B.perks.lastBite)
  }
}
