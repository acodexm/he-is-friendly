import { test } from 'node:test'
import assert from 'node:assert/strict'
import { B, advance, command, createMatch, gate, lampFor, step, ticks } from '@friendly/sim'
import { BREEDS, matchSchema, type Breed } from '@friendly/protocol'
import { complete, play } from './fixtures/match'
function solo(seed = 41, breed: Breed = 'lab') {
  const m = createMatch(seed, ['Reks', 'Bot'], [false, true])
  play(m, 0, { type: 'ready', breed, trait: m.traits[0] })
  return advance(m, ticks(B.countdown))
}
test('Pierwsze 75 sekund bez wizyt w ogrodzie. Stojący obok pies nie jest atakowany przez bota', () => {
  for (const seed of [7, 41, 95, 170]) {
    const m = solo(seed),
      [player, bot] = m.players
    player.hero.pos = gate(0)
    advance(m, ticks(B.bot.firstVisit) - 1)
    assert.equal(player.patience, 100)
    assert.equal(lampFor(m, 0).owner, 0)
    assert.ok(bot.marks >= 1)
    const visits: number[] = []
    while (!m.result) {
      step(m)
      assert.equal(player.hero.hp, player.hero.maxHp)
      assert.notEqual(bot.hero.intent.type, 'attack')
      if (bot.raids > visits.length) visits.push(m.tick)
    }
    assert.ok(visits[0] >= ticks(B.bot.firstVisit))
    assert.ok(visits.length >= 7)
    for (let i = 1; i < visits.length; i++) assert.ok(visits[i] - visits[i - 1] >= ticks(B.bot.break))
    assert.equal(m.result.winner, 1)
    assert.ok(m.tick >= ticks(450))
    assert.ok(m.towers.length <= 1)
    matchSchema.parse(m)
  }
})

test('Gracz ma czas na wybór psikusa po otwarciu furtki, bot ustępuje przy jednoczesnym znakowaniu', () => {
  const m = solo(12)
  complete(m, 0, { type: 'interact', target: 0 })
  const lamp = lampFor(m, 1)
  complete(m, 0, { type: 'interact', target: lamp.id })
  assert.equal(lamp.owner, 0)
  advance(m, ticks(12))
  assert.equal(lamp.owner, 0)
  const [a, b] = m.players
  const poi = m.places.find((p) => p.owner === null)!
  for (const p of [a, b]) {
    p.hero.pos = { ...poi.pos }
    play(m, p.hero.id, { type: 'interact', target: poi.id })
  }
  advance(m, ticks(3))
  assert.equal(poi.owner, 0)
})

test('Każda rasa wygrywa bez walki i obrony, używając znakowania, picia i osobistych psikusów', () => {
  for (const breed of BREEDS) {
    const m = solo(184, breed),
      [a, b] = m.players
    const lamp = lampFor(m, 1)
    while (!m.result && m.tick < ticks(450)) {
      if (a.hero.bladder < 50) complete(m, 0, { type: 'interact', target: 'fountain' })
      const point = m.places.find((o) => o.kind !== 'lamp' && o.owner === 0)
      if (!point) {
        const free = m.places.find((o) => o.kind !== 'lamp' && o.owner === null) ?? m.places[0]
        complete(m, 0, { type: 'interact', target: free.id })
      } else if (b.guardedUntil > m.tick) advance(m, ticks(5))
      else if (lamp.owner !== 0) complete(m, 0, { type: 'interact', target: lamp.id })
      else complete(m, 0, { type: 'prank', target: 1, kind: 'bark' })
    }
    assert.equal(m.result?.winner, 0, breed)
    assert.equal(a.raids, 8)
    assert.ok(a.patience > 0)
    assert.ok(!m.towers.some((t) => t.side === 0))
  }
})

test('Pełny mecz bota i nowy rewanż z zachowaniem nazw, wyzerowaniem terenu i zmianą ziarna', () => {
  const m = solo()
  advance(m, ticks(B.limit))
  const oldSeed = m.seed
  assert.equal(command(m, 0, { type: 'rematch' }), null)
  assert.notEqual(m.seed, oldSeed)
  assert.deepEqual(m, createMatch(m.seed, ['Reks', 'Bot'], [false, true], 2))
})
