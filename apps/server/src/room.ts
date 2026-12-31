import { randomInt } from 'node:crypto'
import { Room, ServerError, type Client } from '@colyseus/core'
import { joinSchema, VERSION, type Side, type Frame } from '@friendly/protocol'
import { createMatch, finish, HZ, other, step, submit } from '@friendly/sim'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const activeCodes = new Set<string>()
function roomCode() {
  let code: string
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
  } while (activeCodes.has(code))
  activeCodes.add(code)
  return code
}

export class ParkRoom extends Room {
  maxClients = 2
  maxMessagesPerSecond = 40
  game = createMatch(randomInt(1, 2 ** 32), ['Gracz 1', 'Gracz 2'])
  connected: [boolean, boolean] = [false, false]
  departed: [boolean, boolean] = [false, false]
  private seats = new Map<string, Side>()

  onCreate() {
    this.roomId = roomCode()
    this.onMessage('command', (client, raw: unknown) => {
      const s = this.seats.get(client.sessionId)
      if (s === undefined || !this.connected[s]) return
      const reason = this.departed[other(s)] ? 'away' : submit(this.game, s, raw)
      if (reason) {
        const seq =
          typeof raw === 'object' &&
          raw !== null &&
          'seq' in raw &&
          typeof raw.seq === 'number' &&
          Number.isSafeInteger(raw.seq) &&
          raw.seq > 0
            ? raw.seq
            : 0
        client.send('reject', { v: VERSION, seq, reason })
      }
    })
    this.onMessage('*', (client) => client.send('reject', { v: VERSION, seq: 0, reason: 'malformed' }))
    this.startClock()
  }
  protected startClock() {
    this.setFixedTimestep(({ tick }) => {
      step(this.game)
      if (tick % 2 === 0) this.publish()
    }, HZ)
  }
  publish() {
    for (const client of this.clients) {
      const side = this.seats.get(client.sessionId)
      if (side !== undefined)
        client.send('frame', {
          v: VERSION,
          side,
          connected: this.connected,
          departed: this.departed,
          match: this.game,
        } satisfies Frame)
    }
  }
  static async onAuth(_token: string, options: unknown) {
    if (!joinSchema.safeParse(options).success)
      throw new ServerError(400, 'Nieprawidłowa wersja gry lub nick.')
    return true
  }
  onJoin(client: Client, options: unknown) {
    const { name } = joinSchema.parse(options)
    const s: Side = this.seats.size ? 1 : 0
    if (this.seats.size >= 2) throw new ServerError(409, 'Pokój jest pełny.')
    this.seats.set(client.sessionId, s)
    this.game.players[s].name = name
    this.connected[s] = true
    if (this.seats.size === 2) void this.lock()
    this.publish()
  }
  onDrop(client: Client) {
    const s = this.seats.get(client.sessionId)
    if (s === undefined) return
    this.connected[s] = false
    void this.allowReconnection(client, 30).catch(() => {
      /* onLeave settles expiry. */
    })
    this.publish()
  }
  onReconnect(client: Client) {
    const s = this.seats.get(client.sessionId)
    if (s === undefined) return
    this.connected[s] = true
    if (this.departed[other(s)]) finish(this.game, 'forfeit', s)
    this.publish()
  }
  onLeave(client: Client) {
    const s = this.seats.get(client.sessionId)
    if (s === undefined) return
    this.connected[s] = false
    this.departed[s] = true
    if (this.connected[other(s)]) finish(this.game, 'forfeit', other(s))
    this.publish()
  }
  onDispose() {
    activeCodes.delete(this.roomId)
    this.seats.clear()
  }
}
