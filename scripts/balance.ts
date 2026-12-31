import assert from 'node:assert/strict'
import {
  BREEDS,
  RECRUITS,
  SIDES,
  SKILLS,
  type Breed,
  type Match,
  type Recruit,
  type Side,
} from '@friendly/protocol'
import { B, HZ, at, command, createMatch, dist, step, ticks } from '@friendly/sim'

const seedCount = Number(process.argv.slice(2).find((arg) => !arg.startsWith('-')) ?? 30)
const json = process.argv.includes('--json')
const firstSeed = Number(process.argv.find((arg) => arg.startsWith('--from='))?.split('=')[1] ?? 1)
assert(
  Number.isSafeInteger(firstSeed) && firstSeed > 0 && firstSeed + seedCount <= 2 ** 32,
  'Nieprawidłowy zakres ziaren.',
)
assert(Number.isSafeInteger(seedCount) && seedCount > 0, 'Podaj dodatnią liczbę ziaren.')
const median = (series: number[]) => {
  const sorted = [...series].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return Math.round((sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) * 500) / 1000
}
const duration = (t: number) => Math.round((t / HZ) * 1000) / 1000

// Each seed runs twice with the same offers and event deck. Both breed AND
// selected trait travel with the player when they switch seats.
function duel(seed: number, flip: boolean) {
  const m = createMatch(seed)
  for (const s of SIDES) {
    const offset = flip ? 1 - s : s
    const breed = BREEDS[(seed - 1 + offset) % BREEDS.length]
    assert.equal(command(m, s, { type: 'ready', breed, trait: m.traits[offset] }), null)
    m.players[s].bot = true
  }
  return m
}
function observe(m: Match) {
  const births = new Map<number, number>()
  const sent = Object.fromEntries(RECRUITS.map((k) => [k, 0])) as Record<Recruit, number>
  const casts = { q: 0, w: 0, r: 0 }
  const marks = m.players.map(() => 0)
  const previous = m.players.map((p) => ({ ...p.hero.readyAt }))
  const still = m.players.map((p) => ({ pos: p.hero.pos, tick: ticks(B.open) }))
  let longestRun = 0,
    stationary = 0,
    drySpell = 0,
    lastRaid = ticks(B.open)
  let priorRaids = 0
  const capped: (number | null)[] = [null, null]
  for (let frame = 0; !m.result && frame <= ticks(B.limit + B.countdown); frame++) {
    step(m)
    if (m.tick < ticks(B.open)) continue
    for (const event of m.effects)
      if (event.tick === m.tick && event.kind === 'mark' && event.side !== null) marks[event.side]++
    for (const d of m.dogs) {
      if (!births.has(d.id)) {
        births.set(d.id, m.tick)
        if (!d.neutral) sent[d.kind]++
      }
      longestRun = Math.max(longestRun, m.tick - births.get(d.id)!)
    }
    for (const s of SIDES) {
      const p = m.players[s]
      if (p.income >= B.economy.cap && capped[s] === null) capped[s] = m.tick
      for (const key of SKILLS) {
        if (previous[s][key] !== p.hero.readyAt[key]) {
          if (p.hero.readyAt[key] > m.tick) casts[key]++
          previous[s][key] = p.hero.readyAt[key]
        }
      }
      if (p.hero.hp <= 0 || dist(still[s].pos, p.hero.pos) > 0.2) {
        still[s] = { pos: p.hero.pos, tick: m.tick }
      }
      stationary = Math.max(stationary, m.tick - still[s].tick)
    }
    const raids = m.players[0].raids + m.players[1].raids
    if (priorRaids !== raids) {
      lastRaid = m.tick
      priorRaids = raids
    }
    drySpell = Math.max(drySpell, m.tick - lastRaid)
  }
  assert(m.result, 'Mecz się nie zakończył')
  assert(m.tick <= ticks(B.limit), 'Przekroczono limit czasu')
  const winner = m.result.winner
  return {
    seed: m.seed,
    seconds: duration(m.tick),
    overtime: m.tick >= ticks(B.extra),
    reason: m.result.reason,
    winner,
    breed: winner === null ? null : m.players[winner].hero.breed,
    players: m.players.map((p, s) => ({
      breed: p.hero.breed,
      trait: p.hero.trait,
      patience: p.patience,
      level: p.level,
      raids: p.raids,
      marks: marks[s],
      earned: p.earned,
      maxIncomeAt: capped[s] === null ? null : duration(capped[s]!),
      towers: m.towers.filter((t) => t.side === s).length,
      upgraded: m.towers.filter((t) => t.side === s && t.up).length,
    })),
    sent,
    casts,
    longestRun: duration(longestRun),
    stationary: duration(stationary),
    drySpell: duration(drySpell),
  }
}
type Game = ReturnType<typeof observe>
function breedReport(games: Game[], breed: Breed) {
  const played = games.filter((g) => g.players.some((p) => p.breed === breed))
  const wins = played.filter((g) => g.breed === breed).length
  const draws = played.filter((g) => g.winner === null).length
  return { played: played.length, wins, losses: played.length - wins - draws, draws }
}
function report(games: Game[]) {
  const lengths = games.map((g) => g.seconds)
  const players = games.flatMap((g) => g.players)
  const capped = players.flatMap((p) => (p.maxIncomeAt === null ? [] : [p.maxIncomeAt]))
  const sum = (f: (g: Game) => number) => games.reduce((acc, g) => acc + f(g), 0)
  const maximum = (f: (g: Game) => number) => Math.max(...games.map(f))
  const wins = (s: Side | null) => games.filter((g) => g.winner === s).length
  return {
    config: B.version,
    seeds: seedCount,
    firstSeed,
    games: games.length,
    medianSeconds: median(lengths),
    minSeconds: Math.min(...lengths),
    maxSeconds: Math.max(...lengths),
    draws: wins(null),
    overtime: games.filter((g) => g.overtime).length,
    beforeEight: games.filter((g) => g.seconds < 480).length,
    timeLimit: games.filter((g) => g.reason === 'time').length,
    winsBySeat: SIDES.map(wins),
    reversedSameWinner: games.filter(
      (g, i) => i % 2 === 0 && g.breed !== null && g.breed === games[i + 1].breed,
    ).length,
    breeds: Object.fromEntries(BREEDS.map((b) => [b, breedReport(games, b)])),
    maxDogSeconds: maximum((g) => g.longestRun),
    gamesWithoutRaids: games.filter((g) => g.players.every((p) => !p.raids)).length,
    maxStationarySeconds: maximum((g) => g.stationary),
    maxSecondsWithoutPlayerRaid: maximum((g) => g.drySpell),
    sent: Object.fromEntries(RECRUITS.map((k) => [k, sum((g) => g.sent[k])])),
    skills: Object.fromEntries(SKILLS.map((k) => [k, sum((g) => g.casts[k])])),
    medians: {
      level: median(players.map((p) => p.level)),
      marks: median(players.map((p) => p.marks)),
      raids: median(players.map((p) => p.raids)),
      towers: median(players.map((p) => p.towers)),
      maxIncomeAt: capped.length ? median(capped) : null,
    },
  }
}
// In separate stress trials replace one bot by a deliberately one-sided policy.
// Both players use the same breed and trait, and only valid commands are issued.
const probes = ['idle', 'puppies', 'fortress'] as const
function probe(policy: (typeof probes)[number], seed: number, side: Side) {
  const m = createMatch(seed)
  for (const s of SIDES) {
    assert.equal(
      command(m, s, { type: 'ready', breed: BREEDS[(seed - 1) % BREEDS.length], trait: m.traits[0] }),
      null,
    )
    m.players[s].bot = s !== side
  }
  const layout = [
    ['water', 1, 9],
    ['water', -1, 10],
    ['granny', 1, 11],
    ['cat', -1, 8],
    ['water', 1, 10],
  ] as const
  for (let frame = 0; !m.result && frame <= ticks(B.limit + B.countdown); frame++) {
    step(m)
    if (m.tick < 0 || m.result || m.tick % ticks(B.bot.each) || policy === 'idle') continue
    const p = m.players[side]
    if (p.choices.length) command(m, side, { type: 'perk', perk: p.choices[0] })
    if (policy === 'puppies') {
      if (m.tick >= ticks(B.open) && p.coins >= B.recruits.puppy.cost)
        command(m, side, { type: 'send', kind: 'puppy' })
    } else {
      const towers = m.towers.filter((t) => t.side === side)
      const next = layout[towers.length]
      if (next) {
        const [kind, x, y] = next
        command(m, side, { type: 'build', kind, at: at(side, x, y) })
      } else {
        const basic = towers.find((t) => !t.up)
        if (basic) command(m, side, { type: 'upgrade', id: basic.id })
      }
    }
  }
  assert(m.result)
  return {
    win: m.result.winner === side,
    draw: m.result.winner === null,
    seconds: duration(m.tick),
    timeLimit: m.result.reason === 'time',
  }
}
function investigate() {
  const trials = Math.min(seedCount, 6)
  return Object.fromEntries(
    probes.map((policy) => {
      const results = Array.from({ length: trials }, (_, i) =>
        SIDES.map((side) => probe(policy, firstSeed + i, side)),
      ).flat()
      return [
        policy,
        {
          games: results.length,
          policyWins: results.filter((g) => g.win).length,
          draws: results.filter((g) => g.draw).length,
          timeLimit: results.filter((g) => g.timeLimit).length,
          medianSeconds: median(results.map((g) => g.seconds)),
        },
      ]
    }),
  )
}
const games: Game[] = []
for (let seed = firstSeed; seed < firstSeed + seedCount; seed++) {
  for (const flip of [false, true]) games.push(observe(duel(seed, flip)))
}
const summary = {
  ...report(games),
  probes: process.argv.includes('--probes') ? investigate() : undefined,
}
console.log(JSON.stringify(json ? { summary, games } : summary, null, 2))
