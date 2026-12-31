import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once, getEventListeners, type EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { matchMaker } from '@colyseus/core'
import { Client, type Room } from '@colyseus/sdk'
import {
  VERSION,
  frameSchema,
  deltaSchema,
  matchSchema,
  type Command,
  type Match,
  type Frame,
} from '@friendly/protocol'
import { B, advance, at, bed, createMatch, price, replay, submit, ticks } from '@friendly/sim'
import { ParkRoom } from '../apps/server/src/room'
import { diskArchive } from '../apps/server/src/archive'
import { makeServer } from '../apps/server/src/server'

// JSON archives and MessagePack normalize -0 in mirrored world coordinates.
function portable(m: Match): Match {
  return JSON.parse(JSON.stringify(matchSchema.parse(m)))
}
function handlers(events: Record<string, unknown[] | undefined>) {
  return Object.fromEntries(Object.entries(events).map(([type, list]) => [type, list?.length ?? 0]))
}
function listeners(emitter: EventEmitter) {
  return Object.fromEntries(
    emitter.eventNames().map((type) => [String(type), emitter.listenerCount(type)]),
  )
}

test(
  'Pięć rewanżów przez te same dwa połączenia SDK i wznowienie szóstej partii z SQLite',
  { timeout: 30000 },
  async (t) => {
    // Leave both Colyseus intervals and all networking real. Only the time
    // sampled by the production simulation and the SDK changes in this test.
    let now = Date.now()
    t.mock.method(Date, 'now', () => now)
    const dir = mkdtempSync(join(tmpdir(), 'friendly-endurance-'))
    const file = join(dir, 'rooms.sqlite')
    const { http, server } = await makeServer({ archive: diskArchive(file) })
    const sockets = new Set<object>()
    http.on('upgrade', (_, socket) => {
      sockets.add(socket)
      socket.once('close', () => sockets.delete(socket))
    })
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const address = http.address()
    assert.ok(address && typeof address !== 'string')
    const url = 'http://127.0.0.1:' + address.port
    const clients: Room[] = []
    t.after(async () => {
      await Promise.all(clients.map((room) => room.leave()))
      await server.gracefullyShutdown(false)
      rmSync(dir, { recursive: true, force: true })
    })
    // Count new active interval handles since server bootstrap, including the
    // framework's patch interval. No replacement callbacks or manual tick hooks.
    const started = t.mock.method(globalThis, 'setInterval')
    const stopped = t.mock.method(globalThis, 'clearInterval')
    function intervals() {
      const done = new Set(stopped.mock.calls.map((c) => c.arguments[0]))
      return started.mock.calls.map((c) => c.result).filter((h) => h && !done.has(h))
    }
    const failures: unknown[] = []
    let frames = 0,
      deltas = 0,
      commands = 0
    function watch(room: Room) {
      clients.push(room)
      const peer: { room: Room; frame?: Frame } = { room }
      room.onMessage('reject', (err) => failures.push(err))
      room.onMessage('frame', (raw) => {
        const checked = frameSchema.safeParse(raw)
        if (!checked.success) {
          failures.push(checked.error)
          return
        }
        peer.frame = checked.data
        frames++
      })
      room.onMessage('delta', (raw) => {
        const patch = deltaSchema.safeParse(raw)
        if (!patch.success || !peer.frame || !replay(peer.frame, patch.data)) {
          failures.push('Nie udało się odtworzyć delty.')
          return
        }
        deltas++
      })
      room.onError((code) => failures.push(code))
      room.onDrop(() => failures.push('Utrata połączenia'))
      room.send('sync')
      return peer
    }
    async function until(check: () => boolean, message: string) {
      const limit = performance.now() + 4000
      while (!check()) {
        assert.deepEqual(failures, [])
        if (performance.now() > limit) assert.fail(message)
        await delay(1)
      }
      assert.deepEqual(failures, [])
    }
    const names = ['Figa', 'Bolek']
    const entries = names.map((name) => ({ v: VERSION, name, ticket: randomUUID() }))
    const host = watch(await new Client(url).create('park', { ...entries[0], capacity: 2 }))
    const code = host.room.roomId
    const guest = watch(await new Client(url).joinById(code, entries[1]))
    let peers = [host, guest]
    let room = matchMaker.getLocalRoomById(code) as ParkRoom
    const copy = createMatch(room.game.seed, names)
    async function checkState() {
      room.publish(false)
      await until(
        () =>
          peers.every(
            ({ frame: f }, s) =>
              f?.side === s &&
              f.rev === room.data.log.rev &&
              f.match.tick === room.game.tick &&
              f.match.round === room.game.round &&
              !f.waiting &&
              f.connected.length === 2 &&
              f.connected.every(Boolean),
          ),
        'Brak wspólnej klatki',
      )
      const expected = portable(copy)
      assert.deepEqual(portable(room.game), expected)
      for (const p of peers) assert.deepEqual(portable(p.frame!.match), expected)
    }
    async function send(side: number, cmd: Command) {
      const packet = { v: VERSION, round: copy.round, seq: copy.players[side].seq + 1, cmd }
      assert.equal(submit(copy, side, packet), null)
      const revision = room.data.log.rev
      peers[side].room.send('command', packet)
      await until(() => room.data.log.rev > revision, 'Nie potwierdzono komendy ' + cmd.type)
      commands++
    }
    async function jump(seconds: number) {
      advance(copy, ticks(seconds))
      now += seconds * 1000
      await until(() => room.game.tick === copy.tick, 'Zegar pokoju nie osiągnął kroku ' + copy.tick)
      await checkState()
    }
    async function ready() {
      assert.equal(copy.phase, 'select')
      for (const s of [0, 1])
        await send(s, { type: 'ready', breed: s ? 'chi' : 'lab', trait: copy.traits[s] })
      await checkState()
      await jump(B.countdown)
    }
    function resources() {
      // Colyseus 0.18 exposes both message registries by bracket access for testing.
      return {
        active: room.clock.running,
        delayed: room.clock.delayed.length,
        intervals: intervals().length,
        sockets: sockets.size,
        clients: room.clients.length,
        sessions: room.data.seats.filter((s) => s.connected).length,
        server: handlers(room['onMessageEvents'].events),
        lifecycle: listeners(room['_events']),
        upstream: Array.from(room.clients, (c) => listeners(c.ref)),
        downstream: peers.map(({ room: r }) => {
          const ws = Reflect.get(r.connection.transport, 'ws')
          return {
            open: r.connection.isOpen,
            messages: handlers(r['onMessageHandlers'].events),
            transport: ['message', 'close', 'open', 'error'].map(
              (name) => getEventListeners(ws, name).length,
            ),
          }
        }),
      }
    }
    await checkState()
    await ready()
    const baseline = resources(),
      initialTimers = intervals()
    const originalSockets = [...sockets]
    const loop = room['_simulationInterval']
    assert.ok(loop && initialTimers.includes(loop))
    assert.ok(baseline.active)
    assert.equal(baseline.delayed, 0)
    assert.equal(baseline.intervals, 2)
    assert.equal(baseline.sockets, 2)
    assert.equal(baseline.clients, 2)
    assert.equal(baseline.sessions, 2)
    assert.equal(baseline.server.command, 1)
    assert.equal(baseline.server.sync, 1)
    assert.equal(baseline.server['*'], 1)
    for (const client of baseline.downstream) {
      assert.ok(client.open)
      assert.deepEqual(client.messages, { frame: 1, delta: 1, reject: 1 })
    }
    async function defend() {
      for (const s of [0, 1])
        for (const x of [-1, 1]) await send(s, { type: 'build', kind: 'water', at: at(s, x * 1.65, 9) })
      await checkState()
      for (const s of [0, 1]) await send(s, { type: 'interact', target: s * 4 })
      await jump(B.payout)
      for (const s of [0, 1]) await send(s, { type: 'interact', target: s * 4 + 1 })
      await jump(B.payout)
      for (const s of [0, 1]) await send(s, { type: 'interact', target: s * 4 + 3 })
      await jump(B.payout)
    }
    await defend()
    for (let i = 0; i < 70 && !copy.result; i++) {
      for (const [s, p] of copy.players.entries()) {
        const tower = copy.towers.find((t) => t.side === s && !t.up)
        if (tower && p.coins >= price(p, tower.kind)) await send(s, { type: 'upgrade', id: tower.id })
        await send(s, { type: 'steer', direction: at(s, 0, -1) })
        await send(s, { type: 'steer', direction: { x: 0, y: 0 } })
        if (p.choices.length) await send(s, { type: 'perk', perk: p.choices[0] })
        if (
          p.level >= B.xp.ultimate &&
          p.hero.readyAt.r <= copy.tick &&
          p.hero.energy >= B.skills.r.energy
        )
          await send(s, { type: 'skill', key: 'r' })
        await send(s, i % 5 === 0 ? { type: 'recall' } : { type: 'move', to: at(s, 0, 9 + (i % 3)) })
      }
      // Also compare the replicated command delta before the next snapshot.
      await checkState()
      await jump(B.payout)
    }
    assert.equal(copy.result?.reason, 'time')
    assert.ok(commands >= 300)
    assert.ok(deltas > 0)
    t.diagnostic(
      'Pierwszy mecz. Komendy ' +
        commands +
        ', kroki ' +
        copy.tick +
        ', pełne klatki ' +
        frames +
        ', delty ' +
        deltas,
    )
    for (let i = 1; i <= 5; i++) {
      const seed = copy.seed
      for (const s of [0, 1]) await send(s, { type: 'rematch' })
      await checkState()
      assert.equal(copy.round, i + 1)
      assert.notEqual(copy.seed, seed)
      assert.deepEqual(copy, createMatch(copy.seed, names, [], copy.round))
      await ready()
      assert.deepEqual(resources(), baseline)
      assert.ok(originalSockets.every((socket) => sockets.has(socket)))
      assert.ok(initialTimers.every((timer) => intervals().includes(timer)))
      assert.ok(room['_simulationInterval'] === loop)
      if (i < 5) await jump(B.limit)
    }
    t.diagnostic('Po każdym z pięciu rewanżów ' + JSON.stringify(baseline))

    // Stop mid-match with an active event, an unspent offer, a fresh trap
    // and a recall in progress. Both clients leave through the public SDK.
    await defend()
    await jump(240)
    await send(0, { type: 'drop' })
    await send(1, { type: 'recall' })
    await jump(0.5)
    assert.ok(copy.park && copy.boss && copy.towers.some((t) => t.kind === 'poop'))
    assert.ok(copy.players.some((p) => p.pending > 0 && p.choices.length === 3))
    assert.equal(copy.players[1].hero.focus, ticks(0.5))
    await host.room.leave()
    await until(
      () => guest.frame?.match.host === 1 && !guest.frame.connected[0],
      'Nie przekazano roli gospodarza',
    )
    copy.host = 1
    await guest.room.leave()
    await until(
      () => !matchMaker.getLocalRoomById(code) && !room.clock.running && !sockets.size,
      'Nie zwolniono pokoju',
    )
    assert.equal(room.clients.length, 0)
    assert.equal(room['_simulationInterval'], undefined)
    assert.equal(room.clock.delayed.length, 0)
    assert.ok(initialTimers.every((timer) => !intervals().includes(timer)))
    for (const { room: r } of peers) assert.deepEqual(handlers(r['onMessageHandlers'].events), {})
    const prior = room
    ParkRoom.archive = diskArchive(file)
    const saved = ParkRoom.archive.read(code)!
    assert.ok(saved.asleep)
    assert.deepEqual(portable(saved.game), portable(copy))
    now += 3 * 86400000
    const client = new Client(url)
    // Same fallback as the web client after the room leaves the matchmaker.
    await assert.rejects(client.joinById(code, entries[1]), /not found/)
    const returning = watch(await client.create('park', { ...entries[1], reopen: code }))
    room = matchMaker.getLocalRoomById(code) as ParkRoom
    assert.ok(room !== prior)
    await until(() => !!returning.frame?.saved, 'Nie zaproponowano wznowienia')
    assert.deepEqual(returning.frame!.saved, { tick: copy.tick, players: 2, available: true })
    assert.equal(returning.frame!.match.host, returning.frame!.side)
    returning.room.send('command', {
      v: VERSION,
      seq: 1,
      round: returning.frame!.match.round,
      cmd: { type: 'restore' },
    })
    await until(() => room.data.waiting, 'Nie podjęto decyzji o wznowieniu')
    room.publish()
    await until(
      () => !!returning.frame?.waiting && returning.frame.side === 1,
      'Brak klatki oczekiwania',
    )
    now += 120000
    await until(() => room.data.clock >= now, 'Nie sprawdzono zegara podczas oczekiwania')
    assert.deepEqual(portable(room.game), portable(copy))
    const other = watch(await new Client(url).joinById(code, entries[0]))
    peers = [other, returning]
    await checkState()
    assert.deepEqual(resources(), baseline)
    for (const [s, p] of copy.players.entries())
      if (p.choices.length) await send(s, { type: 'perk', perk: p.choices[0] })
    await jump(3)
    assert.deepEqual(copy.players[1].hero.pos, bed(1))
    await jump(B.limit)
    assert.ok(copy.result)
    await Promise.all(peers.map(({ room: r }) => r.leave()))
    await until(
      () => !matchMaker.getLocalRoomById(code) && !room.clock.running && !sockets.size,
      'Pokój pozostał aktywny',
    )
    assert.equal(intervals().length, 0)
  },
)
