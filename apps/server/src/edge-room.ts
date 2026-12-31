import {
  VERSION,
  packetSchema,
  type Frame,
  type SiteRequest,
  type SiteResponse,
  type Match,
  type Reason,
} from '@friendly/protocol'
import {
  admit,
  advance,
  createMatch,
  delta,
  HZ,
  invalidate,
  journal,
  record,
  submit,
  withdraw,
  type Journal,
} from '@friendly/sim'

export interface Seat {
  hash: string
  seen: number
  window: number
  messages: number
  connected: boolean
  released?: boolean
  joined: number
}
export interface StoredRoom {
  game: Match
  seats: Seat[]
  clock: number
  log: Journal
  asleep: boolean
  waiting: boolean
  saved: { game: Match; hashes: string[] } | null
}
export class PublicError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code)
  }
}
export const seat = (hash: string, now: number): Seat => ({
  hash,
  seen: now,
  window: now,
  messages: 0,
  connected: true,
  joined: now,
})
export const GRACE = 30_000
const LOST = 4200
export function newRoom(seed: number, name: string, cap: number, hash: string, now: number): StoredRoom {
  return {
    game: createMatch(seed, [name], [], 1, cap),
    seats: [seat(hash, now)],
    clock: now,
    log: journal(),
    asleep: false,
    waiting: false,
    saved: null,
  }
}
function advanceTo(r: StoredRoom, now: number) {
  const elapsed = Math.max(0, now - r.clock)
  if (r.asleep || r.waiting || r.game.phase === 'select' || r.game.phase === 'result') {
    r.clock = Math.max(r.clock, now)
    return
  }
  const steps = Math.floor((elapsed * HZ) / 1000)
  advance(r.game, steps)
  r.clock += (steps * 1000) / HZ
}
function elect(r: StoredRoom, prefer?: string) {
  const keys = r.seats.filter((s) => s.connected).sort((a, b) => a.joined - b.joined)
  const selected = keys.find((s) => s.hash === prefer) ?? keys[0]
  if (!selected) {
    r.asleep = true
    r.waiting = false
  } else {
    r.asleep = false
    r.game.host = r.seats.indexOf(selected)
  }
  invalidate(r.log)
}
export function archive(r: StoredRoom) {
  for (const s of r.seats) s.connected = false
  elect(r)
}
function lobby(r: StoredRoom, members: Seat[], names: string[], now: number) {
  const m = r.game
  // This seed is used only for the next game. Re-entering a saved one restores
  // the old RNG state, pending choices, effects, and the original tick.
  const seed = (Math.imul(m.seed, 1664525) + 1013904223) >>> 0
  r.game = createMatch(seed, names, [], m.round + 1, m.capacity)
  r.seats = members
  r.clock = now
  r.waiting = false
  elect(r)
}
function resumeIfReady(r: StoredRoom, now: number) {
  if (!r.waiting) return
  const live = r.seats.filter((s, i) => s.connected && r.game.players[i].outAt === null)
  // Bot-filled rooms can be played by one person, even while spectating.
  if (!r.game.players.some((p) => p.bot) && live.length < 2) return
  r.waiting = false
  r.clock = now
  for (const s of r.seats) if (!s.connected) s.seen = now
  invalidate(r.log)
}
export function enter(r: StoredRoom, hash: string, name: string, now: number) {
  const existing = r.seats.findIndex((s) => s.hash === hash)
  if (r.asleep) {
    if (!r.saved && r.game.phase !== 'select') {
      r.saved = { game: r.game, hashes: r.seats.map((s) => s.hash) }
    }
    const i = r.saved?.hashes.indexOf(hash) ?? -1
    const previous =
      i >= 0 ? r.saved!.game.players[i].name : existing >= 0 ? r.game.players[existing].name : name
    lobby(r, [seat(hash, now)], [previous], now)
    return 0
  }
  if (existing >= 0) {
    const me = r.seats[existing]
    if (me.connected) throw new PublicError(409, 'already')
    r.seats[existing] = seat(hash, now)
    invalidate(r.log)
    resumeIfReady(r, now)
    return existing
  }
  if (r.saved && !r.saved.hashes.includes(hash)) throw new PublicError(409, 'deciding')
  if (r.game.phase !== 'select') throw new PublicError(409, 'started')
  if (!admit(r.game, name)) throw new PublicError(409, 'full')
  r.seats.push(seat(hash, now))
  invalidate(r.log)
  return r.seats.length - 1
}
function remove(r: StoredRoom, index: number) {
  const preferred = r.seats[r.game.host]?.hash
  const staying = r.seats.filter((_, s) => s !== index && !r.game.players[s].left)
  withdraw(r.game, index)
  if (r.game.phase === 'select') r.seats = staying
  else r.seats[index].hash = ''
  elect(r, preferred)
}
export function leave(r: StoredRoom, index: number, now: number, voluntary = true) {
  const s = r.seats[index]
  if (!s) return
  if (!s.connected) {
    if (voluntary) s.released = true
    return
  }
  s.connected = false
  if (voluntary) {
    s.seen = now
    s.released = true
  }
  // In a running match, keep a departing dog for 30 s. If everyone leaves
  // during this window, sleep the room instead of awarding a spurious forfeit.
  elect(r)
  if (!r.asleep && voluntary && r.game.phase === 'select') remove(r, index)
}
export function expire(r: StoredRoom, now: number, heartbeats = true) {
  if (r.asleep) return false
  let changed = false
  // A sleeping browser cannot stop other players' clocks. Settle each
  // disconnection and forfeit at its deadline before catching up.
  for (;;) {
    let at = Infinity,
      index = -1
    for (const [i, s] of r.seats.entries()) {
      if (!s.hash || (s.connected && !heartbeats) || (!s.connected && r.waiting)) continue
      const deadline = s.seen + (s.connected ? LOST : GRACE)
      if (deadline <= now && deadline < at) {
        at = deadline
        index = i
      }
    }
    if (index < 0) break
    advanceTo(r, at)
    if (r.seats[index].connected) leave(r, index, at, false)
    else remove(r, index)
    changed = true
    if (r.asleep) break
  }
  if (!r.asleep) advanceTo(r, now)
  return changed
}
function decide(r: StoredRoom, hash: string, fresh: boolean, now: number): Reason | null {
  if (!r.saved && !r.waiting) return 'phase'
  if (r.seats[r.game.host]?.hash !== hash) return 'host'
  const connected = r.seats.filter((s) => s.connected)
  if (fresh) {
    const names = connected.map((s) => r.game.players[r.seats.indexOf(s)].name)
    r.saved = null
    lobby(r, connected, names, now)
    return null
  }
  if (!r.saved || !connected.every((s) => r.saved!.hashes.includes(s.hash))) return 'away'
  const previous = r.saved
  r.game = previous.game
  r.seats = previous.hashes.map(
    (h) => connected.find((s) => s.hash === h) ?? { ...seat(h, now), connected: false },
  )
  r.saved = null
  r.waiting = r.game.phase !== 'result'
  r.clock = now
  elect(r, hash)
  resumeIfReady(r, now)
  return null
}
export function issue(r: StoredRoom, hash: string, raw: unknown, now: number): Reason | null {
  const side = r.seats.findIndex((s) => s.hash === hash)
  if (side < 0 || !r.seats[side].connected) return 'away'
  const parsed = packetSchema.safeParse(raw)
  if (!parsed.success) return 'malformed'
  const packet = parsed.data
  const phase = r.game.phase,
    round = r.game.round
  if (packet.round !== round) return 'round'
  if (packet.seq <= r.game.players[side].seq) return 'duplicate'
  if (packet.cmd.type === 'fresh' || packet.cmd.type === 'restore')
    return decide(r, hash, packet.cmd.type === 'fresh', now)
  if (r.waiting || r.saved) return 'wait'
  if ((packet.cmd.type === 'start' || packet.cmd.type === 'ready') && r.seats.some((s) => !s.connected))
    return 'wait'
  const previousHost = r.seats[r.game.host]?.hash
  const staying = r.seats.filter((_, i) => !r.game.players[i].left)
  const reason = submit(r.game, side, packet)
  if (reason) return reason
  if (phase !== r.game.phase || phase === 'select' || phase === 'result') {
    if (r.game.round !== round) {
      r.seats = staying
      elect(r, previousHost)
    }
    invalidate(r.log)
    r.clock = now
  } else record(r.log, r.game, side, packet)
  return null
}
export function view(r: StoredRoom, side: number): Frame {
  const saved = r.saved
    ? {
        tick: r.saved.game.tick,
        players: r.saved.game.players.length,
        available: r.seats.filter((s) => s.connected).every((s) => r.saved!.hashes.includes(s.hash)),
      }
    : null
  return {
    v: VERSION,
    side,
    rev: r.log.rev,
    connected: r.game.players.map((p, i) => p.bot || !!r.seats[i]?.connected),
    departed: r.game.players.map((p) => p.left),
    match: r.game,
    saved,
    waiting: r.waiting,
  }
}
type Action = Exclude<SiteRequest, { type: 'create' }>
export function applyRequest(r: StoredRoom, op: Action, hash: string, now: number) {
  let changed = expire(r, now)
  let side = r.seats.findIndex((s) => s.hash === hash)
  const answer: SiteResponse = { code: op.code, rejected: [] }
  if (op.type === 'join') {
    side = enter(r, hash, op.name, now)
    changed = true
  } else {
    if (op.type === 'exit') {
      if (side >= 0) leave(r, side, now)
      return { changed: true, answer }
    }
    // An in-flight poll must not bring a player back after explicitly leaving.
    if (r.seats[side]?.released || (side < 0 && !r.saved?.hashes.includes(hash)))
      throw new PublicError(410, 'expired')
    if (r.asleep || side < 0 || !r.seats[side].connected) {
      side = enter(
        r,
        hash,
        side < 0 ? r.saved!.game.players[r.saved!.hashes.indexOf(hash)].name : r.game.players[side].name,
        now,
      )
      changed = true
    }
    const s = r.seats[side]
    if (now - s.seen >= 1200) changed = true
    s.seen = now
    if (now - s.window >= 1000) {
      s.window = now
      s.messages = 0
    }
    if ((s.messages += op.packets.length) > 40) throw new PublicError(429, 'busy')
    for (const packet of op.packets) {
      const reason = issue(r, hash, packet, now)
      if (reason) answer.rejected.push({ v: VERSION, seq: packet.seq, reason })
      side = r.seats.findIndex((s) => s.hash === hash)
      changed = true
    }
    if (
      !r.saved &&
      !r.waiting &&
      op.rev >= 0 &&
      op.round === r.game.round &&
      op.tick <= r.game.tick &&
      r.game.tick - op.tick <= HZ * 4
    ) {
      const patch = delta(r.game, r.log, op.rev, view(r, side).connected)
      if (patch && patch.changes.every((c) => c.tick >= op.tick)) answer.delta = patch
    }
  }
  if (!answer.delta) answer.frame = view(r, side)
  return { changed, answer }
}
