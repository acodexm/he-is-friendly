import {
  BREEDS,
  EVENTS,
  SIDES,
  TRAITS,
  VERSION,
  type Breed,
  type Hero,
  type Match,
  type Player,
  type Side,
  type Trait,
  type ParkEvent,
  type Outcome,
  type Point,
  type Effect,
} from '@friendly/protocol'
import { B, ticks } from './config'
import { bed, places } from './map'
import { next, shuffled } from './random'

export function newHero(id: Side, breed: Breed, trait: Trait): Hero {
  const hp = Math.round(B.heroes[breed].hp * (trait === 'aggressive' ? 1 - B.traits.hpPenalty : 1))
  return {
    id,
    breed,
    trait,
    pos: bed(id),
    hp,
    maxHp: hp,
    energy: B.start.energy,
    energyMax: B.start.energy,
    bladder: B.start.bladder,
    bladderMax: B.start.bladder,
    intent: { type: 'idle' },
    path: [],
    focus: 0,
    rest: 0,
    attackAt: 0,
    stun: 0,
    slow: 0,
    slowFactor: 0,
    invulnerable: 0,
    ultimate: 0,
    shield: 0,
    readyAt: { q: 0, w: 0, r: 0 },
    hit: -100,
    attacked: -100,
    facing: id === 0 ? Math.PI : 0,
  }
}
function newPlayer(s: Side, name: string, bot: boolean, trait: Trait, breed: Breed): Player {
  return {
    name,
    bot,
    ready: bot,
    seq: 0,
    rematch: false,
    hero: newHero(s, breed, trait),
    patience: B.start.patience,
    coins: B.start.coins,
    earned: 0,
    income: 0,
    raids: 0,
    level: 1,
    xp: 0,
    perks: [],
    choices: [],
    pending: 0,
    biteUsed: false,
    catUntil: 0,
    catAt: 0,
    marks: 0,
    puppies: 0,
    sprinklers: 0,
  }
}
export function createMatch(
  seed: number,
  names: [string, string] = ['Azor', 'Burek'],
  bots: [boolean, boolean] = [false, false],
  round = 1,
): Match {
  const rng = { random: seed >>> 0 }
  const traits = shuffled(rng, TRAITS).slice(0, 3)
  const player = (s: Side) =>
    newPlayer(
      s,
      names[s],
      bots[s],
      bots[s] ? shuffled(rng, traits)[0] : traits[0],
      bots[s] ? shuffled(rng, BREEDS)[0] : 'lab',
    )
  const players: [Player, Player] = [player(0), player(1)]
  const events: ParkEvent[] = []
  while (events.length * B.events.each + B.events.each < B.extra) {
    const cycle = shuffled(rng, EVENTS)
    if (cycle[0] === events.at(-1)) cycle.push(cycle.shift()!)
    events.push(...cycle)
  }
  return {
    v: VERSION,
    seed: seed >>> 0,
    random: rng.random,
    round,
    tick: -ticks(B.countdown),
    phase: bots.every(Boolean) ? 'countdown' : 'select',
    players,
    traits,
    places: places(),
    dogs: [],
    towers: [],
    effects: [],
    nextId: 10,
    nextEffect: 1,
    events,
    park: null,
    boss: null,
    result: null,
  }
}
export function rematch(m: Match) {
  const seed = (Math.floor(next(m) * 4294967296) || 1) >>> 0
  const [a, b] = m.players
  const nextGame = createMatch(
    seed === m.seed ? (seed + 1) >>> 0 : seed,
    [a.name, b.name],
    [a.bot, b.bot],
    m.round + 1,
  )
  Object.assign(m, nextGame)
}
export function finish(m: Match, reason: Outcome['reason'], winner?: Side) {
  if (m.result) return
  const diff = m.players[0].patience - m.players[1].patience
  m.result = { reason, winner: winner ?? (diff > 0 ? 0 : diff < 0 ? 1 : null) }
  m.phase = 'result'
  for (const s of SIDES) m.players[s].rematch = m.players[s].bot
}
export function fx(
  m: Match,
  kind: Effect['kind'],
  from: Point,
  to: Point = from,
  side: Side | null = null,
  value = 0,
) {
  m.effects.push({
    id: m.nextEffect++,
    kind,
    from: { ...from },
    to: { ...to },
    tick: m.tick,
    side,
    value,
  })
}
