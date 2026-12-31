import assert from 'node:assert/strict'
import { type Breed, type Command, type Match } from '@friendly/protocol'
import { B, advance, command, createMatch, step, ticks } from '@friendly/sim'

export function play(m: Match, s: number, cmd: Command) {
  assert.equal(command(m, s, cmd), null, JSON.stringify({ s, tick: m.tick, cmd }))
}
export function game(n = 2, seed = 8, breed: Breed = 'lab') {
  const m = createMatch(
    seed,
    Array.from({ length: n }, (_, i) => 'Pies ' + i),
  )
  for (const [s] of m.players.entries())
    play(m, s, { type: 'ready', breed, trait: m.traits.find((t) => t !== 'aggressive')! })
  return advance(m, ticks(B.countdown))
}
export function complete(m: Match, s: number, cmd: Command, seconds = 15) {
  play(m, s, cmd)
  const h = m.players[s].hero
  for (let i = 0; i < ticks(seconds) && h.intent.type !== 'idle'; i++) step(m)
  assert.equal(h.intent.type, 'idle', JSON.stringify({ s, tick: m.tick, cmd, pos: h.pos }))
}
