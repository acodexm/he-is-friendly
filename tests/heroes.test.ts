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
  basicAttack,
  bed,
  command,
  createMatch,
  damage,
  dist,
  gainXp,
  lampFor,
  gate,
  newHero,
  pos,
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
  const far = m.players[1].hero
  reject(m, { ...q, target: far.id }, 'target')
  far.pos = pos(0, 6)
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
  p.hero.energy = 12
  advance(m, ticks(0.5))
  assert.equal(p.hero.energy, 20)
  const d = m.players[1].hero
  lampFor(m, 0).owner = 1
  d.pos = pos(-1, 11)
  assert.equal(command(m, 0, { ...q, target: d.id }), null)
  assert.equal(p.hero.energy, 0)
  d.hp = 1
  for (let i = 0; i < 10; i++) damage(m, d, 0.1, 0)
  assert.equal(d.hp, 0)
  assert.equal(p.xp, B.xp.hero)
})

test('Labrador łączy ugryzienie z pasywnym leczeniem tylko przy własnym dobiciu', () => {
  const m = game('lab', 'chi', 3),
    [a, b, c] = m.players.map((p) => p.hero)
  a.hp = 100
  a.pos = pos(0, 0)
  b.pos = pos(0.3, 1)
  b.hp = 40
  assert.equal(command(m, 0, { ...q, target: b.id }), null)
  assert.equal(b.hp, 0)
  assert.equal(a.hp, 130)
  assert.equal(m.players[0].xp, 50)
  damage(m, b, 100, 0, true)
  assert.equal(a.hp, 130)
  damage(m, c, 200, 0)
  assert.equal(m.players[0].level, 2)
  assert.equal(a.hp, 130 + B.xp.hp)
})
test('Przechodzące psy się nie gryzą. Jedno polecenie to jedno ugryzienie i krótki pościg', () => {
  const m = game(),
    [a, b] = m.players.map((p) => p.hero)
  a.pos = pos(1, 1)
  b.pos = pos(1, 2)
  advance(m, ticks(8))
  assert.equal(b.hp, b.maxHp)
  assert.equal(a.hp, a.maxHp)
  assert.equal(command(m, 0, { type: 'attack', target: 1 }), null)
  advance(m, ticks(8))
  assert.equal(b.hp, b.maxHp - 25)
  assert.equal(a.intent.type, 'idle')
  assert.equal(a.hp, a.maxHp)
  b.pos = pos(1, 5)
  reject(m, { type: 'attack', target: 1 }, 'range')
  b.pos = pos(1, 3.8)
  assert.equal(command(m, 0, { type: 'attack', target: 1 }), null)
  advance(m, ticks(1))
  assert.equal(b.hp, b.maxHp - 50)
  assert.ok(dist(a.pos, b.pos) <= B.combat.range + 1e-8)
})

test('Tarzanko odpycha tylko rywali na drodze. Płot i budowle zatrzymują psa, także przy doskoku', () => {
  const m = game('lab', 'lab', 3),
    [a, b, c] = m.players.map((p) => p.hero)
  a.pos = pos(0, 0)
  b.pos = pos(1, 0)
  c.pos = pos(1, 0.92)
  assert.equal(command(m, 0, { ...w, to: pos(5, 0) }), null)
  assert.deepEqual(a.pos, pos(3, 0))
  assert.deepEqual(b.pos, pos(2, 0))
  assert.deepEqual(c.pos, pos(1, 0.92))
  for (const size of [2, 6, 10]) {
    const f = game('lab', 'lab', size),
      h = f.players[0].hero
    h.pos = pos(1.55, 7.8)
    assert.equal(command(f, 0, { ...w, to: pos(1.55, 5) }), null)
    assert.ok(h.pos.y >= 7 - 1e-6)
    const z = game('chi', 'lab', size),
      [p, t] = z.players.map((o) => o.hero)
    p.pos = pos(0, 7.8)
    t.pos = pos(0, 6.8)
    reject(z, { type: 'attack', target: 1 }, 'target')
    reject(z, { ...q, target: 1 }, 'target')
    lampFor(z, 0).owner = 1
    t.pos = pos(0, 10.8)
    assert.equal(command(z, 0, { type: 'build', kind: 'ball', at: pos(0, 9) }), null)
    reject(z, { ...q, target: 1 }, 'blocked')
    z.players[0].hero = newHero(0, 'lab', 'thief', size)
    z.players[0].hero.pos = p.pos
    assert.equal(command(z, 0, { ...w, to: t.pos }), null)
    near(Math.round(z.players[0].hero.pos.y * 100) / 100, 9 - B.placement.clearance)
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
  near(basicAttack(m, 0, newHero(1, 'chi', 'thief')), attack)
})

test('Darcie mordy ogłusza pobliskich wrogów. Husky skraca kontrolę o połowę, po ataku jest czas na reakcję', () => {
  const m = game('chi', 'lab', 4)
  m.players[1].hero = newHero(1, 'husky', 'thief', 4)
  const [a, b, c, d] = m.players.map((p) => p.hero)
  a.pos = pos(0, 0)
  b.pos = pos(0, 1.9)
  c.pos = pos(0, -2)
  d.pos = pos(2.01, 0)
  assert.equal(command(m, 0, w), null)
  assert.equal(b.stun, m.tick + ticks(0.5))
  assert.equal(c.stun, m.tick + ticks(1))
  assert.equal(d.stun, 0)
  advance(m, ticks(1))
  a.readyAt.w = 0
  reject(m, w, 'target')
  advance(m, ticks(5))
  assert.equal(command(m, 0, w), null)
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
  assert.equal(command(m, 0, { type: 'attack', target: 1 }), null)
  advance(m, ticks(0.5))
  assert.equal(h.attacked, m.tick)
  assert.equal(h.attackAt, m.tick + ticks(B.combat.delay / 2))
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
  const m = game('husky', 'husky', 7),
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
  ].map((p, i) => {
    const d = (m.players[i + 2].hero = newHero(i + 2, 'lab', 'thief', 7))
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
  assert.equal(a.hp, a.maxHp)
  assert.equal(command(m, 0, { type: 'attack', target: 1 }), null)
  assert.equal(command(m, 1, { type: 'attack', target: 0 }), null)
  step(m)
  assert.equal(a.hp, a.maxHp - B.heroes.lab.attack)
  assert.equal(b.hp, b.maxHp - B.heroes.husky.attack)
})

test('Koncert osiedlowy dosięga bohaterów w dziesięciu ogrodach z wyjątkiem odpornych', () => {
  const m = game('husky', 'lab', 10)
  gainXp(m, 0, 500)
  m.players[9].hero.invulnerable = m.tick + ticks(2)
  assert.equal(command(m, 0, r), null)
  for (const player of m.players.slice(1, 9)) assert.equal(player.hero.stun, m.tick + ticks(1))
  assert.equal(m.players[9].hero.stun, 0)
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
  assert.equal(command(m, 1, { type: 'drop' }), 'rest')
  reject(m, w, 'rest')
  advance(m, ticks(8))
  for (const [s, p] of m.players.entries()) {
    assert.deepEqual(p.hero.pos, bed(s))
    assert.equal(p.hero.hp, p.hero.maxHp)
    assert.equal(p.hero.energy, p.hero.energyMax)
  }
})

test('Wybrana fontanna działa po obrocie planszy, a licznik oznaczeń uwzględnia wszystkie rodzaje punktów', () => {
  const m = game('lab', 'chi', 7),
    h = m.players[0].hero
  h.bladder = 0
  reject(m, { type: 'interact', target: 'fountain', fountainSide: 8 }, 'target')
  reject(m, { type: 'interact', target: 'bowl', fountainSide: 2 }, 'target')
  assert.equal(command(m, 0, { type: 'interact', target: 'fountain', fountainSide: 3 }), null)
  advance(m, ticks(11))
  near(dist(h.pos, spout(3, 7)), B.mark.range)
  assert.equal(h.bladder, h.bladderMax)
  for (const kind of ['hydrant', 'tree']) {
    const place = m.places.find((o) => o.kind === kind)!
    h.pos = place.pos
    assert.equal(command(m, 0, { type: 'interact', target: place.id }), null)
    advance(m, ticks(2))
    assert.equal(place.owner, 0)
    assert.equal(m.players[0].marks, kind === 'tree' ? 2 : 1)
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
  advance(m, ticks(1))
  damage(m, a, 1, 1)
  assert.equal(a.focus, ticks(1))
  command(m, 0, { type: 'move', to: pos(0, 2) })
  assert.equal(a.focus, 0)
  command(m, 0, recall)
  advance(m, ticks(B.combat.recall) - 1)
  assert.notDeepEqual(a.pos, bed(0))
  step(m)
  assert.deepEqual(a.pos, bed(0))
})
