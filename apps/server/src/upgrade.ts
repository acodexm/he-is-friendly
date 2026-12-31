import { VERSION, matchSchema, type Match, type Perk } from '@friendly/protocol'
import { B, bed, canBuild, district, invalidate, places, ticks } from '@friendly/sim'
import type { StoredRoom } from './edge-room'

// Version 3 stored one independent army per owner. The new rules keep both
// seats and the suspended match. No ticket, room code or RNG state is changed.
function upgradeGame(m: Match) {
  if (Number(m.v) !== 3) {
    if (m.v === VERSION && !m.lineup) {
      m.lineup = { slots: 0, size: 1 }
      m.players.forEach((p, i) => {
        p.team = i
      })
    }
    return m
  }
  const { dogs: _dogs, ...game } = m as Match & { dogs?: unknown }
  const landmarks = places(m.players.length)
  for (const place of landmarks) {
    const old = m.places[place.id]
    if (!old) continue
    place.owner = old.owner ?? place.owner
    place.xpAt = old.xpAt
  }
  const convert = (k: string): Perk => (k === 'pack' ? 'sip' : k === 'race' ? 'nimble' : (k as Perk))
  const players = m.players.map((old, i) => {
    const {
      puppies: _puppies,
      income: _income,
      sprinklers: _sprinklers,
      ...p
    } = old as typeof old & { puppies?: number; income?: number; sprinklers?: number }
    const hero = {
      ...p.hero,
      dropAt: 0,
      immune: 0,
      intent: { type: 'idle' as const },
      focus: 0,
      path: [],
    }
    if (district(hero.pos, m.players.length) === -2) hero.pos = bed(i, m.players.length)
    return {
      ...p,
      team: i,
      hero,
      guardedUntil: 0,
      lastRaid: -ticks(B.limit),
      perks: p.perks.map(convert),
      choices: p.choices.map(convert),
    }
  })
  // A v3 grid slot may cover a new prank or be too close to the next
  // defence. Keep spendable credit for anything that can no longer fit.
  const upgraded: Match = {
    ...game,
    v: VERSION,
    lineup: { slots: 0, size: 1 },
    phase: m.phase === 'prep' ? 'game' : m.phase,
    players,
    places: landmarks,
    towers: [],
    effects: [],
  }
  for (const tower of m.towers) {
    if (canBuild(upgraded, tower.side, tower.pos, tower.kind)) {
      players[tower.side].coins += tower.spent
      continue
    }
    upgraded.towers.push({ ...tower, off: 0 })
  }
  return matchSchema.parse(upgraded)
}
export function upgradeRoom(room: StoredRoom) {
  if (
    room.game.v === VERSION &&
    room.game.lineup &&
    (!room.saved || (room.saved.game.v === VERSION && room.saved.game.lineup))
  )
    return
  room.game = upgradeGame(room.game)
  if (room.saved) room.saved.game = upgradeGame(room.saved.game)
  invalidate(room.log)
}
