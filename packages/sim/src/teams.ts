import type { Lineup, Match, Player, Reason, Side } from '@friendly/protocol'

export function allied(m: Match, s: Side, t: Side | null) {
  return t !== null && !!m.players[s] && m.players[s].team === m.players[t]?.team
}
export function survivingTeams(m: Match) {
  return new Set(m.players.filter((p) => p.outAt === null).map((p) => p.team)).size
}
export function teamScore(m: Match, team: number) {
  return m.players.reduce((sum, p) => sum + (p.team === team && p.outAt === null ? p.patience : 0), 0)
}
export const roomLimit = (m: Match) => m.lineup.slots || m.capacity
export const lineupName = ({ slots, size }: Lineup) =>
  size === 1
    ? 'Każdy na każdego'
    : Array<string>(slots / size)
        .fill(String(size))
        .join(' × ')
export const numTeams = ({ slots, size }: Lineup) => slots / size

export function configure(m: Match, s: Side, lineup: Lineup): Reason | null {
  if (m.phase !== 'select') return 'phase'
  if (s !== m.host) return 'host'
  const { size, slots } = lineup
  if (
    slots > m.capacity ||
    (slots && slots < m.players.length) ||
    (size > 1 && (slots < size * 2 || slots % size !== 0))
  )
    return 'format'
  if (slots === m.lineup.slots && size === m.lineup.size) return null
  m.lineup = { ...lineup }
  for (const [i, p] of m.players.entries()) {
    p.team = size === 1 ? i : i % numTeams(lineup)
    p.ready = p.bot
  }
  return null
}

export function changeTeam(m: Match, s: Side, player: Side, team: number): Reason | null {
  if (m.phase !== 'select') return 'phase'
  if (s !== m.host && s !== player) return 'host'
  const p = m.players[player]
  if (!p || m.lineup.size <= 1 || team >= numTeams(m.lineup)) return 'format'
  if (p.team === team) return null
  const group = m.players.filter((x) => x.team === team)
  if (group.length >= m.lineup.size) {
    if (s !== m.host) return 'teamFull'
    // Keep the host on their own side when swapping two other players.
    const swap = group.findLast((x) => x.hero.id !== m.host)!
    swap.team = p.team
    swap.ready = swap.bot
  }
  p.team = team
  p.ready = p.bot
  return null
}

function nextSeat(lineup: Lineup, seats: { team: number }[]) {
  if (lineup.size === 1) return seats.length
  const sizes = Array<number>(numTeams(lineup)).fill(0)
  for (const seat of seats) sizes[seat.team]++
  return sizes.indexOf(Math.min(...sizes))
}

export function seatHuman(m: Match, player: Player) {
  player.team = nextSeat(m.lineup, m.players)
  m.players.push(player)
}

// Humans stay in stable network seats. A bot has no credentials, connection,
// host privileges or expiry timer. The preview and the simulation use one draw.
const botNames = ['Burek', 'Łatka', 'Keks', 'Ruda', 'Tuptuś', 'Pola', 'Karmel', 'Pchełka', 'Fuks']
export function botLineup(m: Match) {
  const dogs: { name: string; team: number }[] = []
  while (m.players.length + dogs.length < m.lineup.slots) {
    const team = nextSeat(m.lineup, [...m.players, ...dogs])
    dogs.push({ name: botNames[dogs.length] + ' • bot', team })
  }
  return dogs
}
