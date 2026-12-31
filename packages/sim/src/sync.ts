import {
  VERSION,
  type Change,
  type Delta,
  type Frame,
  type Match,
  type Side,
  type Packet,
} from '@friendly/protocol'
import { submit } from './commands'
import { advance } from './engine'

// Between authoritative snapshots only accepted orders and the clock are
// needed. No Date, DOM, timers or client-generated simulation state here.
export interface Journal {
  rev: number
  changes: Change[]
}
export function journal(): Journal {
  return { rev: 0, changes: [] }
}
export function invalidate(j: Journal) {
  j.changes = []
  j.rev++
}
export function record(j: Journal, m: Match, side: Side, packet: Packet) {
  j.rev++
  j.changes.push({ tick: m.tick, side, packet })
  if (j.changes.length > 128) j.changes.shift()
}
export function delta(m: Match, j: Journal, rev: number, connected: boolean[]): Delta | null {
  const count = j.rev - rev
  if (count < 0 || count > j.changes.length || m.phase === 'result' || m.phase === 'select') return null
  return {
    v: VERSION,
    round: m.round,
    tick: m.tick,
    rev: j.rev,
    changes: count ? j.changes.slice(-count) : [],
    connected,
  }
}
export function replay(frame: Frame, d: Delta) {
  const m = frame.match
  if (
    m.round !== d.round ||
    frame.rev + d.changes.length !== d.rev ||
    d.tick < m.tick ||
    d.tick - m.tick > 1200 ||
    d.connected.length !== m.players.length
  )
    return false
  for (const c of d.changes) {
    if (c.tick < m.tick || c.tick > d.tick) return false
    advance(m, c.tick - m.tick)
    if (submit(m, c.side, c.packet)) return false
  }
  advance(m, d.tick - m.tick)
  frame.rev = d.rev
  frame.connected = d.connected
  return m.tick === d.tick
}
