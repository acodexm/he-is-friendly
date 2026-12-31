import test from 'node:test'
import assert from 'node:assert/strict'
import { PERKS, type Match, type Perk, type Player } from '@friendly/protocol'
import {
  B,
  PERK_INFO,
  advance,
  at,
  basicAttack,
  basicAttacks,
  bed,
  command,
  createMatch,
  damage,
  defenceStep,
  gainXp,
  gate,
  heal,
  losePatience,
  newHero,
  payInfo,
  restTime,
  lampFor,
  prankTime,
  spout,
  speed,
  step,
  ticks,
} from '@friendly/sim'

function game() {
  const m = createMatch(41)
  m.phase = 'game'
  m.tick = ticks(30)
  m.players[0].hero = newHero(0, 'lab', 'thief')
  return m
}

function grant(m: Match, k: Perk) {
  // Inject only an offer into this fixture. Every actual choice goes through
  // the same command path as a player, including the instant level-up effects.
  const [p] = m.players
  p.pending++
  p.choices = [k, ...PERKS.filter((other) => other !== k && !p.perks.includes(other)).slice(0, 2)]
  assert.equal(command(m, 0, { type: 'perk', perk: k }), null)
  assert.ok(p.perks.includes(k))
  assert.equal(p.pending, 0)
}

function near(value: number, expected: number) {
  assert.ok(Math.abs(value - expected) < 1e-8, value + ' ≠ ' + expected)
}

function payout(m: Match) {
  m.tick = ticks(40) - 1
  step(m)
  return m.players[0].coins - 200
}

type Verify = (m: Match, p: Player, activate: () => void) => void
const effects: Record<Perk, Verify> = {
  zoom(m, p, activate) {
    p.hero.pos = at(0, 0, 0)
    activate()
    assert.equal(command(m, 0, { type: 'move', to: gate(0) }), null)
    advance(m, ticks(1))
    near(p.hero.pos.y, 2.7 * 1.12)
    p.hero.trait = 'timid'
    p.hero.hp = 78
    near(speed(m, p), 2.7 * 1.12)
    p.hero.hp--
    near(speed(m, p), 2.7 * (1 + 0.12 + 0.35))
  },
  tank(_m, p, activate) {
    p.hero.bladder = 12
    activate()
    assert.equal(p.hero.bladderMax, 150)
    assert.equal(p.hero.bladder, 62)
  },
  energy(_m, p, activate) {
    p.hero.energy = 15
    activate()
    assert.equal(p.hero.energyMax, 130)
    assert.equal(p.hero.energy, 45)
  },
  skin(_m, p, activate) {
    p.hero.hp = 103
    activate()
    assert.equal(p.hero.maxHp, 300)
    assert.equal(p.hero.hp, 143)
  },
  teeth(m, p, activate) {
    p.hero = newHero(0, 'lab', 'aggressive')
    const target = m.players[1].hero
    assert.equal(p.hero.maxHp, 234)
    near(basicAttack(m, 0, target), B.heroes.lab.attack * 1.15)
    activate()
    near(basicAttack(m, 0, target), B.heroes.lab.attack * 1.3)
  },
  fetch(m, p, activate) {
    const d = m.players[1].hero
    d.pos = gate(0)
    p.hero.pos = at(0, 0, 5)
    assert.equal(command(m, 0, { type: 'attack', target: 1 }), null)
    basicAttacks(m)
    assert.equal(d.hp, d.maxHp)
    activate()
    basicAttacks(m)
    assert.equal(d.hp, d.maxHp - B.heroes.lab.attack)
  },
  fit(m, p, activate) {
    p.hero.pos = at(0, 0, 3)
    p.hero.energy = 0
    activate()
    advance(m, ticks(1))
    near(p.hero.energy, 8)
    p.hero.pos = bed(0)
    advance(m, ticks(1))
    near(p.hero.energy, 24)
  },
  nap(m, p, activate) {
    p.hero.trait = 'sleepy'
    assert.equal(restTime(p), ticks(6))
    activate()
    damage(m, p.hero, 500, 1)
    assert.equal(p.hero.rest, m.tick + ticks(4))
    advance(m, ticks(4) - 1)
    assert.equal(p.hero.hp, 0)
    step(m)
    assert.equal(p.hero.hp, p.hero.maxHp)
    assert.equal(p.hero.energy, p.hero.energyMax)
  },
  fastMark(m, p, activate) {
    const tree = m.places.find((o) => o.kind === 'tree')!
    p.hero.pos = tree.pos
    activate()
    assert.equal(command(m, 0, { type: 'interact', target: tree.id }), null)
    advance(m, ticks(B.perks.fastMark) - 1)
    assert.equal(tree.owner, null)
    step(m)
    assert.equal(tree.owner, 0)
    assert.equal(p.hero.bladder, 80)
    assert.equal(p.xp, 35)
  },
  portion(m, _p, activate) {
    activate()
    assert.equal(payout(m), 23)
  },
  green(m, _p, activate) {
    for (const item of m.places) if (item.kind === 'tree') item.owner = 0
    activate()
    assert.equal(payInfo(m, 0).territory.tree, 12)
    assert.equal(payout(m), 30)
  },
  plumber(m, _p, activate) {
    for (const item of m.places) if (item.kind === 'hydrant') item.owner = 0
    activate()
    assert.equal(payInfo(m, 0).territory.hydrant, 16)
    assert.equal(payout(m), 34)
  },
  handy(m, p, activate) {
    activate()
    assert.equal(command(m, 0, { type: 'build', kind: 'ball', at: at(0, 1, 10) }), null)
    assert.equal(p.coins, 140)
    const [tower] = m.towers
    assert.equal(command(m, 0, { type: 'upgrade', id: tower.id }), null)
    assert.equal(tower.spent, 120)
    assert.equal(command(m, 0, { type: 'sell', id: tower.id }), null)
    assert.equal(p.coins, 140)
  },
  sale(m, p, activate) {
    assert.equal(command(m, 0, { type: 'build', kind: 'ball', at: at(0, 1, 10) }), null)
    const [t] = m.towers
    activate()
    assert.equal(command(m, 1, { type: 'sell', id: t.id }), 'notYours')
    assert.equal(command(m, 0, { type: 'sell', id: t.id }), null)
    assert.equal(p.coins, 182)
    assert.equal(command(m, 0, { type: 'sell', id: t.id }), 'notYours')
    grant(m, 'handy')
    assert.equal(command(m, 0, { type: 'build', kind: 'water', at: at(0, 1, 10) }), null)
    const id = m.towers[0].id
    assert.equal(command(m, 0, { type: 'upgrade', id }), null)
    assert.equal(command(m, 0, { type: 'sell', id }), null)
    assert.equal(p.coins, 182 - 136 + 102)
  },
  slipper(m, _p, activate) {
    assert.equal(command(m, 0, { type: 'build', kind: 'granny', at: at(0, -1, 11) }), null)
    const d = m.players[1].hero
    d.pos = at(0, -1, 7.4)
    lampFor(m, 0).owner = 1
    defenceStep(m)
    assert.equal(d.hp, d.maxHp)
    activate()
    defenceStep(m)
    assert.equal(d.hp, d.maxHp - B.towers.granny.base)
  },
  wet(m, _p, activate) {
    assert.equal(command(m, 0, { type: 'build', kind: 'water', at: at(0, 1, 8) }), null)
    const d = m.players[1].hero
    d.pos = at(0, 0.2, 8.5)
    lampFor(m, 0).owner = 1
    activate()
    defenceStep(m)
    near(d.hp, d.maxHp - 11.7)
    assert.equal(command(m, 0, { type: 'upgrade', id: m.towers[0].id }), null)
    m.tick += ticks(3)
    defenceStep(m)
    near(d.hp, d.maxHp - 11.7 - 18.2)
  },
  freshBall(m, _p, activate) {
    assert.equal(command(m, 0, { type: 'build', kind: 'ball', at: at(0, 1, 10) }), null)
    m.players[1].hero.pos = at(0, 0.2, 9)
    lampFor(m, 0).owner = 1
    activate()
    defenceStep(m)
    assert.equal(m.towers[0].readyAt, m.tick + ticks(6))
  },
  sip(m, p, activate) {
    p.hero.bladder = 0
    p.hero.pos = spout(0)
    activate()
    assert.equal(command(m, 0, { type: 'interact', target: 'fountain' }), null)
    advance(m, ticks(B.perks.sip) - 1)
    assert.ok(p.hero.bladder < p.hero.bladderMax)
    step(m)
    assert.equal(p.hero.bladder, p.hero.bladderMax)
  },
  nimble(m, p, activate) {
    const other = m.players[1]
    activate()
    for (const kind of ['dig', 'bark', 'sausage'] as const) {
      assert.equal(prankTime(p, kind), ticks(0.7 * B.pranks[kind].time))
      assert.equal(prankTime(other, kind), ticks(B.pranks[kind].time))
    }
  },
  lastBite(m, p, activate) {
    activate()
    losePatience(m, 0, 79)
    assert.equal(p.patience, 21)
    assert.equal(p.biteUsed, false)
    losePatience(m, 0, 1)
    assert.equal(p.patience, 30)
    assert.equal(p.biteUsed, true)
    losePatience(m, 0, 11)
    assert.equal(p.patience, 19)
    const lethal = game()
    grant(lethal, 'lastBite')
    losePatience(lethal, 0, 100)
    assert.equal(lethal.players[0].patience, 0)
    assert.equal(lethal.players[0].biteUsed, false)
  },
}
for (const perk of PERKS)
  test('Efekt bonusu „' + PERK_INFO[perk][0] + '”', () => {
    const m = game()
    effects[perk](m, m.players[0], () => grant(m, perk))
  })

test('Łakomczuch zwiększa leczenie, Maminsynek zyskuje atak wyłącznie w ogrodzie', () => {
  const m = game(),
    [p, rival] = m.players
  p.hero.trait = 'foodie'
  p.hero.hp = 200
  heal(p.hero, 20)
  assert.equal(p.hero.hp, 225)
  heal(p.hero, 100)
  assert.equal(p.hero.hp, 260)
  p.hero.trait = 'homebody'
  assert.equal(basicAttack(m, 0, rival.hero), B.heroes.lab.attack * 1.25)
  p.hero.pos = at(0, 0, 6)
  assert.equal(basicAttack(m, 0, rival.hero), B.heroes.lab.attack)
})

test('Awans zachowuje nadwyżkę i ofertę. Czternaście decyzji bez duplikatów, żadnego poziomu 16', () => {
  const m = game(),
    [p, rival] = m.players
  gainXp(m, 0, 115)
  assert.equal(p.level, 2)
  assert.equal(p.xp, 15)
  assert.equal(p.hero.maxHp, 268)
  assert.equal(p.hero.hp, 268)
  assert.equal(basicAttack(m, 0, rival.hero), B.heroes.lab.attack + 2)
  const offered = p.choices.slice()
  gainXp(m, 0, 390)
  assert.deepEqual(p.choices, offered)
  assert.equal(p.level, 6)
  assert.equal(p.xp, 5)
  assert.equal(p.pending, 5)
  const forged = PERKS.find((k) => !p.choices.includes(k))!
  assert.equal(command(m, 0, { type: 'perk', perk: forged }), 'perk')
  assert.deepEqual(p.choices, offered)
  gainXp(m, 0, 5000)
  assert.equal(p.level, 15)
  assert.equal(p.xp, 0)
  assert.equal(p.pending, 14)
  assert.equal(p.hero.maxHp, 372)
  assert.equal(basicAttack(m, 0, rival.hero), B.heroes.lab.attack + 14 * 2)
  assert.deepEqual(p.choices, offered)
  while (p.pending) {
    assert.equal(p.choices.length, 3)
    assert.equal(new Set(p.choices).size, 3)
    assert.ok(p.choices.every((k) => !p.perks.includes(k)))
    const perk = p.choices[0]
    assert.equal(command(m, 0, { type: 'perk', perk }), null)
    assert.equal(command(m, 0, { type: 'perk', perk }), 'perk')
  }
  assert.equal(p.perks.length, 14)
  assert.equal(new Set(p.perks).size, 14)
  assert.deepEqual(p.choices, [])
  gainXp(m, 0, 100)
  assert.equal(p.level, 15)
  assert.equal(p.pending, 0)
})

test('Zdobycie Twardej skóry lub awans podczas odpoczynku nie ożywia bohatera przed czasem', () => {
  const m = game(),
    [p] = m.players
  damage(m, p.hero, 500, 1)
  gainXp(m, 0, 100)
  p.choices = ['skin', 'teeth', 'fetch']
  assert.equal(command(m, 0, { type: 'perk', perk: 'skin' }), null)
  assert.equal(p.hero.hp, 0)
  assert.equal(p.hero.maxHp, 308)
  assert.equal(command(m, 0, { type: 'drop' }), 'rest')
  assert.equal(command(m, 0, { type: 'build', kind: 'ball', at: at(0, 0, 8) }), null)
  advance(m, ticks(8))
  assert.equal(p.hero.hp, 308)
})
