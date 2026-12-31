import {
  packetSchema,
  type Match,
  type Side,
  type Reason,
  type Command,
  SIDES,
} from '@friendly/protocol'
import { B, HZ, ticks } from './config'
import { accessible, moveAlong } from './map'
import { newHero, rematch } from './match'
export * from './config'
export * from './map'
export * from './match'

export function submit(m: Match, s: Side, raw: unknown): Reason | null {
  const parsed = packetSchema.safeParse(raw)
  if (!parsed.success) return 'malformed'
  const { round, seq, cmd } = parsed.data
  if (m.round !== round) return 'round'
  const player = m.players[s]
  if (seq <= player.seq) return 'duplicate'
  const error = command(m, s, cmd)
  if (!error) player.seq = seq
  return error
}
export function command(m: Match, s: Side, cmd: Command): Reason | null {
  const p = m.players[s],
    h = p.hero
  if (cmd.type === 'ready') {
    if (m.phase !== 'select' || p.ready) return 'phase'
    if (!m.traits.includes(cmd.trait)) return 'trait'
    p.hero = newHero(s, cmd.breed, cmd.trait)
    p.ready = true
    if (m.players.every((x) => x.ready)) m.phase = 'countdown'
    return null
  }
  if (cmd.type === 'rematch') {
    if (m.phase !== 'result' || p.rematch) return 'phase'
    p.rematch = true
    if (m.players.every((x) => x.rematch)) rematch(m)
    return null
  }
  if (m.phase === 'select' || m.phase === 'countdown' || m.phase === 'result') return 'phase'
  if (cmd.type === 'move') {
    if (!accessible(m, s, cmd.to)) return m.phase === 'prep' ? 'closed' : 'enemyYard'
    h.path = [cmd.to]
    h.intent = cmd
    h.focus = 0
    return null
  }
  return 'phase'
}
export function step(m: Match) {
  if (m.phase === 'select' || m.phase === 'result') return
  ++m.tick
  if (m.tick < 0) return
  if (m.tick === 0) m.phase = 'prep'
  if (m.tick === ticks(B.open)) m.phase = 'game'
  for (const s of SIDES) {
    const h = m.players[s].hero
    h.pos = moveAlong(h.pos, h.path, B.heroes[h.breed].speed / HZ)
  }
}
