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
import { botLineup, roomLimit, seatHuman, survivingTeams, teamScore } from './teams'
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
    dropAt: 0,
    immune: 0,
    facing: 0.39 + angle(id, n),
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
    team: s,
    ready: bot,
    seq: 0,
    rematch: false,
    hero: newHero(s, breed, trait, n),
    left: false,
    outAt: null,
    patience: B.start.patience,
    coins: B.start.coins,
    earned: 0,
    guardedUntil: 0,
    lastRaid: -ticks(B.limit),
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
    lineup: { slots: 0, size: 1 },
    host: 0,
    players,
    traits,
    places: places(names.length),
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
export function launch(m: Match) {
  const dogs = botLineup(m)
  if (dogs.length) {
    for (const { name, team } of dogs) {
      const dog = newPlayer(
        m.players.length,
        name,
        true,
        shuffled(m, m.traits)[0],
        shuffled(m, BREEDS)[0],
        m.lineup.slots,
      )
      dog.team = team
      m.players.push(dog)
    }
    resizeLobby(m)
  }
  m.phase = 'countdown'
}
export function rematch(m: Match) {
  const seed = (Math.floor(next(m) * 4294967296) || 1) >>> 0
  const staying = m.players.filter((p) => !p.left && (!m.lineup.slots || !p.bot))
  const nextGame = createMatch(
    seed === m.seed ? (seed + 1) >>> 0 : seed,
    staying.map((p) => p.name),
    staying.map((p) => p.bot),
    m.round + 1,
    m.capacity,
  )
  nextGame.lineup = { ...m.lineup }
  if (m.lineup.size > 1)
    nextGame.players.forEach((p, i) => {
      p.team = staying[i].team
    })
  Object.assign(m, nextGame)
}
export function finish(m: Match, reason: Outcome['reason'], winner?: Side) {
  if (m.result) return
  const left = active(m)
  // A single representative identifies the winning team on the wire. Even a
  // player whose walk ended early shares the team's victory.
  const teamLeads = left.filter(
    (s, i) => left.findIndex((t) => m.players[t].team === m.players[s].team) === i,
  )
  const score = (s: Side) => teamScore(m, m.players[s].team)
  const best = Math.max(...teamLeads.map(score))
  const leaders = teamLeads.filter((s) => score(s) === best)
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
  for (const [s, p] of m.players.entries()) {
    if (m.lineup.size === 1) p.team = s
    p.hero = newHero(s, p.hero.breed, p.hero.trait, m.players.length)
  }
}
export function admit(m: Match, name: string) {
  if (m.phase !== 'select' || m.players.length >= roomLimit(m)) return false
  seatHuman(m, newPlayer(m.players.length, name, false, m.traits[0], 'lab', m.players.length + 1))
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
  m.towers = m.towers.filter((t) => t.side !== s)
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
  if (survivingTeams(m) <= 1) finish(m, 'forfeit')
}
