import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BREEDS, type Defence, type Match, type Point } from '@friendly/protocol'
import {
  B,
  advance,
  at,
  bed,
  canBuild,
  chair,
  command,
  dist,
  gate,
  lampFor,
  pos,
  speed,
  step,
  ticks,
} from '@friendly/sim'
import { complete, game, play } from './fixtures/match'

function build(m: Match, at: Point, kind: Defence = 'water') {
  return command(m, 0, { type: 'build', at, kind })
}
test('Kupa powstaje dokładnie pod psem na trawie, w parku i w obcym ogrodzie. Po powrocie zwalnia również autora', () => {
  for (const spot of [pos(-2.51, 9.78), pos(-4.22, -0.5), pos(1.33, -11.15)]) {
    const m = game(),
      p = m.players[0],
      h = p.hero
    lampFor(m, 1).owner = 0
    complete(m, 0, { type: 'move', to: spot })
    const initial = p.coins
    play(m, 0, { type: 'drop' })
    assert.equal(p.coins, initial)
    assert.deepEqual(m.towers[0].pos, spot)
    assert.equal(command(m, 0, { type: 'drop' }), 'cooldown')
    assert.equal(command(m, 0, { type: 'sell', id: m.towers[0].id }), 'notYours')
    assert.equal(command(m, 0, { type: 'upgrade', id: m.towers[0].id }), 'notYours')
    advance(m, ticks(1))
    assert.equal(h.slow, 0)
    complete(m, 0, { type: 'move', to: pos(spot.x + 1, spot.y) })
    assert.equal(h.slow, 0)
    complete(m, 0, { type: 'move', to: spot })
    assert.equal(m.towers.length, 0)
    assert.equal(speed(m, p), B.heroes.lab.speed / 2)
    advance(m, h.slow - m.tick - 1)
    assert.equal(speed(m, p), B.heroes.lab.speed / 2)
    step(m)
    assert.equal(speed(m, p), B.heroes.lab.speed)
  }
})
test('Każda rasa, również Husky, zwalnia na 3 s. Pułapka znika po jednym nadepnięciu', () => {
  for (const breed of BREEDS) {
    const m = game(2, 7, breed),
      [a, b] = m.players
    a.hero.pos = pos(0, 0)
    b.hero.pos = pos(1, 0)
    play(m, 0, { type: 'drop' })
    b.hero.pos = pos(B.towers.poop.range, 0)
    step(m)
    assert.equal(b.hero.slow, m.tick + ticks(3))
    assert.equal(speed(m, b), B.heroes[breed].speed / 2)
    assert.equal(a.hero.slow, 0)
    assert.equal(m.towers.length, 0)
    advance(m, ticks(3))
    assert.equal(speed(m, b), B.heroes[breed].speed)
  }
})
test('Jednoczesne nadepnięcie działa na każdego. Nie da się nałożyć dwóch pułapek na siebie', () => {
  const m = game(3)
  for (const p of m.players) p.hero.pos = pos(-1, 1)
  play(m, 2, { type: 'drop' })
  assert.equal(command(m, 1, { type: 'drop' }), 'occupied')
  step(m)
  assert.ok(m.players.slice(0, 2).every((p) => p.hero.slow > m.tick))
  assert.equal(m.players[2].hero.slow, 0)
  assert.equal(m.towers.length, 0)
})
test('Najwyżej trzy kupy na gracza, każda znika po 60 s nawet gdy nie nadepnie na nią żaden pies', () => {
  const m = game(),
    h = m.players[0].hero
  for (let i = 0; i < 4; i++) {
    if (i) advance(m, ticks(14))
    h.pos = pos(i, 1)
    play(m, 0, { type: 'drop' })
  }
  assert.deepEqual(
    m.towers.map((t) => t.pos.x),
    [1, 2, 3],
  )
  advance(m, ticks(60) - 1)
  assert.equal(m.towers.length, 1)
  step(m)
  assert.equal(m.towers.length, 0)
})
test('Budowa na własnej działce jest swobodna i zachowuje przejścia, strefy interakcji i miejsce dla psów', () => {
  const m = game(),
    a = m.players[0]
  a.coins = 600
  assert.equal(build(m, pos(0, 9), 'poop'), 'invalid')
  assert.equal(build(m, gate(0)), 'invalid')
  assert.equal(build(m, chair(0)), 'occupied')
  assert.equal(build(m, bed(0)), 'occupied')
  assert.equal(build(m, at(1, 1, 10)), 'invalid')
  assert.equal(build(m, pos(6, 9)), 'invalid')
  a.hero.pos = pos(-1.1, 10.8)
  assert.equal(build(m, pos(-1.3, 10.71)), 'dog')
  const arbitrary = pos(-2.58, 8.52)
  assert.equal(build(m, arbitrary), null)
  assert.deepEqual(m.towers[0].pos, arbitrary)
  assert.equal(build(m, pos(-2.5, 8.65)), 'occupied')
  assert.equal(build(m, pos(0, 8.45)), null)
  assert.equal(build(m, pos(1.4, 10.11), 'ball'), null)
  assert.equal(build(m, pos(3.55, 9.11)), 'limit')
  assert.equal(a.coins, 370)
})
test('Zmiana trasy po wybudowaniu i sprzedaży. Bieg przez otwartą furtkę omija całą obronę', () => {
  for (const n of [2, 3, 7, 10]) {
    const m = game(n),
      p = m.players[0],
      h = m.players[1].hero
    lampFor(m, 0).owner = 1
    h.pos = gate(0, n)
    play(m, 1, { type: 'move', to: chair(0, n) })
    const direct = h.path.length
    assert.equal(build(m, pos(0, 9)), null)
    assert.ok(h.path.length > direct)
    play(m, 0, { type: 'sell', id: m.towers[0].id })
    assert.equal(h.path.length, direct)
    p.coins = 500
    for (const x of [-1.25, 0, 1.25]) assert.equal(build(m, pos(x, 9.9)), null)
    for (let i = 0; i < ticks(6); i++) {
      step(m)
      assert.ok(m.towers.every((t) => dist(t.pos, h.pos) >= B.placement.clearance - 1e-8))
    }
    assert.ok(dist(h.pos, chair(0, n)) < 1e-8)
  }
})
test('Park przyjmuje obronę przy własnym punkcie. Po odbiciu terenu przez przeciwnika zraszacz wyłącza się', () => {
  const m = game(),
    [a, b] = m.players
  const site = pos(-2.5, 4.1)
  assert.equal(canBuild(m, 0, site, 'water'), 'invalid')
  complete(m, 0, { type: 'interact', target: 0 })
  assert.equal(build(m, m.places[0].pos), 'occupied')
  assert.equal(build(m, site), null)
  b.hero.pos = pos(-3.1, 4.1)
  step(m)
  assert.equal(b.hero.hp, b.hero.maxHp - 9)
  assert.equal(a.hero.hp, a.hero.maxHp)
  complete(m, 1, { type: 'interact', target: 0 })
  advance(m, ticks(6))
  assert.equal(b.hero.hp, b.hero.maxHp - 9)
  assert.ok(m.towers[0].off > m.tick)
  complete(m, 0, { type: 'interact', target: 0 })
  step(m)
  assert.equal(m.towers[0].off, 0)
  assert.equal(b.hero.hp, b.hero.maxHp - 18)
})
test('Ulepszenie płatne raz, sprzedaż zwraca połowę wydatków, nikt nie może zarządzać cudzą obroną', () => {
  const m = game(),
    a = m.players[0]
  assert.equal(build(m, pos(0, 9)), null)
  const id = m.towers[0].id
  for (const type of ['upgrade', 'sell'] as const) assert.equal(command(m, 1, { type, id }), 'notYours')
  play(m, 0, { type: 'upgrade', id })
  assert.equal(command(m, 0, { type: 'upgrade', id }), 'max')
  assert.equal(a.coins, 40)
  assert.equal(build(m, pos(1.5, 10), 'cat'), 'money')
  play(m, 0, { type: 'sell', id })
  assert.equal(a.coins, 120)
  assert.equal(command(m, 0, { type: 'sell', id }), 'notYours')
})
for (const kind of ['water', 'cat', 'ball', 'granny'] as const)
  test('Obrona „' + kind + '” reaguje wyłącznie na intruza w swoim ogrodzie', () => {
    const m = game(),
      [a, b] = m.players
    lampFor(m, 0).owner = 1
    assert.equal(build(m, pos(0, 7.85), kind), null)
    a.hero.pos = pos(-0.9, 8.6)
    b.hero.pos = gate(0)
    step(m)
    assert.equal(m.towers[0].readyAt, 0)
    b.hero.pos = pos(0.9, 8.6)
    step(m)
    assert.equal(m.towers[0].readyAt, m.tick + ticks(B.towers[kind].interval))
    if (kind === 'cat') {
      assert.equal(b.hero.stun, m.tick + ticks(0.6))
      assert.ok(b.hero.immune > b.hero.stun)
      assert.equal(command(m, 1, { type: 'drop' }), 'stun')
    } else if (kind === 'ball') {
      assert.equal(b.hero.slowFactor, 0.35)
      assert.equal(b.hero.slow, m.tick + ticks(1.5))
    } else assert.equal(b.hero.hp, b.hero.maxHp - B.towers[kind].base)
    assert.equal(a.hero.hp, a.hero.maxHp)
    assert.equal(a.hero.stun, 0)
    assert.equal(a.hero.slow, 0)
  })
