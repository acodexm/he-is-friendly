import test from 'node:test'
import assert from 'node:assert/strict'
import { BREEDS, MAX_PLAYERS, SIDES, matchSchema, type Breed } from '@friendly/protocol'
import {
  B,
  advance,
  at,
  command,
  createMatch,
  dist,
  gainXp,
  gate,
  spawn,
  step,
  ticks,
} from '@friendly/sim'
import { bot } from '../packages/sim/src/bot'

function ready(breed: Breed = 'lab', side = 0) {
  const m = createMatch(41)
  for (const s of SIDES)
    assert.equal(
      command(m, s, { type: 'ready', breed: s === side ? breed : 'lab', trait: m.traits[0] }),
      null,
    )
  return m
}

test('Przygotowanie bota i pierwszy atak dają się rozliczyć co do smaczka z obu stron', () => {
  for (const s of SIDES) {
    const m = ready('lab', s)
    const p = m.players[s]
    p.bot = true
    advance(m, ticks(B.countdown + B.open) - 1)
    assert.equal(m.dogs.length, 0)
    assert.equal(p.income, 0)
    assert.equal(m.towers.length, 1)
    assert.equal(m.towers[0].kind, 'water')
    assert.equal(p.coins, B.start.coins - B.towers.water.cost)
    assert.ok(dist(p.hero.pos, gate(s)) < 0.01)
    step(m)
    assert.equal(m.dogs[0].sender, s)
    assert.equal(m.dogs[0].defender, 1 - s)
    assert.equal(m.dogs[0].kind, 'puppy')
    assert.equal(p.coins, B.start.coins - B.towers.water.cost - B.recruits.puppy.cost)
    advance(m, ticks(5))
    assert.equal(p.coins, 0)
    assert.equal(p.earned, 0)
    assert.equal(p.income, m.dogs.length * B.recruits.puppy.income)
    assert.equal(m.dogs.length * B.recruits.puppy.cost + m.towers[0].spent, B.start.coins)
    assert.ok(m.places.some((place) => place.owner === s))
  }
})

test('Bot wybiera legalny cel, płaci za każdą zdolność i przestrzega progów poziomu', () => {
  for (const breed of BREEDS) {
    const m = advance(ready(breed), ticks(B.countdown + B.open))
    const p = m.players[0],
      h = p.hero
    h.pos = at(0, 0, 0)
    m.players[1].hero.pos = at(0, 0, 1)
    bot(m, 0)
    assert.equal(h.readyAt.q, m.tick + ticks(B.skills.q.cooldown))
    assert.equal(h.readyAt.r, 0)
    assert.equal(h.energy, B.start.energy - B.skills.q.energy)
    const w = advance(ready(breed), ticks(B.countdown + B.open))
    const hero = w.players[0].hero
    hero.pos = at(0, 0, 9)
    hero.readyAt.q = w.tick + ticks(B.skills.q.cooldown)
    if (breed === 'husky') {
      w.players[1].hero.pos = at(0, 0, 6)
      w.players[1].hero.ultimate = w.tick + ticks(B.heroes.lab.rTime)
    } else spawn(w, 0, 'bulldog')
    bot(w, 0)
    assert.equal(hero.readyAt.w, w.tick + ticks(B.skills.w.cooldown))
    assert.equal(hero.energy, B.start.energy - B.skills.w.energy)
    const r = advance(ready(breed), ticks(B.countdown + B.open))
    const champion = r.players[0].hero
    champion.pos = at(0, 0, 8)
    gainXp(r, 0, B.xp.level * (B.xp.ultimate - 1))
    spawn(r, 0, 'bulldog')
    spawn(r, 0, 'lab')
    bot(r, 0)
    assert.equal(champion.readyAt.r, r.tick + ticks(B.skills.r.cooldown))
    assert.equal(champion.energy, champion.energyMax - B.skills.r.energy)
    assert.equal(r.players[0].perks.length, 1)
    assert.equal(r.players[0].pending, B.xp.ultimate - 2)
  }
})

test('Bot wybiera źródło wody przy niskim zapasie i nie przerywa własnego skupienia', () => {
  const m = advance(ready(), ticks(B.countdown + B.open))
  const h = m.players[0].hero
  h.bladder = 0
  bot(m, 0)
  assert.deepEqual(h.intent, { type: 'drink', target: 'bowl' })
  advance(m, ticks(2))
  assert.ok(h.focus > 0)
  const focus = h.focus
  bot(m, 0)
  assert.equal(h.focus, focus)
  advance(m, ticks(2))
  assert.equal(h.bladder, h.bladderMax)
  h.pos = at(0, 0, 3)
  h.hp = 1
  bot(m, 0)
  assert.deepEqual(h.intent, { type: 'recall' })
})

test('Po zajęciu parku ranny bot leczy się zamiast czekać bezczynnie przy bramie', () => {
  const m = advance(ready(), ticks(B.countdown + B.open))
  for (const place of m.places) place.owner = 0
  const p = m.players[0]
  p.hero.hp = p.hero.maxHp / 2
  p.hero.pos = gate(0)
  bot(m, 0)
  assert.deepEqual(p.hero.intent, { type: 'recall' })
})

test('Każdy z dziesięciu botów wybiera żywego rywala i buduje na swojej działce', () => {
  const names = Array.from({ length: MAX_PLAYERS }, (_, i) => 'Pies ' + (i + 1))
  const m = createMatch(
    73,
    names,
    names.map(() => true),
  )
  advance(m, ticks(B.countdown + B.open))
  assert.equal(m.players.length, MAX_PLAYERS)
  assert.equal(m.towers.length, MAX_PLAYERS)
  assert.equal(m.dogs.length, MAX_PLAYERS)
  assert.equal(new Set(m.dogs.map((d) => d.defender)).size, MAX_PLAYERS)
  for (const d of m.dogs) assert.notEqual(d.sender, d.defender)
  matchSchema.parse(m)
})

test('Odtworzenie zapisu AI po rozpoczęciu wydarzeń daje dokładnie ten sam wynik', () => {
  const m = createMatch(18, ['Luna', 'Nuka'], [true, true])
  advance(m, ticks(B.countdown + B.events.each + 5))
  assert.ok(m.park)
  const restored = matchSchema.parse(JSON.parse(JSON.stringify(m)))
  advance(m, ticks(B.limit))
  advance(restored, ticks(B.limit))
  assert.ok(m.result)
  assert.deepEqual(restored, m)
  for (const p of m.players) {
    assert.ok(p.level > B.xp.ultimate)
    assert.ok(p.coins >= 0 && p.marks > 0 && p.perks.length > 0)
    assert.ok(m.towers.some((t) => t.side === p.hero.id && t.up))
  }
})
