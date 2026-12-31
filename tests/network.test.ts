import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { matchMaker } from '@colyseus/core'
import { expire, GRACE } from '../apps/server/src/edge-room'
import type { ParkRoom } from '../apps/server/src/room'
import { Client, type Room } from '@colyseus/sdk'
import { replay } from '@friendly/sim'
import {
  deltaSchema,
  frameSchema,
  roomCode,
  VERSION,
  type Frame,
  type Command,
} from '@friendly/protocol'
import { makeServer, limiter, originPolicy } from '../apps/server/src/server'

function track(room: Room) {
  let latest: Frame | undefined
  room.onMessage('delta', (raw) => {
    if (!latest || !replay(latest, deltaSchema.parse(raw))) room.send('sync')
  })
  room.onMessage('frame', (raw) => {
    latest = frameSchema.parse(raw)
  })
  return async (check: (f: Frame) => boolean) => {
    for (let i = 0; i < 600; i++) {
      if (latest && check(latest)) return structuredClone(latest)
      await delay(10)
    }
    throw Error('Brak klatki: ' + latest?.match.phase + ' ' + latest?.match.tick)
  }
}
const packet = (seq: number, cmd: Command) => ({ v: VERSION, seq, round: 1, cmd })
test('Ograniczenia źródeł i tworzenia pokojów', () => {
  const allows = originPolicy('https://gra.example.org', false)
  assert.ok(allows('https://gra.example.org'))
  assert.ok(!allows('https://gra.example.org.invalid'))
  assert.ok(!allows('http://localhost:5173'))
  const allowed = limiter(2, 100)
  assert.ok(
    allowed('a', 1) && allowed('a', 2) && !allowed('a', 3) && allowed('b', 3) && allowed('a', 102),
  )
})
test('Dwie sesje, odliczanie, ruch i powrót po zerwanym połączeniu', async (t) => {
  const { http, server } = await makeServer()
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  t.after(async () => {
    await server.gracefullyShutdown(false)
  })
  const a = new Client(url),
    b = new Client(url)
  const host = await a.create('park', { v: VERSION, name: 'Burek' })
  const wait1 = track(host)
  assert.ok(roomCode.safeParse(host.roomId).success)
  const guest = await b.joinById(host.roomId, { v: VERSION, name: 'Cywil' })
  const wait2 = track(guest)
  const f1 = await wait1((f) => f.connected[1]),
    f2 = await wait2((f) => f.connected[0])
  assert.equal(f1.side, 0)
  assert.equal(f2.side, 1)
  assert.equal(f1.match.seed, f2.match.seed)
  assert.deepEqual(f1.match.traits, f2.match.traits)
  await assert.rejects(
    new Client(url).joinById(host.roomId, { v: VERSION, name: 'Trzeci' }),
    /locked|full/,
  )
  const trait = f1.match.traits[0]
  host.send('command', packet(1, { type: 'ready', breed: 'lab', trait }))
  guest.send('command', packet(1, { type: 'ready', breed: 'lab', trait }))
  const [x, y] = await Promise.all([
    wait1((f) => f.match.phase === 'game'),
    wait2((f) => f.match.phase === 'game'),
  ])
  assert.ok(Math.abs(x.match.tick - y.match.tick) <= 2)
  guest.send('command', packet(2, { type: 'move', to: { x: 1, y: -8 } }))
  const moved = await wait1((f) => f.match.players[1].hero.pos.y > -11)
  const token = guest.reconnectionToken
  guest.reconnection.enabled = false
  await guest.leave(false)
  await wait1((f) => !f.connected[1])
  await delay(10_000)
  const back = await new Client(url).reconnect(token)
  const f = await track(back)((f) => f.connected[1])
  assert.equal(f.side, 1)
  assert.equal(f.match.players[1].name, 'Cywil')
  assert.equal(f.match.players[1].coins, 218)
  assert.deepEqual(f.match.players[1].hero.pos, { x: 1, y: -8 })
  assert.ok(f.match.tick - moved.match.tick >= 190)
  await back.leave()
  await wait1((f) => !f.connected[1])
  const serverRoom = matchMaker.getLocalRoomById(host.roomId) as ParkRoom
  expire(serverRoom.data, Date.now() + GRACE + 1, false)
  serverRoom.publish()
  const won = await wait1((f) => f.match.phase === 'result')
  assert.deepEqual(won.match.result, { reason: 'forfeit', winner: 0 })
  await host.leave()
})
test('Spóźnione zamknięcie starego gniazda nie usuwa ponownie podłączonego psa', async (t) => {
  const { http, server } = await makeServer()
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  t.after(async () => {
    await server.gracefullyShutdown(false)
  })
  const a = new Client(url),
    b = new Client(url)
  const host = await a.create('park', { v: VERSION, name: 'Figa', capacity: 10 })
  const waitHost = track(host)
  const settings = { v: VERSION, name: 'Czarek', ticket: crypto.randomUUID() }
  const original = await b.joinById(host.roomId, settings)
  await track(original)((f) => f.connected[1])
  original.reconnection.enabled = false
  await original.leave(false)
  await waitHost((f) => !f.connected[1])
  const returned = await new Client(url).joinById(host.roomId, settings)
  const waitBack = track(returned)
  await waitBack((f) => f.connected[1])
  const service = matchMaker.getLocalRoomById(host.roomId) as ParkRoom
  // Colyseus may deliver this after the full 30-second reservation.
  service.onLeave({ sessionId: original.sessionId } as Parameters<ParkRoom['onLeave']>[0])
  returned.send('command', packet(1, { type: 'rename', name: 'Aktualny' }))
  const state = await waitHost((f) => f.match.players[1]?.name === 'Aktualny')
  assert.deepEqual(state.connected, [true, true])
  await returned.leave()
  await host.leave()
})
