import { type Match } from '@friendly/protocol'
import { B, ticks } from './config'
import { finish, eliminate } from './match'
import { active } from './map'
import { survivingTeams } from './teams'
import { defenceStep } from './defence'
import { earn, payInfo } from './economy'
import { basicAttacks, regen } from './combat'
import { focusStep, moveHeroes, checkGates } from './movement'
import { bot } from './bot'
import { bossStep, collectFood, parkClock, settleBoss } from './park'

export function step(m: Match) {
  if (m.phase === 'select' || m.phase === 'result') return
  settleBoss(m)
  m.tick++
  if (m.tick < 0) return
  if (m.tick === 0) m.phase = 'prep'
  if (m.tick === ticks(B.open)) m.phase = 'game'
  if (m.tick === ticks(B.extra)) m.phase = 'extra'
  if (m.effects.length) m.effects = m.effects.filter((f) => m.tick - f.tick < ticks(1.6))
  if (m.phase !== 'prep') parkClock(m)
  for (const s of active(m)) regen(m, s)
  for (const s of active(m)) if (m.players[s].bot) bot(m, s)
  moveHeroes(m)
  if (m.phase !== 'prep') {
    collectFood(m)
    basicAttacks(m)
    settleBoss(m)
    bossStep(m)
    defenceStep(m)
  }
  focusStep(m)
  if (m.tick > ticks(B.open) && m.tick % ticks(B.payout) === 0) {
    for (const s of active(m)) earn(m.players[s], payInfo(m, s).total)
  }
  for (const p of m.players) if (p.patience <= 0) eliminate(m, p.hero.id)
  checkGates(m)
  if (survivingTeams(m) <= 1) finish(m, 'patience')
  else if (m.tick >= ticks(B.limit)) finish(m, 'time')
}
export function advance(m: Match, count: number) {
  for (let i = 0; i < count && m.phase !== 'result'; i++) step(m)
  return m
}
