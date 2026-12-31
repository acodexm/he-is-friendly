import test from 'node:test'
import assert from 'node:assert/strict'
import {
  VERSION,
  matchSchema,
  type Breed,
  type Command,
  type Match,
  type Reason,
} from '@friendly/protocol'
import {
  B,
  advance,
  at,
  basicAttack,
  bed,
  command,
  createMatch,
  damage,
  dist,
  gainXp,
  gardenRoute,
  gate,
  newHero,
  pos,
  spawn,
  speed,
  spout,
  step,
  submit,
  ticks,
} from '@friendly/sim'

function game(breed: Breed = 'lab', rival: Breed = 'lab', size = 2) {
  const m = createMatch(
    41,
    Array.from({ length: size }, (_, i) => 'Pies ' + i),
  )
  m.tick = ticks(B.open)
  m.phase = 'game'
  for (const [i, p] of m.players.entries()) {
    p.ready = true
    p.hero = newHero(i, i ? rival : breed, 'thief', size)
  }
  return m
}
function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)
}
function reject(m: Match, c: Command, reason: Reason) {
  const before = structuredClone(m)
  assert.equal(command(m, 0, c), reason)
  assert.deepEqual(m, before)
}
const q = { type: 'skill', key: 'q' } as const
const w = { type: 'skill', key: 'w' } as const
const r = { type: 'skill', key: 'r' } as const

test('Zdolności wymagają otwartej bramy, poprawnego celu, poziomu i energii. Odmowa nic nie kosztuje', () => {
  const m = game(),
    a = m.players[0],
    h = a.hero
  h.pos = pos(0, 0)
  m.phase = 'prep'
  m.tick--
  reject(m, { ...w, to: pos(1, 0) }, 'closed')
  step(m)
  reject(m, q, 'target')
  reject(m, { ...q, target: 0 }, 'target')
  reject(m, { ...q, target: 410 }, 'target')
  reject(m, { ...q, target: 1, to: h.pos }, 'target')
  reject(m, { ...w, to: h.pos }, 'target')
  reject(m, r, 'level')
  const mine = spawn(m, 1, 'york', false, 0)
  mine.pos = pos(0, 0.5)
  reject(m, { ...q, target: mine.id }, 'target')
  const far = spawn(m, 0, 'york')
  reject(m, { ...q, target: far.id }, 'range')
  gainXp(m, 0, 499)
  reject(m, r, 'level')
  gainXp(m, 0, 1)
  reject(m, { ...r, to: h.pos }, 'target')
  h.energy = 49
  reject(m, r, 'energy')
  const bad = { v: VERSION, round: m.round, seq: 1, cmd: { ...w, to: pos(Infinity, 0) } }
  assert.equal(submit(m, 0, bad), 'malformed')
  assert.equal(a.seq, 0)
  h.energy = 50
  assert.equal(submit(m, 0, { ...bad, cmd: r }), null)
  assert.equal(submit(m, 0, { ...bad, cmd: r }), 'duplicate')
  assert.equal(h.energy, 0)
  assert.equal(h.readyAt.r, m.tick + ticks(45))
  reject(m, r, 'skill')
})

test('Ułamkowe przyrosty przy budzie odblokowują zdolność dokładnie w chwili zebrania 20 energii', () => {
  const m = game(),
    p = m.players[0]
  p.perks.push('fit')
  p.hero.energy = 13
  advance(m, ticks(0.5))
  assert.equal(p.hero.energy, 20)
  const d = spawn(m, 0, 'bulldog')
  d.pos = pos(-1, 11)
  assert.equal(command(m, 0, { ...q, target: d.id }), null)
  assert.equal(p.hero.energy, 0)
  d.hp = 1
  for (let i = 0; i < 10; i++) damage(m, d, 0.1, 0)
  assert.equal(d.hp, 0)
  assert.equal(p.xp, B.xp.defence)
})

test('Labrador łączy ugryzienie z pasywnym leczeniem tylko przy własnym dobiciu', () => {
  const m = game(),
    p = m.players[0],
    h = p.hero
  h.pos = pos(0, 5)
  h.hp = 100
  const puppy = spawn(m, 0, 'puppy')
  assert.equal(command(m, 0, { ...q, target: puppy.id }), null)
  assert.equal(h.hp, 130)
  assert.equal(p.xp, 10)
  assert.equal(h.energy, 80)
  assert.equal(h.readyAt.q, m.tick + ticks(6))
  assert.equal(puppy.hp, 0)
  damage(m, puppy, 100, 0, true)
  assert.equal(h.hp, 130)
  const towerKill = spawn(m, 0, 'puppy')
  damage(m, towerKill, 100, 0)
  assert.equal(h.hp, 130)
  assert.equal(p.xp, 20)
  advance(m, ticks(6) - 1)
  h.pos = pos(0, 5.25)
  const lab = spawn(m, 0, 'lab')
  reject(m, { ...q, target: lab.id }, 'skill')
  step(m)
  assert.equal(command(m, 0, { ...q, target: lab.id }), null)
  assert.equal(lab.hp, 90)
  assert.equal(h.hp, 150)
  matchSchema.parse(m)
})

test('Tarzanko przesuwa tylko wrogów na drodze, nie przekracza ścian i nie więzi psów', () => {
  const m = game(),
    a = m.players[0].hero,
    b = m.players[1].hero
  a.pos = pos(0, 0)
  b.pos = pos(0, -2)
  const incoming = spawn(m, 0, 'bulldog', false, 1),
    outgoing = spawn(m, 1, 'bulldog', false, 0)
  incoming.pos = pos(0.7, -1)
  outgoing.pos = pos(-0.2, -1)
  assert.equal(command(m, 0, { ...w, to: pos(0, -10) }), null)
  assert.deepEqual(a.pos, pos(0, -3))
  assert.deepEqual(b.pos, pos(0, -3))
  assert.deepEqual(incoming.pos, pos(0.7, -2))
  assert.deepEqual(outgoing.pos, pos(-0.2, -1))
  assert.equal(a.energy, 70)
  assert.equal(a.readyAt.w, m.tick + ticks(10))
  assert.ok(incoming.path.length)
  for (const n of [2, 3, 7, 10]) {
    const m = game('chi', 'lab', n),
      s = n - 1,
      h = m.players[s].hero
    const wall = at(s, 1, 9, n)
    assert.equal(command(m, s, { type: 'build', kind: 'water', at: wall }), null)
    h.pos = at(s, 1, 7, n)
    const d = spawn(m, s, 'bulldog')
    d.pos = at(s, 1, 8, n)
    assert.equal(command(m, s, { ...w, to: at(s, 1, 12, n) }), null)
    assert.ok(dist(h.pos, wall) >= 0.49 && dist(h.pos, wall) < 0.491)
    assert.ok(dist(d.pos, wall) >= 0.49)
    assert.ok(gardenRoute(m, s, d.pos)?.length)
    advance(m, ticks(10))
    assert.ok(!m.dogs.includes(d))
    matchSchema.parse(m)
  }
})

test('Lodówka daje pełne osiem sekund leczenia i sumuje bonusy względem bazy', () => {
  const m = game(),
    p = m.players[0],
    h = p.hero
  h.pos = pos(0, 0)
  gainXp(m, 0, 500)
  p.perks.push('zoom', 'teeth')
  h.hp = 100
  assert.equal(command(m, 0, r), null)
  const target = m.players[1].hero
  const attack = B.heroes.lab.attack + 5 * B.xp.attack
  near(basicAttack(m, 0, target), attack * 1.55)
  near(speed(m, p), 2.7 * 1.52)
  advance(m, ticks(8))
  near(h.hp, 180)
  near(basicAttack(m, 0, target), attack * 1.15)
  near(speed(m, p), 2.7 * 1.12)
  advance(m, ticks(1))
  near(h.hp, 180)
})

test('Chihuahua doskakuje na trzy pola. Napoleon działa tylko przeciw większemu maksimum HP', () => {
  const m = game('chi'),
    a = m.players[0].hero,
    b = m.players[1].hero
  a.pos = pos(0, 0)
  b.pos = pos(0, -3.01)
  reject(m, { ...q, target: 1 }, 'range')
  b.pos = pos(0, -3)
  assert.equal(command(m, 0, { ...q, target: 1 }), null)
  assert.deepEqual(a.pos, b.pos)
  assert.equal(b.hp, 210)
  const attack = B.heroes.chi.attack
  near(basicAttack(m, 0, b), attack * 1.2)
  near(basicAttack(m, 0, spawn(m, 0, 'puppy')), attack)
  near(basicAttack(m, 0, spawn(m, 0, 'bulldog')), attack * 1.2)
})

test('Darcie mordy ogłusza pobliskich wrogów. Husky skraca kontrolę o połowę, rekruci mają odporność', () => {
  const m = game('chi', 'husky'),
    a = m.players[0].hero,
    b = m.players[1].hero
  a.pos = pos(0, 5)
  reject(m, w, 'target')
  b.pos = pos(0, 3)
  const d = spawn(m, 0, 'puppy'),
    immune = spawn(m, 0, 'puppy')
  immune.immune = m.tick + ticks(1)
  const away = spawn(m, 0, 'puppy')
  away.pos = pos(0, 7.01)
  assert.equal(command(m, 0, w), null)
  assert.equal(a.energy, 70)
  assert.equal(b.stun, m.tick + ticks(0.5))
  assert.equal(d.stun, m.tick + ticks(1))
  assert.equal(d.immune, d.stun + ticks(3))
  assert.equal(immune.stun, 0)
  assert.equal(away.stun, 0)
  assert.equal(command(m, 1, w), 'stun')
  advance(m, ticks(0.5))
  assert.equal(command(m, 1, w), null)
})

test('Demon podwaja częstotliwość już od trwającej przerwy i traci niewykorzystaną osłonę po 6 s', () => {
  const m = game('chi'),
    h = m.players[0].hero
  gainXp(m, 0, 500)
  h.pos = pos(0, 0)
  h.attackAt = m.tick + ticks(1)
  assert.equal(command(m, 0, r), null)
  assert.equal(h.attackAt, m.tick + ticks(0.5))
  assert.equal(h.shield, 60)
  const hp = h.hp
  damage(m, h, 43, 1)
  assert.equal(h.hp, hp)
  assert.equal(h.shield, 17)
  const b = m.players[1].hero
  b.pos = pos(1, 0)
  b.attackAt = m.tick + ticks(20)
  advance(m, ticks(0.5))
  assert.equal(h.attacked, m.tick)
  assert.equal(h.attackAt, m.tick + ticks(0.5))
  b.pos = bed(1)
  advance(m, ticks(5.5))
  assert.equal(h.shield, 0)
  damage(m, h, 2, 1)
  assert.equal(h.hp, hp - 2)
  const other = game('chi')
  gainXp(other, 0, 500)
  const dog = other.players[0].hero
  assert.equal(command(other, 0, r), null)
  damage(other, dog, 65, 1)
  assert.equal(dog.shield, 0)
  assert.equal(dog.hp, dog.maxHp - 5)
})

test('Ałuuu obejmuje krawędź stożka 60° i 4 pola. Obrońca rasy husky odczuwa spowolnienie przez 1 s', () => {
  const m = game('husky', 'husky'),
    a = m.players[0].hero,
    b = m.players[1].hero
  a.pos = pos(0, 0)
  reject(m, { ...q, to: a.pos }, 'target')
  reject(m, { ...q, to: pos(1, 0) }, 'target')
  b.pos = pos(4, 0)
  const targets = [
    pos(2 * Math.sqrt(3), 2),
    pos(2 * Math.sqrt(3), -2),
    pos(2, 1.3),
    pos(4.01, 0),
    pos(-1, 0),
  ].map((p) => {
    const d = spawn(m, 0, 'bulldog', false, 1)
    d.pos = p
    return d
  })
  assert.equal(command(m, 0, { ...q, to: pos(1, 0) }), null)
  assert.equal(b.hp, b.maxHp - 35)
  assert.equal(b.slow, m.tick + ticks(1))
  near(speed(m, m.players[1]), 3.1 * 0.7)
  assert.deepEqual(
    targets.map((d) => d.maxHp - d.hp),
    [35, 35, 0, 0, 0],
  )
  assert.equal(targets[0].slow, m.tick + ticks(2))
  assert.equal(targets[0].slowFactor, 0.3)
  advance(m, ticks(1))
  near(speed(m, m.players[1]), 3.1)
})

test('Nie idę przerywa znakowanie, znosi obrażenia i powstrzymuje atak przez 2 s', () => {
  const m = game('husky'),
    a = m.players[0].hero,
    b = m.players[1].hero
  const tree = m.places[0]
  a.pos = { ...tree.pos }
  assert.equal(command(m, 0, { type: 'interact', target: tree.id }), null)
  advance(m, ticks(1))
  assert.equal(a.focus, ticks(1))
  assert.equal(command(m, 0, w), null)
  b.pos = { ...a.pos }
  damage(m, a, 50, 1)
  reject(m, { type: 'move', to: gate(0) }, 'stun')
  reject(m, { type: 'interact', target: tree.id }, 'stun')
  assert.equal(command(m, 1, { ...q, target: 0 }), 'target')
  advance(m, ticks(2) - 1)
  assert.equal(tree.owner, null)
  assert.equal(a.hp, a.maxHp)
  assert.equal(b.hp, b.maxHp)
  assert.deepEqual(a.pos, tree.pos)
  step(m)
  assert.equal(a.hp, a.maxHp - B.heroes.lab.attack)
  assert.equal(b.hp, b.maxHp - B.heroes.husky.attack)
})

test('Koncert osiedlowy dosięga bohaterów w dziesięciu ogrodach i tylko rekrutów atakujących rzucającego', () => {
  const m = game('husky', 'lab', 10)
  gainXp(m, 0, 500)
  const incoming = spawn(m, 0, 'york', false, 5),
    outgoing = spawn(m, 5, 'york', false, 0)
  const neutral = spawn(m, 0, 'puppy')
  m.players[9].hero.invulnerable = m.tick + ticks(2)
  assert.equal(command(m, 0, r), null)
  for (const player of m.players.slice(1, 9)) assert.equal(player.hero.stun, m.tick + ticks(1))
  assert.equal(m.players[9].hero.stun, 0)
  assert.equal(incoming.stun, m.tick + ticks(3))
  assert.equal(neutral.stun, m.tick + ticks(3))
  assert.equal(outgoing.stun, 0)
  assert.equal(m.effects.filter((f) => f.kind === 'howl').length, 9)
  matchSchema.parse(m)
})

test('Przy dystansie zaokrąglonym do zasięgu pościg kończy się atakiem. Jednoczesny cios nie daje przewagi pierwszemu', () => {
  const m = game(),
    [a, b] = m.players
  a.hero.pos = pos(0, 0)
  b.hero.pos = pos(1.5000000000000002, 0)
  for (const [s, p] of m.players.entries()) {
    p.hero.hp = B.heroes.lab.attack
    p.xp = 50
    assert.equal(command(m, s, { type: 'attack', target: 1 - s }), null)
  }
  step(m)
  assert.deepEqual(
    m.players.map((p) => [p.level, p.hero.hp, p.hero.rest]),
    [
      [2, 0, m.tick + ticks(8)],
      [2, 0, m.tick + ticks(8)],
    ],
  )
  assert.equal(command(m, 0, { type: 'build', at: pos(1, 8), kind: 'water' }), null)
  assert.equal(command(m, 1, { type: 'send', kind: 'puppy' }), null)
  reject(m, w, 'rest')
  advance(m, ticks(8))
  for (const [s, p] of m.players.entries()) {
    assert.deepEqual(p.hero.pos, bed(s))
    assert.equal(p.hero.hp, p.hero.maxHp)
    assert.equal(p.hero.energy, p.hero.energyMax)
  }
})

test('Wybrana fontanna działa po obrocie planszy, a licznik samouczka reaguje wyłącznie na drzewa', () => {
  const m = game('lab', 'chi', 7),
    h = m.players[0].hero
  h.bladder = 0
  reject(m, { type: 'interact', target: 'fountain', fountainSide: 8 }, 'target')
  reject(m, { type: 'interact', target: 'bowl', fountainSide: 2 }, 'target')
  assert.equal(command(m, 0, { type: 'interact', target: 'fountain', fountainSide: 3 }), null)
  advance(m, ticks(11))
  near(dist(h.pos, spout(3, 7)), 1)
  assert.equal(h.bladder, h.bladderMax)
  for (const kind of ['hydrant', 'tree']) {
    const place = m.places.find((o) => o.kind === kind)!
    h.pos = place.pos
    assert.equal(command(m, 0, { type: 'interact', target: place.id }), null)
    advance(m, ticks(2))
    assert.equal(place.owner, 0)
    assert.equal(m.players[0].marks, kind === 'tree' ? 1 : 0)
  }
})

test('Powrót do budy przerywa ruch lub cios. Rywalizacja o obiekt wstrzymuje pracę obojga', () => {
  const m = game(),
    a = m.players[0].hero,
    b = m.players[1].hero
  a.pos = pos(0, 0.8)
  b.pos = pos(0, -0.8)
  const statue = m.places.find((t) => t.kind === 'statue')!
  for (const s of [0, 1]) assert.equal(command(m, s, { type: 'interact', target: statue.id }), null)
  advance(m, ticks(3))
  assert.deepEqual([statue.owner, a.focus, b.focus], [null, 0, 0])
  command(m, 1, { type: 'move', to: bed(1) })
  advance(m, ticks(2))
  assert.equal(statue.owner, 0)
  const recall = { type: 'recall' } as const
  command(m, 0, recall)
  advance(m, ticks(2))
  damage(m, a, 1, 1)
  assert.equal(a.focus, 0)
  command(m, 0, recall)
  advance(m, ticks(1))
  command(m, 0, { type: 'move', to: pos(0, 2) })
  assert.equal(a.focus, 0)
  command(m, 0, recall)
  advance(m, ticks(3) - 1)
  assert.notDeepEqual(a.pos, bed(0))
  step(m)
  assert.deepEqual(a.pos, bed(0))
})
