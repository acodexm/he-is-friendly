import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { Client, type Room } from '@colyseus/sdk'
import { matchMaker } from '@colyseus/core'
import { frameSchema, VERSION, type Frame, type Command } from '@friendly/protocol'
import {
  advance,
  at,
  command,
  createMatch,
  gate,
  walkRoute,
  lampFor,
  hasTerritory,
  local,
  ticks,
  step,
  chair,
  dist,
  active,
} from '@friendly/sim'
import { makeServer } from '../apps/server/src/server'
import { ParkRoom } from '../apps/server/src/room'

test('Od 2 do 10 równych ogrodów, własne kamery i symetryczne trasy do każdego rywala', () => {
  for (let n = 2; n <= 10; n++) {
    const m = createMatch(
      5,
      Array.from({ length: n }, (_, i) => 'Pies ' + i),
    )
    for (let s = 0; s < n; s++) command(m, s, { type: 'ready', breed: 'chi', trait: m.traits[0] })
    advance(m, ticks(3))
    const paths = []
    for (let s = 0; s < n; s++) {
      const to = at(s, 0, 9, n)
      assert.equal(command(m, s, { type: 'build', kind: 'water', at: to }), null)
      const route = walkRoute(m, s, gate(s, n), chair(s, n))!
      paths.push(
        route.map((p) => {
          const v = local(s, p, n)
          return [Math.round(v.x) || 0, Math.round(v.y) || 0]
        }),
      )
      assert.ok(dist(route.at(-1)!, chair(s, n)) < 1e-8)
      assert.equal(command(m, s, { type: 'move', to: gate(s, n) }), null)
    }
    for (const path of paths) assert.deepEqual(path, paths[0])
    advance(m, ticks(30))
    for (let s = 0; s < n; s++) {
      assert.ok(dist(m.players[s].hero.pos, gate(s, n)) < 1e-6)
      assert.equal(command(m, s, { type: 'move', to: chair((s + 1) % n, n) }), 'enemyYard')
      assert.equal(command(m, s, { type: 'prank', target: s, kind: 'dig' }), 'target')
      for (const target of active(m).filter((id) => id !== s)) {
        const lamp = lampFor(m, target)
        assert.equal(command(m, s, { type: 'interact', target: lamp.id }), 'territory')
        assert.equal(walkRoute(m, s, gate(s, n), chair(target, n)), null)
        lamp.owner = s
        const direct = walkRoute(m, s, gate(s, n), chair(target, n))!
        assert.deepEqual(direct[0], gate(target, n))
        assert.ok(dist(direct.at(-1)!, chair(target, n)) < 1e-8)
        lamp.owner = target
      }
    }
    step(m)
  }
})
class ManualRoom extends ParkRoom {
  protected startClock() {
    /* the test controls simulation time */
  }
}
test('10 klientów w jednym pokoju, limit, wybór celu, wspólny wynik, rewanż', async (t) => {
  const { http, server } = await makeServer({ room: ManualRoom })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  t.after(async () => {
    await server.gracefullyShutdown(false)
  })
  const latest: Frame[] = []
  const errors: string[][] = []
  const sockets: Room[] = []
  for (let i = 0; i < 10; i++) {
    const client = new Client(url),
      opts = { v: VERSION, name: 'Pies ' + i }
    const room =
      i === 0
        ? await client.create('park', { ...opts, capacity: 10 })
        : await client.joinById(sockets[0].roomId, opts)
    room.onMessage('frame', (f) => {
      latest[i] = frameSchema.parse(f)
    })
    errors.push([])
    room.onMessage('reject', (err) => errors[i].push(err.reason))
    sockets.push(room)
  }
  const code = sockets[0].roomId
  const room = matchMaker.getLocalRoomById(code) as ParkRoom
  async function sync(check: () => boolean) {
    for (let i = 0; i < 120; i++) {
      room.publish()
      await delay(8)
      if (check()) return
    }
    assert.fail('Nie udało się zsynchronizować klientów.')
  }
  const send = (i: number, seq: number, cmd: Command) =>
    sockets[i].send('command', { v: VERSION, round: 1, seq, cmd })
  await sync(() => latest.filter((f) => f?.match.players.length === 10).length === 10)
  assert.deepEqual(
    latest.map((f) => f.side),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  )
  await assert.rejects(new Client(url).joinById(code, { v: VERSION, name: 'Jedenasty' }), /locked|full/)
  send(4, 1, { type: 'start' })
  await sync(() => errors[4].includes('host'))
  for (let i = 0; i < 10; i++)
    send(i, 1, { type: 'ready', breed: 'lab', trait: latest[i].match.traits[0] })
  await sync(() => latest.every((f) => f.match.phase === 'countdown'))
  advance(room.game, ticks(34))
  for (let i = 0; i < 10; i++) {
    send(i, 2, { type: 'drop' })
    send(i, 2, { type: 'drop' })
    sockets[i].send('command', {
      v: VERSION,
      round: 1,
      seq: 3,
      side: 1,
      cmd: { type: 'send', kind: 'puppy', target: 0, cost: -20 },
    })
  }
  await sync(
    () =>
      latest.every((f) => f.match.towers.filter((t) => t.kind === 'poop').length === 10) &&
      errors.every((x) => x.includes('duplicate') && x.includes('malformed')),
  )
  assert.ok(latest[0].match.players.every((p) => p.coins === 254))
  for (let i = 0; i < 10; i++) send(i, 3, { type: 'interact', target: i * 3 })
  await sync(() => latest.every((f) => f.match.players.every((p) => p.seq === 3)))
  advance(room.game, ticks(10))
  assert.ok(room.game.players.every((_, i) => hasTerritory(room.game, i)))
  for (let i = 0; i < 10; i++)
    send(i, 4, { type: 'interact', target: lampFor(room.game, (i + 1) % 10).id })
  await sync(() => latest.every((f) => f.match.players.every((p) => p.seq === 4)))
  advance(room.game, ticks(10))
  for (let i = 0; i < 10; i++) send(i, 5, { type: 'prank', kind: 'bark', target: (i + 1) % 10 })
  await sync(() => latest.every((f) => f.match.players.every((p) => p.seq === 5)))
  advance(room.game, ticks(10))
  await sync(() => latest.every((f) => f.match.players.every((p) => p.raids === 1 && p.patience === 86)))
  advance(room.game, ticks(724))
  await sync(() => latest.every((f) => f.match.result))
  for (const f of latest) assert.deepEqual(f.match.result, room.game.result)
  for (let i = 0; i < 10; i++) send(i, 6, { type: 'rematch' })
  await sync(() => latest.every((f) => f.match.round === 2))
  assert.ok(
    latest.every(
      (f) => f.match.players.length === 10 && f.match.players.every((p) => p.coins === 200 && !p.ready),
    ),
  )
  await Promise.all(sockets.map((r) => r.leave()))
  await delay(100)
  assert.ok(!matchMaker.getLocalRoomById(code))
})
