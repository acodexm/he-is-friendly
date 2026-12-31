import test from 'node:test'
import assert from 'node:assert/strict'
import { EVENTS, MAX_PLAYERS, VERSION, matchSchema, type Frame, type Match } from '@friendly/protocol'
import {
  B,
  advance,
  at,
  bed,
  bossHome,
  command,
  createMatch,
  damage,
  delta,
  dist,
  journal,
  newHero,
  pos,
  record,
  replay,
  spawn,
  step,
  submit,
  ticks,
} from '@friendly/sim'

function before(second: number, n = 2) {
  const m = createMatch(
    84,
    Array.from({ length: n }, (_, i) => 'Azor ' + i),
  )
  m.phase = 'game'
  m.tick = ticks(second) - 1
  for (const [s, p] of m.players.entries()) {
    p.ready = true
    p.hero = newHero(s, 'lab', 'thief', n)
    p.hero.attackAt = ticks(B.limit)
  }
  return m
}

function bossGame(n = 2) {
  const m = before(B.boss.time, n)
  step(m)
  m.dogs = []
  return m
}

function heroesByCat(m: Match, distance = 1.75) {
  for (const [s, p] of m.players.entries()) {
    const vector = at(s, 0, distance, m.players.length)
    p.hero.pos = pos(bossHome.x + vector.x, bossHome.y + vector.y)
  }
}

test('Sześć wydarzeń co 90 sekund, bez powtórki między seriami, z dokładnym końcem i bez dogrywki', () => {
  for (let seed = 0; seed < 100; seed++) {
    const m = createMatch(seed)
    assert.equal(m.events.length, 6)
    assert.notEqual(m.events[2], m.events[3])
    for (const start of [0, 3])
      assert.deepEqual(m.events.slice(start, start + 3).sort(), [...EVENTS].sort())
  }
  const m = before(90)
  for (const [i, kind] of m.events.entries()) {
    const start = ticks(90 * (i + 1))
    m.tick = start - 2
    step(m)
    assert.ok(!m.park)
    step(m)
    const event = matchSchema.parse(m).park!
    assert.equal(event.start, start)
    assert.equal(event.kind, kind)
    assert.equal(event.end, start + ticks(B.events[kind]))
    m.dogs = []
    advance(m, ticks(B.events[kind]) - 1)
    assert.equal(matchSchema.parse(m).park?.kind, kind)
    step(m)
    assert.equal(m.park, null)
  }
  m.tick = ticks(B.extra) - 1
  step(m)
  assert.equal(m.phase, 'extra')
  m.tick = ticks(630) - 1
  step(m)
  assert.equal(m.park, null)
})

test('Ulewa zmywa tylko drzewa, przyspiesza regenerację przez 15 s i nie zmienia karencji XP', () => {
  const m = before(90, 10)
  m.events[0] = 'rain'
  for (const [i, o] of m.places.entries()) {
    o.owner = i % m.players.length
    o.xpAt[0] = ticks(99)
  }
  for (const p of m.players) p.hero.bladder = 0
  step(m)
  for (const [i, o] of m.places.entries()) {
    assert.equal(o.owner, o.kind === 'tree' ? null : i % m.players.length)
    assert.equal(o.xpAt[0], ticks(99))
  }
  m.dogs = []
  advance(m, ticks(15) - 1)
  for (const p of m.players) assert.ok(Math.abs(p.hero.bladder - 30) < 1e-8)
  step(m)
  for (const p of m.players) assert.ok(Math.abs(p.hero.bladder - 30.05) < 1e-8)
})

test('Grill trwa 20 s. Odbiór na granicy zasięgu dzieli nagrodę, kolejne wejście jej nie powtarza', () => {
  const m = before(90, 3)
  m.events[0] = 'grill'
  step(m)
  const food = m.park!.food
  assert.equal(food.length, 4)
  for (const point of food) assert.ok(food.some((o) => o.x === -point.x && o.y === -point.y))
  const coins = m.players.map((p) => p.coins)
  for (const [s, p] of m.players.entries()) {
    p.hero.pos = pos(food[s === 2 ? 1 : 0].x + 0.6, food[s === 2 ? 1 : 0].y)
    p.hero.hp = 100
  }
  step(m)
  assert.equal(m.park!.food.length, 2)
  assert.deepEqual(
    m.players.map((p, s) => p.coins - coins[s]),
    [7, 7, 15],
  )
  assert.deepEqual(
    m.players.map((p) => p.hero.hp),
    [110, 110, 120],
  )
  step(m)
  assert.deepEqual(
    m.players.map((p, s) => p.coins - coins[s]),
    [7, 7, 15],
  )
  const last = m.park!.food[0]
  for (const p of m.players) p.hero.pos = { ...last }
  step(m)
  assert.equal(m.park!.food.length, 1)
  assert.deepEqual(
    m.players.map((p, s) => p.coins - coins[s]),
    [12, 12, 20],
  )
  assert.deepEqual(
    m.players.map((p) => p.hero.hp),
    [116, 116, 126],
  )
})

test('Wiewiórka przebiega przez środek. Pościg trwa raz po 3 s, po czym psy obu stron wracają na trasę', () => {
  const m = before(90)
  m.events[0] = 'squirrel'
  const dogs = [0, 1].map((s) => spawn(m, s, 'bulldog', false, 1 - s))
  for (const [s, d] of dogs.entries()) d.pos = pos(-3.2, s ? -0.5 : 0.5)
  step(m)
  const event = m.park!
  assert.deepEqual(event.animal, pos(-6, 0))
  assert.ok(dogs.every((d) => d.pos.x < -3.2 && d.distraction === event.start + ticks(3)))
  advance(m, ticks(3))
  assert.ok(Math.abs(event.animal!.x) < 0.06)
  for (const d of dogs) {
    assert.equal(d.distraction, 0)
    assert.equal(d.squirrel, event.start)
    assert.ok(d.path.length > 0)
  }
  advance(m, ticks(3) - 1)
  assert.deepEqual(event.animal, pos(6, 0))
  step(m)
  assert.equal(m.park, null)
  advance(m, ticks(15))
  assert.ok(dogs.every((d) => !m.dogs.includes(d)))
  assert.deepEqual(
    m.players.map((p) => p.raids),
    [1, 1],
  )
})

test('Bonifacy pojawia się o 4:00, odpowiada wyłącznie napastnikom co sekundę i wraca do pomnika po utracie celu', () => {
  const m = before(240)
  assert.equal(m.boss, null)
  step(m)
  m.dogs = []
  const cat = matchSchema.parse(m).boss!
  assert.equal(cat.hp, 450)
  assert.equal(cat.id, MAX_PLAYERS)
  assert.deepEqual(cat.pos, bossHome)
  heroesByCat(m, 2.1)
  const [a, b] = m.players.map((p) => p.hero)
  step(m)
  assert.equal(a.hp, a.maxHp)
  damage(m, m.boss!, 20, 0, true)
  step(m)
  assert.equal(a.hp, a.maxHp - 15)
  assert.equal(b.hp, b.maxHp)
  advance(m, ticks(1) - 1)
  assert.equal(a.hp, a.maxHp - 15)
  step(m)
  assert.equal(a.hp, a.maxHp - 30)
  a.pos = pos(bossHome.x, 4.7)
  step(m)
  assert.ok(dist(m.boss!.pos, bossHome) > 0.09)
  assert.equal(m.boss!.target, 0)
  a.pos = bed(0)
  advance(m, ticks(1))
  assert.equal(m.boss!.target, null)
  assert.deepEqual(m.boss!.pos, bossHome)
  assert.equal(m.boss!.damage[0], 20)
})

test('Ostatni cios wygrywa z wcześniejszym wkładem, pomoc kota trwa 30 s i działa bez pola budowy', () => {
  const m = bossGame()
  heroesByCat(m)
  damage(m, m.boss!, 420, 0, true)
  step(m)
  const hit = { type: 'skill', key: 'q', target: MAX_PLAYERS } as const
  assert.equal(command(m, 1, hit), null)
  const when = m.tick
  const dog = spawn(m, 1, 'bulldog')
  step(m)
  assert.equal(m.boss, null)
  assert.deepEqual(
    m.players.map((p) => p.xp),
    [0, 80],
  )
  assert.deepEqual(
    m.players.map((p) => p.catUntil),
    [0, when + ticks(30)],
  )
  assert.equal(m.towers.length, 0)
  assert.equal(dog.stun, m.tick + ticks(2))
  assert.equal(command(m, 0, hit), 'target')
  assert.equal(m.effects.filter((f) => f.kind === 'boss' && f.value > 0).length, 1)
  m.dogs = []
  advance(m, ticks(30))
  assert.equal(m.boss, null)
  assert.deepEqual(
    m.players.map((p) => p.xp),
    [0, 80],
  )
  const after = spawn(m, 1, 'bulldog')
  step(m)
  assert.equal(after.stun, 0)
})

test('Jednoczesne dobicie Bonifacego rozlicza oba ciosy nawet przy 1 HP i w obu kolejnościach komend', () => {
  const hit = { type: 'skill', key: 'q', target: MAX_PLAYERS } as const
  for (const order of [
    [0, 1],
    [1, 0],
  ]) {
    for (const best of [null, 0, 1]) {
      const m = bossGame()
      heroesByCat(m)
      for (const s of [0, 1]) damage(m, m.boss!, best === null ? 224.5 : best === s ? 230 : 219, s, true)
      step(m)
      assert.equal(m.boss!.hp, 1)
      for (const s of order) assert.equal(command(m, s, hit), null)
      step(m)
      assert.equal(m.boss, null)
      const xp = best === null ? [40, 40] : best === 0 ? [80, 0] : [0, 80]
      assert.deepEqual(
        m.players.map((p) => p.xp),
        xp,
      )
      assert.deepEqual(
        m.players.map((p) => p.catUntil > m.tick),
        [best === 0, best === 1],
      )
      advance(m, ticks(2))
      assert.deepEqual(
        m.players.map((p) => p.xp),
        xp,
      )
    }
  }
})

test('Automatyczne ataki rozstrzygane razem dają remis również w pokoju trzech graczy', () => {
  for (const n of [2, 3]) {
    const m = bossGame(n)
    heroesByCat(m, 1.3)
    for (const p of m.players) {
      damage(m, m.boss!, 440 / n, p.hero.id, true)
      p.hero.attackAt = m.tick + 1
    }
    step(m)
    assert.equal(m.boss, null)
    for (const p of m.players) {
      assert.equal(p.xp, Math.floor(80 / n))
      assert.equal(p.catUntil, 0)
    }
  }
})

test('Odtworzenie delty z Bonifacym, umiejętnościami i zmianą celu daje cały identyczny stan', () => {
  const m = before(240)
  heroesByCat(m)
  const connected = [true, true]
  const frame: Frame = {
    v: VERSION,
    rev: 0,
    side: 1,
    connected,
    departed: [false, false],
    saved: null,
    waiting: false,
    match: structuredClone(m),
  }
  const log = journal()
  step(m)
  for (const s of [0, 1]) {
    const packet = {
      v: VERSION,
      round: m.round,
      seq: 1,
      cmd: { type: 'skill', key: 'q', target: MAX_PLAYERS },
    } as const
    assert.equal(submit(m, s, packet), null)
    record(log, m, s, packet)
  }
  advance(m, ticks(1))
  const packet = { v: VERSION, round: m.round, seq: 2, cmd: { type: 'move', to: bed(0) } } as const
  assert.equal(submit(m, 0, packet), null)
  record(log, m, 0, packet)
  advance(m, ticks(2))
  assert.equal(replay(frame, delta(m, log, frame.rev, connected)!), true)
  assert.deepEqual(m, frame.match)
})
