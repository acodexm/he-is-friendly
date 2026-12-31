import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  B,
  advance,
  command,
  createMatch,
  gate,
  gardenRoute,
  local,
  spawn,
  step,
  submit,
  ticks,
  at,
  dist,
  chair,
  parkRoute,
  damage,
} from '@friendly/sim'
import { matchSchema, VERSION, SIDES, type Match } from '@friendly/protocol'
export function started(seed = 8) {
  const m = createMatch(seed)
  for (const s of SIDES)
    assert.equal(command(m, s, { type: 'ready', breed: 'lab', trait: m.traits[0] }), null)
  return advance(m, ticks(B.countdown))
}
test('Stan początkowy, pełna deterministyczność i lustrzane drogi', () => {
  const replay = () => {
    const m = started(57)
    matchSchema.parse(m)
    assert.equal(m.phase, 'prep')
    for (const s of SIDES) command(m, s, { type: 'build', at: at(s, 0, 9), kind: 'water' })
    assert.deepEqual(
      gardenRoute(m, 0),
      gardenRoute(m, 1)!.map((p) => local(1, p)),
    )
    assert.deepEqual(
      parkRoute(0, gate(1)),
      parkRoute(1, gate(0)).map((p) => local(1, p)),
    )
    advance(m, ticks(31))
    for (const s of SIDES) command(m, s, { type: 'send', kind: 'puppy' })
    advance(m, ticks(B.limit))
    assert.equal(m.phase, 'result')
    assert.equal(m.result!.winner, null)
    return matchSchema.parse(m)
  }
  assert.deepEqual(replay(), replay())
})
test('Dokładna ekonomia z przykładu w specyfikacji i brak podwójnego zakupu', () => {
  const m = started(),
    p = m.players[0]
  assert.equal(command(m, 0, { type: 'build', at: at(0, 1, 10), kind: 'water' }), null)
  assert.equal(p.coins, 120)
  assert.equal(command(m, 0, { type: 'send', kind: 'puppy' }), 'closed')
  advance(m, ticks(30))
  assert.equal(command(m, 0, { type: 'interact', target: 0 }), null)
  advance(m, ticks(1))
  const packet = { v: VERSION, round: 1, seq: 1, cmd: { type: 'send', kind: 'puppy' } }
  assert.equal(submit(m, 0, packet), null)
  assert.equal(p.coins, 100)
  assert.equal(submit(m, 0, packet), 'duplicate')
  advance(m, ticks(9))
  assert.equal(m.tick, ticks(40))
  assert.equal(m.places[0].owner, 0)
  assert.equal(p.coins, 129)
})
test('Przerwane oznaczanie nie kosztuje, uszkodzenie kasuje akcję, odbity hydrant daje dochód tylko rywalowi', () => {
  const m = started()
  advance(m, ticks(30))
  const [a, b] = m.players
  const hydrant = m.places.find((o) => o.kind === 'hydrant')!
  a.hero.pos = { ...hydrant.pos }
  const mark = { type: 'interact', target: hydrant.id } as const
  assert.equal(command(m, 0, mark), null)
  advance(m, 20)
  damage(m, a.hero, 10, 1)
  assert.equal(a.hero.focus, 0)
  assert.equal(a.hero.bladder, 100)
  command(m, 0, mark)
  advance(m, 20)
  command(m, 0, { type: 'move', to: gate(0) })
  assert.equal(a.hero.focus, 0)
  assert.equal(a.hero.bladder, 100)
  command(m, 0, mark)
  advance(m, 40)
  assert.equal(hydrant.owner, 0)
  assert.equal(a.hero.bladder, 75)
  a.hero.pos = gate(0)
  b.hero.pos = { ...hydrant.pos }
  b.hero.bladder = 0
  assert.equal(command(m, 1, mark), 'empty')
  b.hero.bladder = 25
  assert.equal(command(m, 1, mark), null)
  advance(m, 120)
  assert.equal(hydrant.owner, 1)
  assert.equal(a.coins, 225)
  assert.equal(b.coins, 230)
})
test('Odrzucenie budowy zachowuje saldo, a zmiana trasy nie więzi rekruta', () => {
  const m = started()
  const p = m.players[0]
  const build = (x: number, y: number) => command(m, 0, { type: 'build', kind: 'water', at: { x, y } })
  p.coins = 1000
  const d = spawn(m, 0, 'bulldog')
  assert.equal(build(0, 8), 'blocked')
  assert.equal(build(1, 8), null)
  assert.equal(build(1, 8), 'occupied')
  assert.equal(p.coins, 920)
  d.pos = { x: -1, y: 8 }
  assert.equal(build(-1, 8), 'dog')
  assert.equal(build(-1, 9), null)
  assert.equal(build(0, 8), 'blocked')
  assert.equal(build(0, 10), null)
  const path = gardenRoute(m, 0, d.pos)!
  assert.ok(path.length > 0 && dist(path.at(-1)!, chair(0)) === 0)
  advance(m, ticks(50))
  assert.ok(!m.dogs.includes(d))
})
test('Nie można odciąć bocznej kieszeni, nawet gdy droga od bramy nadal istnieje', () => {
  const m = started()
  const d = spawn(m, 0, 'puppy')
  d.pos = { x: -1, y: 8 }
  assert.equal(command(m, 0, { type: 'build', kind: 'water', at: { x: -1, y: 9 } }), null)
  // Move the dog one row further in, then close the sides of that pocket.
  d.pos = { x: -1, y: 10 }
  m.players[0].coins = 1000
  assert.equal(command(m, 0, { type: 'build', kind: 'water', at: { x: -1, y: 11 } }), null)
  assert.ok(gardenRoute(m, 0, gate(0), { x: 0, y: 10 }))
  assert.equal(command(m, 0, { type: 'build', kind: 'water', at: { x: 0, y: 10 } }), 'trapped')
  assert.equal(m.players[0].coins, 920)
})
test('Bot rozgrywa cały mecz. Obie strony zaczynają rewanż z czystym stanem.', () => {
  const m: Match = createMatch(41, ['Reks', 'Bot'], [false, true])
  const ready = { type: 'ready', breed: 'lab', trait: m.traits[0] } as const
  assert.equal(command(m, 0, ready), null)
  for (let i = 0; i < ticks(724) && !m.result; i++) step(m)
  assert.equal(m.result?.winner, 1)
  assert.ok(m.players[1].raids > 0)
  const oldSeed = m.seed
  assert.equal(command(m, 0, { type: 'rematch' }), null)
  assert.notEqual(m.seed, oldSeed)
  assert.deepEqual(m, createMatch(m.seed, ['Reks', 'Bot'], [false, true], 2))
})
