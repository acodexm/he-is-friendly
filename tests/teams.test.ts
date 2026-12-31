import test from 'node:test'
import assert from 'node:assert/strict'
import { frameSchema, matchSchema, packetSchema, VERSION, type Match } from '@friendly/protocol'
import {
  B,
  advance,
  admit,
  allied,
  at,
  bed,
  botLineup,
  command,
  createMatch,
  eliminate,
  finish,
  hasTerritory,
  lampFor,
  mayVisit,
  opponents,
  pos,
  roomLimit,
  step,
  teamScore,
  ticks,
  withdraw,
} from '@friendly/sim'
import { complete, play } from './fixtures/match'

const lobby = (n = 1, capacity = 10) =>
  createMatch(
    1337,
    Array.from({ length: n }, (_, i) => 'Gracz ' + (i + 1)),
    [],
    1,
    capacity,
  )
function start(m: Match, size: number, slots: number) {
  play(m, 0, { type: 'format', lineup: { size, slots } })
  for (const p of m.players) play(m, p.hero.id, { type: 'ready', breed: 'chi', trait: m.traits[0] })
  play(m, 0, { type: 'start' })
  advance(m, ticks(B.countdown))
  return m
}

test('Każdy na każdego z 1–9 botami, bez ukrytych miejsc i bez rezerwowania botom fotela gospodarza', () => {
  for (let n = 2; n <= 10; n++) {
    const m = start(lobby(), 1, n)
    assert.equal(m.players.length, n)
    assert.equal(m.players.filter((p) => p.bot).length, n - 1)
    assert.equal(opponents(m, 0).length, n - 1)
    assert.equal(m.players[m.host].bot, false)
    assert.deepEqual(
      m.players.map((p) => p.hero.pos),
      m.players.map((_, i) => bed(i, n)),
    )
    assert.equal(command(m, 0, { type: 'format', lineup: { size: 2, slots: 4 } }), 'phase')
    matchSchema.parse(m)
  }
})
test('Kompletne składy dwóch, trzech, czterech i pięciu drużyn. Zapowiedź botów zgadza się z meczem', () => {
  for (const [size, slots] of [
    [2, 4],
    [2, 6],
    [2, 8],
    [2, 10],
    [3, 6],
    [3, 9],
    [4, 8],
    [5, 10],
  ]) {
    const m = lobby()
    play(m, 0, { type: 'format', lineup: { size, slots } })
    const preview = botLineup(m)
    start(m, size, slots)
    assert.equal(m.players.length, slots)
    assert.deepEqual(
      m.players.slice(1).map(({ team, name }) => ({ team, name })),
      preview,
    )
    for (let t = 0; t < slots / size; t++) {
      assert.equal(m.players.filter((p) => p.team === t).length, size)
      assert.equal(teamScore(m, t), size * 100)
    }
    assert.equal(m.players.filter((p) => p.team === 0 && p.bot).length, size - 1)
    assert.equal(opponents(m, 0).length, slots - size)
    assert.ok(opponents(m, 0).every((t) => !allied(m, 0, t)))
    frameSchema.parse({
      v: VERSION,
      side: 0,
      rev: 0,
      match: m,
      connected: m.players.map(() => true),
      departed: m.players.map(() => false),
      saved: null,
      waiting: false,
    })
  }
})
test('Gospodarz wybiera skład. Gracz zmienia swoją stronę, gospodarz może też zamienić ludzi w komplecie', () => {
  const m = lobby(2, 8)
  const format = { type: 'format' as const, lineup: { slots: 4, size: 2 } }
  assert.equal(command(m, 1, format), 'host')
  for (const [slots, size] of [
    [10, 2],
    [4, 4],
    [5, 2],
    [0, 2],
    [7, 3],
  ])
    assert.equal(command(m, 0, { type: 'format', lineup: { slots, size } }), 'format')
  assert.equal(
    packetSchema.safeParse({
      v: VERSION,
      round: 1,
      seq: 1,
      cmd: { type: 'format', lineup: { size: 0, slots: 6 } },
    }).success,
    false,
  )
  play(m, 0, format)
  assert.equal(roomLimit(m), 4)
  assert.equal(command(m, 1, { type: 'team', player: 0, team: 1 }), 'host')
  assert.equal(command(m, 1, { type: 'team', player: 1, team: 2 }), 'format')
  play(m, 1, { type: 'ready', trait: m.traits[0], breed: 'husky' })
  play(m, 1, { type: 'team', player: 1, team: 0 })
  assert.equal(m.players[1].ready, false)
  assert.ok(admit(m, 'C') && admit(m, 'D'))
  assert.equal(admit(m, 'E'), false)
  assert.deepEqual(
    m.players.map((p) => p.team),
    [0, 0, 1, 1],
  )
  assert.equal(command(m, 3, { type: 'team', player: 3, team: 0 }), 'teamFull')
  play(m, 0, { type: 'team', player: 3, team: 0 })
  assert.deepEqual(
    m.players.map((p) => p.team),
    [0, 1, 1, 0],
  )
  assert.equal(command(m, 0, { type: 'format', lineup: { slots: 3, size: 1 } }), 'format')
  withdraw(m, 1)
  assert.ok(admit(m, 'Nowy'))
  assert.deepEqual(
    m.players.map((p) => p.team),
    [0, 1, 0, 1],
  )
  play(m, 0, { type: 'format', lineup: { slots: 0, size: 1 } })
  assert.deepEqual(
    m.players.map((p) => p.team),
    [0, 1, 2, 3],
  )
  assert.equal(roomLimit(m), 8)
})
test('Wspólny teren, bezpieczna furtka sojusznika i osobisty psikus po wejściu przez znak kolegi', () => {
  const m = start(lobby(4), 2, 4)
  assert.equal(command(m, 0, { type: 'prank', kind: 'dig', target: 2 }), 'target')
  assert.equal(command(m, 0, { type: 'interact', target: lampFor(m, 2).id }), 'mine')
  assert.ok(mayVisit(m, 0, 2))
  complete(m, 0, { type: 'move', to: bed(2, 4) })
  assert.deepEqual(m.players[0].hero.pos, bed(2, 4))
  assert.equal(command(m, 0, { type: 'interact', target: lampFor(m, 1).id }), 'territory')
  complete(m, 2, { type: 'interact', target: 0 })
  assert.ok(hasTerritory(m, 0))
  assert.ok(!hasTerritory(m, 3))
  assert.equal(command(m, 0, { type: 'interact', target: 0 }), 'mine')
  complete(m, 2, { type: 'interact', target: lampFor(m, 1).id })
  assert.ok(mayVisit(m, 0, 1))
  assert.ok(!mayVisit(m, 0, 3))
  complete(m, 0, { type: 'prank', kind: 'sausage', target: 1 })
  assert.equal(m.players[1].patience, 90)
  assert.equal(m.players[0].raids, 1)
  assert.equal(m.players[2].raids, 0)
  assert.ok(!mayVisit(m, 0, 1) && !mayVisit(m, 2, 1))
  assert.equal(lampFor(m, 1).owner, 1)
})
test('Sprzymierzeńcy nie blokują wspólnego oznaczania ani nie płacą za nie podwójnie. Mogą odbić cudzą furtkę', () => {
  const m = start(lobby(4), 2, 4)
  for (const s of [0, 2]) {
    m.players[s].hero.pos = { ...m.places[0].pos }
    play(m, s, { type: 'interact', target: 0 })
  }
  advance(m, ticks(2))
  assert.equal(m.players[0].marks + m.players[2].marks, 1)
  assert.equal(m.players[2].hero.bladder, m.players[2].hero.bladderMax)
  const stolen = lampFor(m, 3)
  stolen.owner = 0
  m.players[0].hero.pos = bed(3, 4)
  complete(m, 1, { type: 'interact', target: stolen.id })
  assert.equal(stolen.owner, 3)
  assert.ok(!mayVisit(m, 0, 3))
  assert.ok(mayVisit(m, 1, 3))
  assert.deepEqual(m.players[0].hero.pos, at(3, 0, 6.1, 4))
})
test('Psy tej samej drużyny są bezpieczne od ugryzień, skilli i zraszaczy. Każdy może wdepnąć w kupę', () => {
  const m = start(lobby(4), 2, 4)
  const [a, b, c] = m.players
  a.hero.pos = pos(0, 0)
  c.hero.pos = pos(0.1, 0)
  b.hero.pos = pos(0.2, 0)
  assert.equal(command(m, 0, { type: 'attack', target: 2 }), 'target')
  assert.equal(command(m, 0, { type: 'skill', key: 'q', target: 2 }), 'target')
  play(m, 0, { type: 'skill', key: 'w' })
  assert.equal(c.hero.stun, 0)
  assert.ok(b.hero.stun > 0)
  play(m, 0, { type: 'drop' })
  step(m)
  assert.ok(c.hero.slow > 0)
  const where = at(0, 1.35, 10.43, 4)
  play(m, 0, { type: 'build', kind: 'water', at: where })
  c.hero.pos = at(0, 1.35, 11.23, 4)
  advance(m, ticks(5))
  assert.equal(c.hero.hp, c.hero.maxHp)
  assert.ok(!m.effects.some((f) => f.kind === 'spray'))
  lampFor(m, 0).owner = 1
  b.hero.pos = at(0, 1.35, 11.4, 4)
  step(m)
  assert.ok(b.hero.hp < b.hero.maxHp)
  assert.equal(c.hero.hp, c.hero.maxHp)
})
test('Po odejściu właściciela zespół nadal walczy. Przy limicie czasu liczy się suma, a nie lider', () => {
  const m = start(lobby(4), 2, 4)
  ;[93, 62, 8, 48].forEach((value, i) => (m.players[i].patience = value))
  m.tick = ticks(B.limit) - 1
  step(m)
  assert.equal(m.result?.winner, 1)
  assert.equal(teamScore(m, 1), 110)
  const n = start(lobby(6), 3, 6)
  eliminate(n, 0)
  withdraw(n, 1)
  assert.equal(n.phase, 'game')
  withdraw(n, 3)
  assert.equal(n.phase, 'game')
  withdraw(n, 5)
  assert.equal(n.result?.reason, 'forfeit')
  assert.ok(allied(n, 0, n.result!.winner))
  const tied = start(lobby(6), 2, 6)
  finish(tied, 'time')
  assert.equal(tied.result?.winner, null)
})
test('Bot z drużyny nie wykorzystuje furtki otwartej przez gracza ani nie rusza przeciwko niemu', () => {
  const m = start(lobby(), 3, 9)
  const ours = lampFor(m, 1)
  ours.owner = 0
  ours.takenAt = 0
  advance(m, ticks(11))
  assert.equal(m.players[1].patience, 100)
  assert.equal(ours.owner, 0)
  const shadow = structuredClone(m)
  while (!m.result) {
    step(m)
    for (const p of m.players) {
      const intent = p.hero.intent
      if (intent.type === 'prank') assert.notEqual(p.team, m.players[intent.target].team)
      if (intent.type === 'attack') assert.fail('Bot nie atakuje psa')
    }
  }
  advance(shadow, ticks(B.limit))
  assert.deepEqual(m, shadow)
  assert.ok(m.players.some((p) => p.team === 0 && p.bot && p.raids > 0))
  const shape = m.players.map((p) => p.team)
  play(m, 0, { type: 'rematch' })
  assert.equal(m.phase, 'select')
  assert.equal(m.players.length, 1)
  assert.equal(botLineup(m).length, 8)
  start(m, 3, 9)
  assert.deepEqual(
    m.players.map((p) => p.team),
    shape,
  )
  assert.ok(m.players.every((p) => p.patience === 100 && p.raids === 0))
})
