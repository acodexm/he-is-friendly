import test from 'node:test'
import assert from 'node:assert/strict'
import { matchSchema, RECRUITS, type Defence, type Dog, type Match } from '@friendly/protocol'
import {
  B,
  advance,
  at,
  chair,
  command,
  createMatch,
  defenceStep,
  dist,
  dogStep,
  gardenRoute,
  gate,
  local,
  pathLength,
  payInfo,
  routeDog,
  sent,
  slots,
  spawn,
  step,
  targets,
  ticks,
  wave,
} from '@friendly/sim'

function game(count = 2) {
  const m = createMatch(
    41,
    Array.from({ length: count }, (_, i) => 'Azor ' + i),
  )
  m.tick = ticks(B.open)
  m.phase = 'game'
  for (const p of m.players) p.coins = 5000
  return m
}
function place(m: Match, kind: Defence, x: number, y: number, up = false, s = 0) {
  assert.equal(command(m, s, { type: 'build', kind, at: at(s, x, y, m.players.length) }), null)
  const t = m.towers.at(-1)!
  if (up) assert.equal(command(m, s, { type: 'upgrade', id: t.id }), null)
  return t
}
function setPosition(m: Match, d: Dog, x: number, y: number, yard = true) {
  d.pos = at(d.defender, x, y, m.players.length)
  d.yard = yard
  routeDog(m, d)
}
function runDefence(m: Match, steps: number) {
  for (let i = 0; i < steps; i++) {
    defenceStep(m)
    dogStep(m)
    m.tick++
  }
}

test('Koszt i dochód wszystkich rekrutów, 30 aktywnych i limit dochodu 60', () => {
  const m = game(),
    [p] = m.players
  for (const kind of RECRUITS) {
    const before = p.coins,
      income = p.income,
      cfg = B.recruits[kind]
    assert.equal(command(m, 0, { type: 'send', kind }), null)
    assert.equal(p.coins, before - cfg.cost)
    assert.equal(p.income, income + cfg.income)
    const d = m.dogs.at(-1)!
    assert.equal(d.sender, 0)
    assert.equal(d.defender, 1)
    assert.equal(d.hp, cfg.hp)
    assert.equal(d.speed, cfg.speed)
    assert.deepEqual(d.pos, gate(0))
  }
  while (sent(m, 0) < 30) assert.equal(command(m, 0, { type: 'send', kind: 'puppy' }), null)
  assert.equal(payInfo(m, 0).recruits, 60)
  const before = structuredClone(m)
  assert.equal(command(m, 0, { type: 'send', kind: 'york' }), 'limit')
  assert.deepEqual(m, before)
  m.dogs[0].hp = 0
  p.coins = 19
  assert.equal(command(m, 0, { type: 'send', kind: 'puppy' }), 'money')
  assert.equal(p.coins, 19)
  p.coins++
  assert.equal(command(m, 0, { type: 'send', kind: 'puppy' }), null)
  assert.equal(p.coins, 0)
  assert.equal(p.income, 60)
})

test('Fale neutralne są symetryczne, rosną co dwie minuty i nie dają dochodu za wysłanie', () => {
  const m = game(10)
  for (const second of [59, 60, 61, 90, 120, 240, 360, 480, 600]) {
    m.dogs = []
    m.tick = ticks(second)
    wave(m)
    for (const [s, p] of m.players.entries()) {
      const dogs = m.dogs.filter((d) => d.defender === s)
      const onTime = second >= 60 && second % 30 === 0
      assert.equal(dogs.filter((d) => d.kind === 'puppy').length, onTime ? 2 : 0)
      assert.equal(
        dogs.filter((d) => d.kind === 'york').length,
        onTime ? Math.min(4, Math.floor(second / 120)) : 0,
      )
      assert.ok(
        dogs.every((d) => d.neutral && d.sender === null && d.yard && dist(d.pos, gate(s, 10)) < 1e-8),
      )
      assert.equal(sent(m, s), 0)
      assert.equal(p.income, 0)
    }
  }
})

test('Piłka ściąga 3 lub 5 yorków w bok pod zraszacz na 2 s, po czym psy docierają do celu', () => {
  for (const upgraded of [false, true]) {
    const m = game(10)
    const limit = upgraded ? 5 : 3
    for (let s = 0; s < m.players.length; s++) {
      place(m, 'ball', 1, 9, upgraded, s)
      place(m, 'water', -1, 10, false, s)
      for (let i = 0; i < 6; i++) spawn(m, s, 'york')
    }
    const start = m.tick
    runDefence(m, ticks(1.8))
    assert.equal(m.effects.filter((f) => f.kind === 'ball').length, 10)
    for (let s = 0; s < m.players.length; s++) {
      const dogs = m.dogs.filter((d) => d.defender === s)
      assert.equal(dogs.filter((d) => d.lure > m.tick).length, limit)
      assert.equal(m.towers.find((t) => t.side === s && t.kind === 'ball')!.readyAt, start + ticks(7))
      for (const d of dogs.slice(0, limit)) {
        const pos = local(s, d.pos, 10)
        assert.ok(Math.abs(pos.x + 1) < 1e-7 && Math.abs(pos.y - 8) < 1e-7)
        assert.equal(d.lure, start + ticks(2))
        assert.equal(d.immune, start + ticks(5))
        assert.ok(d.hp < d.maxHp)
      }
    }
    runDefence(m, ticks(9))
    assert.equal(m.dogs.length, 0)
    assert.ok(m.players.every((p) => p.patience === 70))
    matchSchema.parse(m)
  }
})

test('Budowa na polu lecącej piłki zmienia ścieżkę bez przejścia przez wieżę i bez uwięzienia', () => {
  const m = game()
  place(m, 'ball', 1, 9)
  const d = spawn(m, 0, 'bulldog')
  runDefence(m, 1)
  const tile = d.lurePath.at(-1)!
  assert.ok(tile && Math.abs(tile.x) === 1)
  const wall = place(m, 'cat', tile.x, tile.y)
  assert.deepEqual(d.lurePath, [])
  assert.ok(gardenRoute(m, 0, d.pos))
  for (let i = 0; i < ticks(40) && m.dogs.length; i++) {
    runDefence(m, 1)
    assert.ok(dist(d.pos, wall.pos) > 0.49)
  }
  assert.equal(m.dogs.length, 0)
  assert.equal(m.players[0].patience, 85)
})

test('Kot respektuje 3 s odporności po piłce, wyczerpuje limit i przeładowuje się dopiero po użyciu', () => {
  for (const upgraded of [false, true]) {
    const m = game(),
      start = m.tick
    place(m, 'ball', 1, 8)
    const cat = place(m, 'cat', -1, 8, upgraded)
    const group = Array.from({ length: 3 }, () => spawn(m, 0, 'bulldog'))
    defenceStep(m)
    assert.ok(group.every((d) => d.lure === start + ticks(2) && !d.stun))
    assert.equal(cat.readyAt, 0)
    m.tick = start + ticks(5) - 1
    defenceStep(m)
    assert.ok(group.every((d) => !d.stun))
    m.tick++
    defenceStep(m)
    assert.equal(group.filter((d) => d.stun > m.tick).length, upgraded ? 3 : 2)
    assert.equal(cat.readyAt, m.tick + ticks(6))
    assert.equal(group[0].immune, m.tick + ticks(5))
    const pos = group[0].pos
    dogStep(m)
    assert.deepEqual(group[0].pos, pos)
  }
})

test('Kot Bonifacy pilnuje bramy bez zajmowania pola, a po czasie przestaje pomagać', () => {
  const m = game(),
    [p] = m.players
  p.catAt = m.tick
  p.catUntil = m.tick + ticks(30)
  const group = Array.from({ length: 4 }, () => spawn(m, 0, 'york'))
  defenceStep(m)
  assert.equal(group.filter((d) => d.stun > m.tick).length, 2)
  assert.equal(p.catAt, m.tick + ticks(6))
  assert.deepEqual(m.towers, [])
  m.tick = p.catUntil
  defenceStep(m)
  assert.ok(group.every((d) => d.stun <= m.tick))
})

test('Husky raz wyłącza najbliższą wieżę na 4 s przed wystrzałem, omijając pułapkę', () => {
  const m = game(),
    start = m.tick
  const water = place(m, 'water', -1, 9)
  const ball = place(m, 'ball', 1, 8)
  const poop = place(m, 'poop', 0, 8)
  const husky = spawn(m, 0, 'husky')
  const york = spawn(m, 0, 'york')
  defenceStep(m)
  assert.equal(ball.off, start + ticks(4))
  assert.equal(water.off, 0)
  assert.equal(poop.off, 0)
  assert.equal(husky.used, true)
  assert.equal(york.lure, 0)
  m.tick = ball.off - 1
  defenceStep(m)
  assert.equal(york.lure, 0)
  m.tick++
  defenceStep(m)
  assert.equal(york.lure, m.tick + ticks(2))
  assert.equal(water.off, 0)
  assert.equal(m.effects.filter((f) => f.kind === 'disable').length, 1)
})

test('Labrador usuwa całą pierwszą pułapkę, kolejna spowalnia go na 3 s o połowę', () => {
  const m = game()
  place(m, 'poop', 0, 8, true)
  place(m, 'poop', 0, 9)
  const d = spawn(m, 0, 'lab')
  setPosition(m, d, 0, 8)
  defenceStep(m)
  assert.equal(d.used, true)
  assert.equal(d.slow, 0)
  assert.equal(m.towers.length, 1)
  setPosition(m, d, 0, 9)
  defenceStep(m)
  assert.equal(d.slow, m.tick + ticks(3))
  assert.equal(d.slowFactor, 0.5)
  assert.equal(m.towers.length, 0)
  runDefence(m, ticks(3))
  assert.ok(Math.abs(d.pos.y - 11.1) < 1e-7)
  runDefence(m, ticks(1))
  assert.ok(Math.abs(d.pos.y - 12.5) < 1e-7)
})

test('Dwie aktywacje kupy to dwa różne psy, także po serializacji w trakcie ogłuszenia', () => {
  const m = game()
  const t = place(m, 'poop', 0, 8, true)
  const first = spawn(m, 0, 'bulldog')
  setPosition(m, first, 0, 8)
  first.stun = m.tick + ticks(5)
  runDefence(m, ticks(4))
  assert.equal(t.uses, 1)
  assert.equal(t.triggeredBy, first.id)
  const snapshot = matchSchema.parse(JSON.parse(JSON.stringify(m)))
  const second = spawn(snapshot, 0, 'puppy')
  setPosition(snapshot, second, 0, 8)
  defenceStep(snapshot)
  assert.equal(snapshot.towers.length, 0)
  assert.equal(second.slow, snapshot.tick + ticks(3))
  assert.ok(snapshot.dogs[0].slow < snapshot.tick)
})

test('Babcia wybiera psa o najkrótszej rzeczywistej drodze, a obrona przyznaje XP raz', () => {
  const m = game()
  const granny = place(m, 'granny', 1, 8)
  place(m, 'cat', 0, 9)
  const park = spawn(m, 0, 'bulldog', false, 1)
  const inside = spawn(m, 0, 'puppy')
  setPosition(m, park, 0, 6.9, false)
  setPosition(m, inside, 0, 7.1)
  assert.ok(pathLength(inside.pos, inside.path) > 6.1)
  assert.equal(targets(m, m.players[0], granny.pos, 4)[0], inside)
  defenceStep(m)
  assert.equal(inside.hp, 7)
  assert.equal(park.hp, park.maxHp)
  assert.equal(command(m, 0, { type: 'upgrade', id: granny.id }), null)
  assert.equal(command(m, 0, { type: 'upgrade', id: granny.id }), 'max')
  m.tick += ticks(1)
  defenceStep(m)
  assert.equal(inside.hp, 0)
  assert.equal(m.players[0].xp, 10)
  m.tick += ticks(1)
  defenceStep(m)
  assert.equal(park.hp, park.maxHp - 40)
  assert.equal(m.players[0].xp, 10)
})

test('Każdy rekrut reaguje na wiewiórkę raz i wraca na trasę po 3 s, także po końcu wydarzenia', () => {
  const m = game()
  const d = spawn(m, 0, 'york', false, 1)
  const neutral = spawn(m, 0, 'york')
  setPosition(m, d, 0, 0, false)
  const start = m.tick
  m.park = { kind: 'squirrel', animal: { x: 1, y: 0 }, food: [], start, end: start + ticks(6) }
  runDefence(m, ticks(3))
  assert.equal(d.squirrel, start)
  assert.equal(d.distraction, m.tick)
  assert.deepEqual(d.pos, { x: 1, y: 0 })
  assert.equal(neutral.squirrel, 0)
  runDefence(m, 1)
  assert.equal(d.distraction, 0)
  assert.ok(d.pos.y > 0)
  const second = spawn(m, 0, 'puppy', false, 1)
  setPosition(m, second, 0, 0, false)
  runDefence(m, 1)
  assert.equal(second.squirrel, start)
  m.park = null
  runDefence(m, ticks(20))
  assert.equal(m.dogs.length, 0)
  assert.equal(m.players[1].raids, 2)
})

test('Wtargnięcie nalicza się raz, od 10:00 obrażenia są podwójne, wspólne zero daje remis', () => {
  const m = game()
  m.players[1].hero.trait = 'thief'
  const d = spawn(m, 0, 'puppy', false, 1)
  setPosition(m, d, 0, 12.99)
  runDefence(m, ticks(5))
  assert.deepEqual(d.pos, chair(0))
  assert.equal(m.players[0].patience, 97)
  assert.equal(m.players[1].raids, 1)
  assert.equal(m.players[1].xp, 15)
  assert.equal(m.players[1].earned, 2)
  m.tick = ticks(600) - 1
  for (const [s, p] of m.players.entries()) {
    p.patience = 6
    setPosition(m, spawn(m, s, 'puppy', false, 1 - s), 0, 12.99)
  }
  step(m)
  assert.deepEqual(m.result, { winner: null, reason: 'patience' })
  assert.ok(m.players.every((p) => p.patience === 0))
  const result = structuredClone(m)
  advance(m, 100)
  assert.deepEqual(m, result)
})

test('Ostatni kęs przy równoczesnych wtargnięciach nie zależy od kolejności wysłania psów', () => {
  const m = game()
  for (const [s, p] of m.players.entries()) {
    p.patience = 9
    p.perks = ['lastBite']
    const kinds = ['puppy', 'bulldog'] as const
    for (const kind of s === 0 ? kinds : kinds.toReversed()) {
      setPosition(m, spawn(m, s, kind, false, 1 - s), 0, 12.99)
    }
  }
  step(m)
  assert.deepEqual(m.result, { winner: null, reason: 'patience' })
  for (const p of m.players) {
    assert.equal(p.patience, 0)
    assert.equal(p.raids, 2)
    assert.equal(p.xp, 30)
  }
})

test('O 12:00 decyduje wyższa cierpliwość, remis jest możliwy także po dogrywce', () => {
  for (const patience of [50, 100]) {
    const m = game()
    m.tick = ticks(600) - 1
    step(m)
    assert.equal(m.phase, 'extra')
    m.players[1].patience = patience
    m.tick = ticks(720) - 1
    step(m)
    assert.deepEqual(m.result, { reason: 'time', winner: patience === 100 ? null : 0 })
  }
})

test('Pełny przegląd 4096 układów obrony. Przejście i czas są jednakowe po obrocie każdego ogrodu', () => {
  // Include only non-damaging towers so every legal layout must let the dog
  // through eventually. A kill could hide an unreachable tile or a control loop.
  for (const n of [2, 10]) {
    const m = game(n)
    let legal = 0
    for (let mask = 0; mask < 4096; mask++) {
      let finishTick: number | undefined
      for (let s = 0; s < n; s++) {
        m.tick = ticks(30)
        m.effects = []
        m.players[s].patience = 100
        m.towers = slots(s, n).flatMap((pos, i) =>
          mask & (1 << i)
            ? [
                {
                  id: m.nextId++,
                  side: s,
                  pos,
                  spent: 80,
                  uses: 1,
                  up: true,
                  readyAt: 0,
                  off: 0,
                  kind: i % 4 === 0 ? 'cat' : 'ball',
                },
              ]
            : [],
        )
        if (!gardenRoute(m, s)) {
          assert.equal(s, 0)
          break
        }
        if (!s) legal++
        const d = spawn(m, s, 'bulldog', false, (s + 1) % n)
        const end = m.tick + ticks(85)
        while (m.tick < end && m.dogs.length) {
          runDefence(m, 1)
          if (m.towers.some((t) => dist(t.pos, d.pos) < 0.49))
            assert.fail('Pies przeszedł przez wieżę w układzie ' + mask)
        }
        assert.equal(m.dogs.length, 0, 'Zakleszczenie w układzie ' + mask)
        assert.equal(m.players[s].patience, 85)
        finishTick ??= m.tick
        assert.equal(m.tick, finishTick, 'Nierówne czasy przejścia w układzie ' + mask)
      }
    }
    assert.equal(legal, 647)
  }
})

test('Budowa ignoruje błąd zaokrąglenia we współrzędnych telefonu i odrzuca zły ogród bez opłaty', () => {
  const m = game(10),
    s = 7
  const slot = at(s, 1, 9, 10),
    coins = m.players[s].coins
  assert.equal(command(m, s, { type: 'build', kind: 'water', at: at(6, 1, 9, 10) }), 'invalid')
  assert.equal(
    command(m, s, { type: 'build', kind: 'water', at: { ...slot, x: slot.x + 0.05 } }),
    'invalid',
  )
  assert.equal(m.players[s].coins, coins)
  assert.equal(command(m, s, { type: 'build', kind: 'water', at: { ...slot, x: slot.x + 1e-8 } }), null)
  assert.deepEqual(m.towers[0].pos, slot)
})
