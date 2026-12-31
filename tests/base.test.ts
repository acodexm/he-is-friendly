import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  B,
  advance,
  at,
  command,
  damage,
  gainXp,
  gate,
  lampFor,
  local,
  payInfo,
  pos,
  step,
  submit,
  ticks,
} from '@friendly/sim'
import { matchSchema, VERSION, SIDES } from '@friendly/protocol'
import { complete, game, play } from './fixtures/match'

test('Od otwarcia parku do remisu nie pojawiają się żadne dodatkowe psy. Powtórka jest identyczna', () => {
  function replay() {
    const m = game(2, 57)
    assert.equal(m.tick, 0)
    assert.equal(m.phase, 'game')
    for (const s of SIDES) {
      play(m, s, { type: 'build', at: at(s, 0, 9), kind: 'water' })
      play(m, s, { type: 'move', to: gate(s) })
      assert.equal(lampFor(m, s).owner, s)
    }
    assert.deepEqual(
      m.players[0].hero.path,
      m.players[1].hero.path.map((p) => local(1, p)),
    )
    for (let i = 0; i < ticks(B.limit); i++) {
      step(m)
      assert.equal('dogs' in m, false)
      assert.equal(m.players.length, 2)
    }
    assert.equal(m.phase, 'result')
    assert.deepEqual(m.result, { winner: null, reason: 'time' })
    for (const p of m.players) {
      assert.equal(p.patience, 100)
      assert.equal(p.hero.hp, p.hero.maxHp)
    }
    return matchSchema.parse(m)
  }
  assert.deepEqual(replay(), replay())
})

test('Serwer odrzuca zlecenia z dawnej wersji, fałszywe współrzędne, podwójny zakup i cudzą rundę', () => {
  const m = game(),
    p = m.players[0]
  const header = { v: VERSION, round: 1, seq: 1 }
  for (const cmd of [
    { type: 'send', kind: 'puppy' },
    { type: 'drop', at: gate(0) },
    { type: 'steer', direction: pos(NaN, 1) },
    { type: 'move', to: pos(17, 0) },
  ]) {
    assert.equal(submit(m, 0, { ...header, cmd }), 'malformed')
  }
  const packet = { ...header, cmd: { type: 'build', at: at(0, 1.12, 10.22), kind: 'water' } }
  assert.equal(submit(m, 0, { ...packet, v: 3 }), 'malformed')
  assert.equal(submit(m, 0, { ...packet, round: 2 }), 'round')
  assert.equal(p.seq, 0)
  assert.equal(submit(m, 0, packet), null)
  assert.equal(submit(m, 0, packet), 'duplicate')
  assert.equal(p.coins, 120)
  advance(m, ticks(10) - 1)
  assert.equal(p.coins, 120)
  step(m)
  assert.equal(p.coins, 138)
  assert.equal(m.towers.length, 1)
  assert.deepEqual(m.towers[0].pos, packet.cmd.at)
})

test('Własny ruch przerywa znakowanie za darmo, pojedynczy cios nie zeruje paska, dochód dostaje aktualny właściciel', () => {
  const m = game(),
    [a, b] = m.players
  const fire = m.places.find((o) => o.kind === 'hydrant')!
  a.hero.pos = { ...fire.pos }
  const mark = { type: 'interact', target: fire.id } as const
  play(m, 0, mark)
  advance(m, 20)
  damage(m, a.hero, 10, 1, true)
  assert.equal(a.hero.focus, 20)
  play(m, 0, { type: 'move', to: gate(0) })
  assert.equal(a.hero.focus, 0)
  assert.equal(a.hero.bladder, 100)
  play(m, 0, mark)
  advance(m, ticks(B.mark.time) - 1)
  assert.equal(fire.owner, null)
  step(m)
  assert.equal(fire.owner, 0)
  assert.equal(a.hero.bladder, 80)
  assert.equal(a.xp, 35)
  assert.equal(command(m, 0, mark), 'mine')
  assert.equal(payInfo(m, 0).total, 23)
  b.hero.pos = { ...fire.pos }
  b.hero.bladder = 0
  assert.equal(command(m, 1, mark), 'empty')
  b.hero.bladder = 20
  complete(m, 1, mark)
  assert.equal(fire.owner, 1)
  assert.equal(payInfo(m, 0).total, 18)
  assert.equal(payInfo(m, 1).total, 23)
  complete(m, 0, mark)
  assert.equal(a.xp, 35)
  advance(m, ticks(30))
  complete(m, 1, mark)
  assert.equal(b.xp, 70)
})

test('Woda w misce i przy fontannie odnawia cały zapas. Picie nie przerywa się od trafienia', () => {
  const m = game(),
    h = m.players[0].hero
  h.bladder = 0
  play(m, 0, { type: 'interact', target: 'bowl' })
  advance(m, ticks(1))
  assert.ok(h.focus > 0)
  damage(m, h, 5, 1, true)
  advance(m, ticks(1))
  assert.equal(h.bladder, h.bladderMax)
  h.bladder = 0
  complete(m, 0, { type: 'interact', target: 'fountain' })
  assert.equal(h.bladder, h.bladderMax)
  assert.equal(command(m, 0, { type: 'interact', target: 'fountain', fountainSide: 2 }), 'target')
})

test('Wszystkie dłuższe akcje przyspieszają wraz z poziomem do bezpiecznego minimum', () => {
  const m = game()
  const durations: number[] = []
  for (let i = 1; i <= B.xp.max; i++) {
    if (i > 1) gainXp(m, 0, 100)
    const start = m.tick
    complete(m, 0, { type: 'recall' })
    durations.push(m.tick - start)
  }
  assert.equal(durations[0], ticks(B.combat.recall))
  assert.ok(durations[1] < durations[0])
  assert.equal(durations.at(-1), ticks(0.65 * B.combat.recall))
  assert.ok(durations.every((d, i) => !i || d <= durations[i - 1]))
})
