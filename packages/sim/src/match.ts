import {
  BREEDS,
  EVENTS,
  MAX_PLAYERS,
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
import { angle, bed, places, active } from './map'
import { next, shuffled } from './random'

export function newHero(id: Side, breed: Breed, trait: Trait, n = 2): Hero {
  const hp = Math.round(B.heroes[breed].hp * (trait === 'aggressive' ? 1 - B.traits.hpPenalty : 1))
  return {
    id,
    breed,
    trait,
    pos: bed(id, n),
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
    facing: Math.PI + angle(id, n),
  }
}
export function newPlayer(
  s: Side,
  name: string,
  bot: boolean,
  trait: Trait,
  breed: Breed,
  n: number,
): Player {
  return {
    name,
    bot,
    ready: bot,
    seq: 0,
    rematch: false,
    hero: newHero(s, breed, trait, n),
    left: false,
    outAt: null,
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
  names: string[] = ['Azor', 'Burek'],
  bots: boolean[] = [],
  round = 1,
  capacity = Math.max(2, names.length),
): Match {
  if (names.length < 1 || names.length > capacity || capacity > MAX_PLAYERS || capacity < 2)
    throw new RangeError('Liczba graczy poza zakresem')
  const rng = { random: seed >>> 0 }
  const traits = shuffled(rng, TRAITS).slice(0, 3)
  const player = (s: Side) =>
    newPlayer(
      s,
      names[s],
      !!bots[s],
      bots[s] ? shuffled(rng, traits)[0] : traits[0],
      bots[s] ? shuffled(rng, BREEDS)[0] : 'lab',
      names.length,
    )
  const players = names.map((_, s) => player(s))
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
    phase: players.length >= 2 && players.every((p) => p.bot) ? 'countdown' : 'select',
    capacity,
    host: 0,
    players,
    traits,
    places: places(names.length),
    dogs: [],
    towers: [],
    effects: [],
    nextId: MAX_PLAYERS + 1,
    nextEffect: 1,
    events,
    park: null,
    boss: null,
    result: null,
  }
}
export function rematch(m: Match) {
  const seed = (Math.floor(next(m) * 4294967296) || 1) >>> 0
  const staying = m.players.filter((p) => !p.left)
  const nextGame = createMatch(
    seed === m.seed ? (seed + 1) >>> 0 : seed,
    staying.map((p) => p.name),
    staying.map((p) => p.bot),
    m.round + 1,
    m.capacity,
  )
  Object.assign(m, nextGame)
}
export function finish(m: Match, reason: Outcome['reason'], winner?: Side) {
  if (m.result) return
  const left = active(m)
  const best = Math.max(...left.map((s) => m.players[s].patience))
  const leaders = left.filter((s) => m.players[s].patience === best)
  m.result = { reason, winner: winner ?? (leaders.length === 1 ? leaders[0] : null) }
  m.phase = 'result'
  for (const p of m.players) p.rematch = p.bot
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

export function resizeLobby(m: Match) {
  if (m.phase !== 'select') return
  m.places = places(m.players.length)
  for (const [s, p] of m.players.entries())
    p.hero = newHero(s, p.hero.breed, p.hero.trait, m.players.length)
}
export function admit(m: Match, name: string) {
  if (m.phase !== 'select' || m.players.length >= m.capacity) return false
  m.players.push(newPlayer(m.players.length, name, false, m.traits[0], 'lab', m.players.length + 1))
  resizeLobby(m)
  return true
}
export function eliminate(m: Match, s: Side) {
  const p = m.players[s]
  if (p.outAt !== null) return
  p.outAt = m.tick
  p.hero.intent = { type: 'idle' }
  p.hero.focus = 0
  p.hero.path = []
  m.dogs = m.dogs.filter((d) => d.defender !== s && d.sender !== s)
  for (const place of m.places) if (place.owner === s) place.owner = null
}
export function withdraw(m: Match, s: Side) {
  if (m.phase === 'select') {
    m.players.splice(s, 1)
    resizeLobby(m)
    return
  }
  const p = m.players[s]
  p.left = true
  if (m.phase === 'result') {
    const staying = m.players.filter((p) => !p.left)
    if (staying.length > 1 && staying.every((p) => p.rematch)) rematch(m)
    return
  }
  eliminate(m, s)
  if (active(m).length <= 1) finish(m, 'forfeit')
}
