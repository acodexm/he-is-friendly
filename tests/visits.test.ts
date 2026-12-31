import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRANKS, SIDES } from '@friendly/protocol'
import {
  B,
  advance,
  at,
  chair,
  command,
  damage,
  dist,
  district,
  gate,
  hasTerritory,
  lampFor,
  mayVisit,
  pos,
  prankSpot,
  speed,
  step,
  ticks,
} from '@friendly/sim'
import { complete, game, play } from './fixtures/match'

test('Najpierw znak w parku, potem latarnia, dopiero potem można wejść do wybranego ogrodu', () => {
  for (const n of [2, 3, 7, 10]) {
    const m = game(n),
      s = n - 1
    const to = chair(0, n),
      lamp = lampFor(m, 0),
      mark = { type: 'interact', target: lamp.id } as const
    assert.equal(hasTerritory(m, s), false)
    assert.equal(command(m, s, { type: 'move', to }), 'enemyYard')
    assert.equal(command(m, s, { type: 'prank', kind: 'dig', target: 0 }), 'enemyYard')
    assert.equal(command(m, s, mark), 'territory')
    complete(m, s, { type: 'interact', target: 0 })
    assert.equal(hasTerritory(m, s), true)
    assert.equal(mayVisit(m, s, 0), false)
    complete(m, s, mark)
    assert.equal(mayVisit(m, s, 0), true)
    if (n > 2) assert.equal(mayVisit(m, s, 1), false)
    complete(m, s, { type: 'move', to })
    assert.equal(district(m.players[s].hero.pos, n), 0)
    assert.equal(m.players[0].patience, 100)
    complete(m, 0, mark)
    assert.equal(district(m.players[s].hero.pos, n), -1)
    assert.equal(command(m, s, { type: 'move', to }), 'enemyYard')
  }
})

for (const kind of PRANKS)
  test(
    'Osobisty psikus „' + kind + '” wymaga dotarcia do celu i pełnego czasu akcji, a potem zamyka ogród',
    () => {
      const m = game(),
        [a, b] = m.players
      complete(m, 0, { type: 'interact', target: 0 })
      const lamp = lampFor(m, 1)
      complete(m, 0, { type: 'interact', target: lamp.id })
      assert.equal(a.xp, 70)
      const prank = { type: 'prank', target: 1, kind } as const
      play(m, 0, prank)
      for (let i = 0; i < ticks(12) && a.hero.focus === 0; i++) step(m)
      assert.equal(a.hero.focus, 1)
      assert.equal(district(a.hero.pos, 2), 1)
      assert.ok(dist(a.hero.pos, prankSpot(kind, 1, 2)) <= B.visit.range + 1e-8)
      play(m, 0, prank)
      advance(m, ticks(B.pranks[kind].time) - 2)
      assert.equal(b.patience, 100)
      step(m)
      assert.equal(b.patience, 100 - B.pranks[kind].cost)
      assert.equal(a.raids, 1)
      assert.equal(a.level, 2)
      assert.equal(a.xp, 25)
      assert.equal(lamp.owner, 1)
      assert.equal(district(a.hero.pos, 2), -1)
      assert.equal(command(m, 0, prank), 'protected')
      advance(m, ticks(B.visit.protection) - 1)
      assert.equal(command(m, 0, { type: 'interact', target: lamp.id }), 'protected')
      step(m)
      assert.equal(command(m, 0, { type: 'interact', target: lamp.id }), null)
    },
  )

test('Odbicie latarni w ostatniej chwili przerywa wizytę niezależnie od kolejności dołączenia', () => {
  for (const s of SIDES) {
    const m = game(),
      other = 1 - s
    const lamp = lampFor(m, other)
    lamp.owner = s
    const a = m.players[s].hero,
      b = m.players[other].hero
    a.pos = chair(other)
    b.pos = lamp.pos
    play(m, s, { type: 'prank', target: other, kind: 'bark' })
    advance(m, ticks(B.pranks.bark.time - B.mark.time))
    play(m, other, { type: 'interact', target: lamp.id })
    advance(m, ticks(B.mark.time))
    assert.equal(m.players[other].patience, 100)
    assert.equal(lamp.owner, other)
    assert.equal(district(a.pos, 2), -1)
    assert.equal(a.intent.type, 'idle')
  }
})

test('Pod furtką może stać wielu graczy, ale tylko właściciel jej latarni może zrobić psikusa', () => {
  const m = game(10)
  const lamp = lampFor(m, 0)
  for (let s = 1; s < 10; s++) {
    m.places[3 * s].owner = s
    m.players[s].hero.pos = lamp.pos
    play(m, s, { type: 'interact', target: lamp.id })
  }
  advance(m, ticks(2))
  assert.equal(lamp.owner, 0)
  for (let s = 1; s < 9; s++) play(m, s, { type: 'move', to: gate(s, 10) })
  advance(m, ticks(1.5))
  assert.equal(lamp.owner, 9)
  for (let s = 1; s < 9; s++)
    assert.equal(command(m, s, { type: 'prank', target: 0, kind: 'bark' }), 'enemyYard')
  complete(m, 9, { type: 'prank', target: 0, kind: 'bark' })
  for (let s = 1; s < 10; s++)
    assert.equal(command(m, s, { type: 'interact', target: lamp.id }), 'protected')
  assert.equal(m.players[0].patience, 86)
})

test('Trafienie z obrony nie przerywa psikusa, osobista obrona już tak', () => {
  const m = game(),
    h = m.players[1].hero
  lampFor(m, 0).owner = 1
  h.pos = chair(0)
  play(m, 1, { type: 'prank', target: 0, kind: 'bark' })
  advance(m, ticks(1))
  damage(m, h, 10, 0)
  assert.equal(h.focus, 20)
  damage(m, h, 10, 0, true)
  assert.equal(h.focus, 0)
  advance(m, ticks(3))
  assert.equal(m.players[0].patience, 100)
})

test('Podwójne punkty po 10 min. Obaj właściciele mogą stracić ostatnią cierpliwość w tym samym kroku', () => {
  const m = game()
  advance(m, ticks(B.extra) - 1)
  assert.equal(m.phase, 'game')
  step(m)
  assert.equal(m.phase, 'extra')
  for (const s of SIDES) {
    const target = 1 - s
    lampFor(m, target).owner = s
    m.players[s].patience = 12
    m.players[s].hero.pos = prankSpot('dig', target, 2)
    play(m, s, { type: 'prank', target, kind: 'dig' })
  }
  advance(m, ticks(B.pranks.dig.time))
  assert.deepEqual(m.result, { winner: null, reason: 'patience' })
  assert.ok(m.players.every((p) => p.patience === 0 && p.raids === 1))
})

test('Joystick normalizuje skos, reaguje na siłę wychylenia, zatrzymuje psa po zerwaniu połączenia', () => {
  const m = game(),
    p = m.players[0],
    h = p.hero
  h.pos = pos(0, 0)
  const go = (x: number, y: number) => play(m, 0, { type: 'steer', direction: pos(x, y) })
  go(16, 16)
  step(m)
  const stride = speed(m, p) / B.hz
  assert.ok(Math.abs(dist(h.pos, pos(0, 0)) - stride) < 1e-8)
  const start = h.pos
  go(0, -0.5)
  step(m)
  assert.ok(Math.abs(start.y - h.pos.y - stride / 2) < 1e-8)
  advance(m, ticks(B.steer.timeout))
  assert.equal(h.intent.type, 'idle')
  const last = h.pos
  advance(m, ticks(1))
  assert.deepEqual(last, h.pos)
  go(1, 0)
  step(m)
  go(0, 0)
  assert.equal(h.intent.type, 'idle')
  go(0, -1)
  play(m, 0, { type: 'interact', target: 0 })
  go(0, 0)
  assert.equal(h.intent.type, 'mark')
})

test('Przytrzymanie kierunku wyprowadza przez własną furtkę, ale nie przepuszcza przez zamkniętą ani przez boczny płot', () => {
  for (const n of [2, 5, 10]) {
    for (let s = 0; s < n; s++) {
      const m = game(n),
        h = m.players[s].hero,
        t = (s + 1) % n
      const hold = (side: number, y: number, count = 15) => {
        for (let i = 0; i < count; i++) {
          play(m, s, { type: 'steer', direction: at(side, 0, y, n) })
          advance(m, ticks(0.25))
        }
      }
      hold(s, -1)
      assert.equal(district(h.pos, n), -1, 'wyjście ' + n + ' ' + s)
      h.pos = at(t, 0, 6.25, n)
      hold(t, 1, 6)
      assert.equal(district(h.pos, n), -1)
      lampFor(m, t).owner = s
      hold(t, 1, 4)
      assert.equal(district(h.pos, n), t)
      h.pos = at(t, 1.4, 7.15, n)
      hold(t, -1, 1)
      assert.equal(district(h.pos, n), t)
    }
  }
})
