import { createHash, randomInt, randomUUID } from 'node:crypto'
import { Room, ServerError, type Client } from '@colyseus/core'
import { joinSchema, VERSION } from '@friendly/protocol'
import { HZ, delta, ticks } from '@friendly/sim'
import { memoryArchive, type Archive } from './archive'
import { enter, expire, issue, leave, newRoom, view, PublicError, type StoredRoom } from './edge-room'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const activeCodes = new Set<string>()
function roomCode(store: Archive) {
  let code: string
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
  } while (activeCodes.has(code) || store.has(code))
  return code
}
const keyOf = (credential: string) => createHash('sha256').update(credential).digest('hex')

export class ParkRoom extends Room {
  static archive: Archive = memoryArchive()
  maxMessagesPerSecond = 40
  data!: StoredRoom
  get game() {
    return this.data.game
  }
  private identities = new Map<string, string>()
  private published = -1
  private lastFull = -Infinity
  private lastPhase = ''
  private first = true
  private store!: Archive
  private checkpointAt = 0
  private loaded = false
  onCreate(options: unknown) {
    const entry = joinSchema.parse(options)
    this.store = (this.constructor as typeof ParkRoom).archive
    if (entry.reopen) {
      if (activeCodes.has(entry.reopen)) throw new ServerError(409, 'reopening')
      const saved = this.store.read(entry.reopen)
      if (!saved) throw new ServerError(410, 'expired')
      this.data = saved
      this.roomId = entry.reopen
      this.first = false
    } else {
      this.roomId = roomCode(this.store)
      this.data = newRoom(randomInt(1, 2 ** 32), entry.name, entry.capacity ?? 2, '', Date.now())
    }
    activeCodes.add(this.roomId)
    this.loaded = true
    this.maxClients = this.game.capacity
    this.onMessage('command', (client, raw: unknown) => {
      const hash = this.identities.get(client.sessionId)
      if (!hash) return
      const reason = issue(this.data, hash, raw, Date.now())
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
    this.onMessage('sync', (client) => {
      this.sendFull(client)
    })
    this.onMessage('*', (client) => client.send('reject', { v: VERSION, seq: 0, reason: 'malformed' }))
    this.startClock()
  }
  protected startClock() {
    // Colyseus 0.18 uses an extra clock timer if patchRate is set to null.
    this.setFixedTimestep(({ tick }) => {
      const now = Date.now()
      expire(this.data, now, false)
      if (tick % 2 === 0) {
        if (this.game.phase === 'select' || this.game.phase === 'result' || this.data.waiting) {
          if (
            this.lastPhase !== this.game.phase ||
            this.published !== this.data.log.rev ||
            tick % HZ === 0
          )
            this.publish()
        } else this.publish(false)
      }
      if (!this.data.asleep && now >= this.checkpointAt) {
        this.checkpointAt = now + 5000 + randomInt(900)
        this.store.save(this.roomId, this.data)
      }
    }, HZ)
  }
  private index(client: Client) {
    const hash = this.identities.get(client.sessionId)
    return this.data.seats.findIndex((s) => s.hash === hash)
  }
  private sendFull(client: Client) {
    const side = this.index(client)
    if (side >= 0) client.send('frame', view(this.data, side))
  }
  publish(force = true) {
    const update =
      !force && this.lastPhase === this.game.phase && this.game.tick - this.lastFull < ticks(4)
        ? delta(
            this.game,
            this.data.log,
            this.published,
            this.data.seats.map((s) => s.connected),
          )
        : null
    if (update) this.broadcast('delta', update)
    else {
      for (const client of this.clients) this.sendFull(client)
      this.lastFull = this.game.tick
      this.lastPhase = this.game.phase
    }
    this.published = this.data.log.rev
  }
  static async onAuth(_token: string, options: unknown) {
    if (!joinSchema.safeParse(options).success)
      throw new ServerError(400, 'Nieprawidłowa wersja gry lub nick.')
    return true
  }
  onJoin(client: Client, options: unknown) {
    const { name, ticket } = joinSchema.parse(options),
      hash = keyOf(ticket || randomUUID())
    if (this.first) {
      this.data.seats[0].hash = hash
      this.game.players[0].name = name
      this.first = false
    } else {
      try {
        enter(this.data, hash, name, Date.now())
      } catch (e) {
        if (e instanceof PublicError) throw new ServerError(e.status, e.code)
        throw e
      }
    }
    // A returning browser can enter with its private ticket before the old
    // socket's reconnection reservation expires. Its late leave is then stale.
    for (const [id, key] of this.identities)
      if (key === hash && id !== client.sessionId) this.identities.delete(id)
    this.identities.set(client.sessionId, hash)
    this.publish()
  }
  onDrop(client: Client) {
    const s = this.index(client)
    if (s < 0) return
    leave(this.data, s, Date.now(), false)
    const seat = this.data.seats[s]
    if (seat) seat.seen = Date.now()
    void this.allowReconnection(client, 30).catch(() => {
      /* expiry handled by onLeave */
    })
    this.publish()
  }
  onReconnect(client: Client) {
    const hash = this.identities.get(client.sessionId)
    if (!hash) throw new ServerError(410, 'expired')
    const s = this.index(client)
    enter(this.data, hash, this.game.players[s]?.name ?? 'Gracz', Date.now())
    this.publish()
  }
  onLeave(client: Client) {
    const s = this.index(client)
    this.identities.delete(client.sessionId)
    if (s < 0) return
    leave(this.data, s, Date.now())
    this.publish()
    this.store.save(this.roomId, this.data)
  }
  onDispose() {
    if (!this.loaded) return
    activeCodes.delete(this.roomId)
    if (!this.first) this.store.save(this.roomId, this.data)
    this.identities.clear()
  }
}
