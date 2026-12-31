import assert from 'node:assert/strict'
import { BREEDS, PRANKS, type Breed, type Command, type Match } from '@friendly/protocol'
import {
  B,
  HZ,
  advance,
  allied,
  lineupName,
  command,
  createMatch,
  dist,
  hasTerritory,
  lampFor,
  newHero,
  mayVisit,
  step,
  ticks,
} from '@friendly/sim'

import { objective, selectedRival } from '../apps/web/src/actions'

const seedCount = Number(process.argv.slice(2).find((arg) => !arg.startsWith('-')) ?? 30)
const firstSeed = Number(process.argv.find((arg) => arg.startsWith('--from='))?.split('=')[1] ?? 1)
if (
  !Number.isSafeInteger(seedCount) ||
  seedCount < 1 ||
  !Number.isSafeInteger(firstSeed) ||
  firstSeed < 0
)
  throw Error('Podaj liczbę ziaren i opcjonalnie --from=N.')
const seeds = Array.from({ length: seedCount }, (_, i) => firstSeed + i)
function game(seed: number, breed: Breed, both = false) {
  const m = createMatch(seed, ['Figa', 'Burek'], [both, true])
  if (both) m.players[0].hero = newHero(0, breed, m.players[0].hero.trait)
  else assert.equal(command(m, 0, { type: 'ready', breed, trait: m.traits[0] }), null)
  advance(m, ticks(B.countdown))
  return m
}

// A novice makes one decision every four seconds, taking no perks, building
// nothing and never biting or defending. There is no teleport or direct damage.
function novice(m: Match, onlyBark: boolean) {
  const [p, rival] = m.players
  const h = p.hero
  if (h.intent.type !== 'idle' || h.hp <= 0 || m.tick % ticks(4)) return
  const play = (cmd: Command) => assert.equal(command(m, 0, cmd), null)
  if (mayVisit(m, 0, 1)) {
    play({ type: 'prank', target: 1, kind: onlyBark ? 'bark' : PRANKS[p.raids % 3] })
  } else if (h.bladder < B.mark.cost) {
    play({ type: 'interact', target: 'fountain' })
  } else if (!hasTerritory(m, 0)) {
    const point = m.places
      .filter((o) => o.kind !== 'lamp')
      .sort((a, b) => dist(h.pos, a.pos) - dist(h.pos, b.pos))[0]
    play({ type: 'interact', target: point.id })
  } else if (rival.guardedUntil <= m.tick) {
    play({ type: 'interact', target: lampFor(m, 1).id })
  }
}
function sample(seed: number, breed: Breed, strategy: 'idle' | 'mixed' | 'bark' | 'bot') {
  const m = game(seed, breed, strategy === 'bot')
  const [p, rival] = m.players
  let first = Infinity,
    minBreak = Infinity,
    last = -Infinity,
    hits = 0
  while (!m.result) {
    if (strategy === 'mixed' || strategy === 'bark') novice(m, strategy === 'bark')
    step(m)
    if (p.hero.hit === m.tick) hits++
    if (rival.lastRaid === m.tick) {
      first = Math.min(first, m.tick)
      minBreak = Math.min(minBreak, m.tick - last)
      last = m.tick
    }
    assert.ok(m.tick <= ticks(B.limit))
  }
  if (strategy === 'idle') {
    assert.equal(hits, 0)
    assert.ok(first >= ticks(B.bot.firstVisit))
    assert.ok(minBreak >= ticks(B.bot.break))
  }
  return {
    seed,
    breed,
    seconds: m.tick / HZ,
    winner: m.result.winner,
    patience: p.patience,
    raids: p.raids,
    hits,
    first: first / HZ,
    break: minBreak / HZ,
  }
}
type Result = ReturnType<typeof sample>
function stats(a: number[]) {
  const values = a.filter(Number.isFinite).sort((a, b) => a - b)
  return values.length
    ? { min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) }
    : null
}
function report(all: Result[]) {
  const wins = all.filter((r) => r.winner === 0)
  const draws = all.filter((r) => r.winner === null)
  return {
    matches: all.length,
    wins: wins.length,
    draws: draws.length,
    losses: all.length - wins.length - draws.length,
    byBreed: Object.fromEntries(BREEDS.map((b) => [b, wins.filter((r) => r.breed === b).length])),
    seconds: stats(all.map((r) => r.seconds)),
    firstVisitSeconds: stats(all.map((r) => r.first)),
    visitGapSeconds: stats(all.map((r) => r.break)),
    hpHits: stats(all.map((r) => r.hits)),
    patience: stats(all.map((r) => r.patience)),
    pranks: stats(all.map((r) => r.raids)),
  }
}
function batch(strategy: Parameters<typeof sample>[2]) {
  return report(seeds.flatMap((seed) => BREEDS.map((breed) => sample(seed, breed, strategy))))
}
const probes = process.argv.includes('--probes')
  ? [3, 5, 7, 10].map((n) => {
      const rounds = seeds.map((seed) => {
        const m = createMatch(
          seed,
          Array.from({ length: n }, (_, i) => 'Pies ' + i),
          Array(n).fill(true),
        )
        advance(m, ticks(B.countdown + B.limit))
        assert.ok(m.result)
        return {
          duration: m.tick / HZ,
          raids: m.players.reduce((sum, p) => sum + p.raids, 0),
          draw: m.result.winner === null,
        }
      })
      return {
        n,
        matches: rounds.length,
        seconds: stats(rounds.map((r) => r.duration)),
        raids: stats(rounds.map((r) => r.raids)),
        draws: rounds.filter((r) => r.draw).length,
      }
    })
  : undefined
// Use the very same suggested action as the large yellow pad. The player
// decides only once every four seconds, without skills, perks or buildings.
function party(seed: number, size: number, slots: number, idle: boolean) {
  const m = createMatch(seed, ['Figa'], [], 1, 10)
  const p = m.players[0]
  const play = (cmd: Command) => assert.equal(command(m, 0, cmd), null)
  play({ type: 'format', lineup: { size, slots } })
  play({ type: 'ready', breed: BREEDS[seed % 3], trait: m.traits[0] })
  play({ type: 'start' })
  advance(m, ticks(B.countdown))
  let target = -1,
    first = Infinity,
    last = -Infinity,
    gap = Infinity
  while (!m.result) {
    const h = p.hero
    if (
      !idle &&
      p.outAt === null &&
      h.intent.type === 'idle' &&
      h.hp > 0 &&
      h.stun <= m.tick &&
      m.tick % ticks(4) === 0
    ) {
      const t = selectedRival(m, 0, target)
      const goal = objective({ match: m, side: 0 }, t)
      if (goal.what === 'lamp') target = t
      if (goal.what === 'prank') {
        play({ type: 'prank', target: t, kind: PRANKS[p.raids % 3] })
        target = -1
      } else if (goal.cmd) play(goal.cmd)
    }
    const before = p.patience
    step(m)
    if (p.patience < before) {
      first = Math.min(first, m.tick)
      gap = Math.min(gap, m.tick - last)
      last = m.tick
    }
  }
  assert.ok(first >= ticks(B.bot.firstVisit))
  return {
    seconds: m.tick / HZ,
    win: allied(m, 0, m.result.winner),
    draw: m.result.winner === null,
    pranks: p.raids,
    first: first / HZ,
    gap: gap / HZ,
    exit: (p.outAt ?? m.tick) / HZ,
    help: m.players.filter((d) => d.bot && p.team === d.team).reduce((sum, d) => sum + d.raids, 0),
  }
}
function partyProbes(idle: boolean) {
  return [
    [2, 4],
    [2, 6],
    [3, 6],
    [3, 9],
    [4, 8],
    [5, 10],
    [1, 10],
  ].map(([size, slots]) => {
    const rounds = seeds.map((seed) => party(seed, size, slots, idle))
    return {
      format: lineupName({ size, slots }),
      slots,
      matches: rounds.length,
      wins: rounds.filter((r) => r.win).length,
      draws: rounds.filter((r) => r.draw).length,
      seconds: stats(rounds.map((r) => r.seconds)),
      firstVisitSeconds: stats(rounds.map((r) => r.first)),
      visitGapSeconds: stats(rounds.map((r) => r.gap)),
      personalSeconds: stats(rounds.map((r) => r.exit)),
      pranks: stats(rounds.map((r) => r.pranks)),
      allyPranks: stats(rounds.map((r) => r.help)),
    }
  })
}
function pairedBots() {
  const wins: Record<Breed, number> = { lab: 0, chi: 0, husky: 0 }
  const sides = [0, 0]
  const durations: number[] = []
  let draws = 0,
    extra = 0,
    timeLimit = 0,
    noPrank = 0
  for (const seed of seeds)
    for (const [i, breed] of BREEDS.entries()) {
      // The breed and trait move together. All other inputs, including the
      // weather and random generator state, are identical across the pair.
      for (const mirror of [0, 1]) {
        const m = createMatch(seed, ['A', 'B'], [true, true])
        const pair = [breed, BREEDS[(i + 1) % BREEDS.length]]
        const traits = m.players.map((p) => p.hero.trait)
        for (const side of [0, 1])
          m.players[side].hero = newHero(side, pair[side ^ mirror], traits[side ^ mirror])
        advance(m, ticks(B.countdown + B.limit))
        assert.ok(m.result)
        const winner = m.result.winner
        if (winner === null) draws++
        else {
          wins[m.players[winner].hero.breed]++
          sides[winner]++
        }
        durations.push(m.tick / HZ)
        extra += Number(m.tick >= ticks(B.extra))
        timeLimit += Number(m.result.reason === 'time')
        noPrank += Number(m.players.some((p) => !p.raids))
      }
    }
  return {
    matches: durations.length,
    seconds: stats(durations),
    extra,
    timeLimit,
    wins,
    sides,
    draws,
    noPrank,
  }
}

const results = {
  version: B.version,
  seedCount,
  firstSeed,
  decisionSeconds: 4,
  idle: batch('idle'),
  mixed: batch('mixed'),
  bark: batch('bark'),
  bots: batch('bot'),
  probes,
  pairs: process.argv.includes('--probes') ? pairedBots() : undefined,
  teams: process.argv.includes('--teams')
    ? { active: partyProbes(false), idle: partyProbes(true) }
    : undefined,
}
console.log(JSON.stringify(results, null, process.argv.includes('--json') ? 0 : 2))
