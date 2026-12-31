import { Client, type Room } from '@colyseus/sdk'
import {
  VERSION,
  frameSchema,
  rejectionSchema,
  deltaSchema,
  type Frame,
  type Packet,
} from '@friendly/protocol'
import { replay } from '@friendly/sim'
import { remember, newTicket, settings, type Listener, type Session, type Remote } from './session'

export async function socketSession(req: Remote, l: Listener): Promise<Session> {
  const url =
    import.meta.env.VITE_GAME_SERVER_URL || location.origin + (import.meta.env.DEV ? '/rooms' : '')
  if (location.protocol === 'https:' && !/^(wss|https):/.test(url)) throw Error('offline')
  const client = new Client(url)
  const ticket = (req.type !== 'create' ? settings.get('key:' + req.code) : '') || newTicket()
  async function join(code: string, name: string): Promise<Room> {
    const options = { v: VERSION, name, ticket }
    try {
      return await client.joinById(code, options)
    } catch (e) {
      if (!(e instanceof Error) || !e.message.includes('not found')) throw e
      try {
        return await client.create('park', { ...options, reopen: code })
      } catch (e) {
        if (e instanceof Error && e.message === 'reopening') return client.joinById(code, options)
        throw e
      }
    }
  }
  const request: Promise<Room> =
    req.type === 'create'
      ? client.create('park', { name: req.name, v: VERSION, capacity: req.capacity, ticket })
      : req.type === 'join'
        ? join(req.code, req.name)
        : client.reconnect(req.token).catch(() => join(req.code, settings.get('nick', 'Azor')))
  let cancelled = false
  let timeout: ReturnType<typeof setTimeout>
  const room = await Promise.race([
    request.then((r) => {
      if (cancelled) void r.leave()
      return r
    }),
    new Promise<never>((_, fail) => {
      timeout = setTimeout(() => {
        cancelled = true
        fail(Error('offline'))
      }, 8000)
    }),
  ]).finally(() => clearTimeout(timeout))
  const code = room.roomId
  let frame: Frame | null = null,
    seq = 0
  const init = () => {
    remember(code, room.reconnectionToken)
    settings.set('key:' + code, ticket)
    l.connection('online')
    room.send('sync')
  }
  Object.assign(room.reconnection, {
    enabled: true,
    minUptime: 0,
    maxRetries: 28,
    minDelay: 400,
    maxDelay: 1800,
    delay: 400,
    maxEnqueuedMessages: 0,
  })
  room.onMessage('reject', (err) => {
    const result = rejectionSchema.safeParse(err)
    if (result.success) l.error(result.data.reason)
  })
  room.onMessage('frame', (raw) => {
    if (cancelled) return
    const f = frameSchema.safeParse(raw)
    if (!f.success) {
      l.error('malformed')
      return
    }
    if (frame?.match.round !== f.data.match.round) seq = 0
    frame = f.data
    seq = Math.max(seq, frame.match.players[frame.side].seq)
    l.frame({ ...frame })
  })
  room.onMessage('delta', (raw) => {
    if (cancelled) return
    const d = deltaSchema.safeParse(raw)
    if (!frame || !d.success || !replay(frame, d.data)) {
      room.send('sync')
      return
    }
    l.frame({ ...frame })
  })
  room.onDrop(() => {
    if (!cancelled) l.connection('reconnecting')
  })
  room.onReconnect(() => {
    if (!cancelled) init()
  })
  room.onLeave(() => {
    if (!cancelled) l.connection('lost')
  })
  init()
  return {
    code,
    pause() {},
    send(cmd) {
      if (!frame || cancelled || room.reconnection.isReconnecting) return
      const packet: Packet = { v: VERSION, seq: ++seq, round: frame.match.round, cmd }
      room.send('command', packet)
    },
    close() {
      cancelled = true
      remember(code, '')
      void room.leave()
    },
  }
}
