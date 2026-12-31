import { packetSchema, type Match, type Side, type Reason, type Command } from '@friendly/protocol'
import { build, manage, choose } from './economy'
import { drop } from './defence'
import { order } from './movement'
import { skill } from './skills'
import { newHero, rematch, launch } from './match'
import { changeTeam, configure } from './teams'

export function submit(m: Match, s: Side, raw: unknown): Reason | null {
  const parsed = packetSchema.safeParse(raw)
  if (!parsed.success) return 'malformed'
  const { round, seq, cmd } = parsed.data
  if (m.round !== round) return 'round'
  const player = m.players[s]
  if (!player) return 'malformed'
  if (seq <= player.seq) return 'duplicate'
  const error = command(m, s, cmd)
  if (!error) player.seq = seq
  return error
}
export function command(m: Match, s: Side, cmd: Command): Reason | null {
  const p = m.players[s]
  if (!p || p.left) return 'away'
  if (cmd.type === 'restore' || cmd.type === 'fresh') return 'phase'
  if (cmd.type === 'rename') {
    if (m.phase !== 'select') return 'phase'
    p.name = cmd.name
    return null
  }
  if (cmd.type === 'format') return configure(m, s, cmd.lineup)
  if (cmd.type === 'team') return changeTeam(m, s, cmd.player, cmd.team)
  if (cmd.type === 'start') {
    if (m.phase !== 'select') return 'phase'
    if (s !== m.host) return 'host'
    if ((m.lineup.slots || m.players.length) < 2 || !m.players.every((x) => x.ready)) return 'wait'
    launch(m)
    return null
  }
  if (cmd.type === 'ready') {
    if (m.phase !== 'select' || p.ready) return 'phase'
    if (!m.traits.includes(cmd.trait)) return 'trait'
    p.hero = newHero(s, cmd.breed, cmd.trait, m.players.length)
    p.ready = true
    if (!m.lineup.slots && m.players.length === m.capacity && m.players.every((x) => x.ready)) launch(m)
    return null
  }
  if (cmd.type === 'rematch') {
    if (m.phase !== 'result' || p.rematch) return 'phase'
    if (m.players.filter((p) => !p.left).length < 2) return 'away'
    p.rematch = true
    if (m.players.every((x) => x.left || x.rematch)) rematch(m)
    return null
  }
  if (m.phase === 'select' || m.phase === 'countdown' || m.phase === 'result') return 'phase'
  if (p.outAt !== null) return 'eliminated'
  switch (cmd.type) {
    case 'build':
      return build(m, s, cmd.at, cmd.kind)
    case 'upgrade':
    case 'sell':
      return manage(m, s, cmd.id, cmd.type === 'upgrade')
    case 'drop':
      return drop(m, s)
    case 'perk':
      return choose(m, s, cmd.perk)
    case 'skill':
      return skill(m, s, cmd)
    default:
      return order(m, s, cmd)
  }
}
