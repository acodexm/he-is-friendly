// A loopback-only benchmark. No time acceleration or fixture commands in the real service.
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import { Client, type Room } from '@colyseus/sdk'
import { MAX_PLAYERS, VERSION, type Frame, type Delta } from '@friendly/protocol'
import { advance, at, command, ticks } from '@friendly/sim'
import { makeServer } from '../apps/server/src/server'
import { ParkRoom } from '../apps/server/src/room'
import { diskArchive } from '../apps/server/src/archive'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

class LoadRoom extends ParkRoom {
  override onJoin(client: Parameters<ParkRoom['onJoin']>[0], opts: unknown) {
    super.onJoin(client, opts)
    if (this.game.players.length !== MAX_PLAYERS) return
    const m = this.game
    for (const p of m.players) command(m, p.hero.id, { type: 'ready', breed: 'lab', trait: m.traits[0] })
    advance(m, ticks(3))
    for (const p of m.players) {
      const s = p.hero.id
      command(m, s, { type: 'build', kind: 'water', at: at(s, 1, 10, MAX_PLAYERS) })
      command(m, s, { type: 'build', kind: 'water', at: at(s, -1, 9, MAX_PLAYERS) })
      command(m, s, { type: 'build', kind: 'poop', at: at(s, 0, 9, MAX_PLAYERS) })
    }
    advance(m, ticks(40))
    this.publish()
  }
}
type Summary = {
  updates: number
  users: number
  missed: number
  p95: number
  p99: number
  commands: number
  acks: number
  rejected: number
  delay95: number
}
const pct = (v: number[], q: number) =>
  Math.round(v.sort((a, b) => a - b)[Math.floor(v.length * q)] ?? 0)
async function clients(url: string, rooms: number, duration: number) {
  const conns: { room: Room; id: number; t: number; seq: number; sent: Map<number, number> }[] = []
  let measuring = false,
    updates = 0,
    commands = 0,
    acks = 0,
    missed = 0,
    rejected = 0
  const gaps: number[] = [],
    lags: number[] = []
  async function group() {
    let code = ''
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const client = new Client(url),
        params = { name: 'Pies ' + i, v: VERSION }
      const room =
        i === 0
          ? await client.create('park', { ...params, capacity: MAX_PLAYERS })
          : await client.joinById(code, params)
      code = room.roomId
      const c = { room, id: i, t: 0, seq: 0, sent: new Map<number, number>() }
      conns.push(c)
      function note(seq: number) {
        if (!measuring) return
        const now = performance.now()
        if (c.t) gaps.push(now - c.t)
        updates++
        c.t = now
        for (const [key, at] of c.sent)
          if (key <= seq) {
            lags.push(now - at)
            c.sent.delete(key)
            acks++
          }
      }
      room.onMessage('frame', (f: Frame) => note(f.match.players[f.side].seq))
      room.onMessage('delta', (d: Delta) =>
        note(d.changes.findLast((x) => x.side === i)?.packet.seq ?? 0),
      )
      room.onMessage('reject', (e) => {
        if (measuring) {
          rejected++
          c.sent.delete(e.seq)
        }
      })
      room.onDrop(() => {
        if (measuring) missed++
      })
    }
  }
  for (let i = 0; i < rooms; i += 3)
    await Promise.all(Array.from({ length: Math.min(3, rooms - i) }, group))
  process.send?.('ready')
  await once(process, 'message')
  measuring = true
  let n = 0
  const send = setInterval(() => {
    for (const c of conns) {
      const seq = ++c.seq
      const cmd =
        seq % 6 === 0
          ? { type: 'send', kind: 'puppy', target: (c.id + 1) % MAX_PLAYERS }
          : { type: 'move', to: at(c.id, 0, seq % 2 ? 7 : 4, MAX_PLAYERS) }
      c.room.send('command', { v: VERSION, round: 1, seq, cmd })
      c.sent.set(seq, performance.now())
      commands++
    }
    if (++n >= duration - 1) clearInterval(send)
  }, 1000)
  await delay(duration * 1000)
  measuring = false
  clearInterval(send)
  const summary: Summary = {
    updates,
    users: conns.length,
    missed,
    p95: pct(gaps, 0.95),
    p99: pct(gaps, 0.99),
    commands,
    acks,
    rejected,
    delay95: pct(lags, 0.95),
  }
  process.send?.(summary)
  await once(process, 'message')
  await Promise.all(conns.map((c) => c.room.leave()))
}
async function run(rooms: number, duration: number) {
  if (!Number.isInteger(rooms) || rooms < 1 || !Number.isInteger(duration) || duration < 3)
    throw Error('Podaj liczbę pokoi i czas w pełnych sekundach (minimum 3).')
  const dir = mkdtempSync(join(tmpdir(), 'friendly-load-'))
  const { server, http } = await makeServer({
    archive: diskArchive(join(dir, 'rooms.sqlite')),
    room: LoadRoom,
    requestsPerMinute: rooms * 20,
    createsPerMinute: rooms + 1,
  })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const a = http.address()
  if (typeof a !== 'object' || !a) throw Error('port')
  const workers = Math.min(4, rooms)
  const clients = Array.from({ length: workers }, (_, i) =>
    fork(fileURLToPath(import.meta.url), [
      'child',
      'http://127.0.0.1:' + a.port,
      String(Math.floor(rooms / workers) + Number(i < rooms % workers)),
      String(duration),
    ]),
  )
  try {
    await Promise.all(clients.map((c) => once(c, 'message')))
    const monitor = monitorEventLoopDelay({ resolution: 10 })
    monitor.enable()
    const initial = process.cpuUsage()
    const samples = await Promise.all(
      clients.map(async (c) => {
        c.send('start')
        return (await once(c, 'message'))[0] as Summary
      }),
    )
    const cpu = process.cpuUsage(initial)
    monitor.disable()
    const sum = (k: keyof Summary) => samples.reduce((n, s) => n + s[k], 0)
    const max = (k: keyof Summary) => Math.max(...samples.map((s) => s[k]))
    console.log(
      JSON.stringify({
        rooms,
        users: sum('users'),
        duration,
        framesHz: +(sum('updates') / (duration * sum('users'))).toFixed(2),
        worstGroupP95Ms: max('p95'),
        worstGroupP99Ms: max('p99'),
        ack95ms: max('delay95'),
        commands: sum('commands'),
        acks: sum('acks'),
        rejected: sum('rejected'),
        drops: sum('missed'),
        serverCpuPercent: Math.round((cpu.system + cpu.user) / duration / 1e4),
        eventLoopP99Ms: Math.round(monitor.percentile(99) / 1e6),
        rssMB: Math.round(process.memoryUsage.rss() / 1048576),
      }),
    )
    await Promise.all(
      clients.map(async (c) => {
        c.send('stop')
        await once(c, 'exit')
      }),
    )
  } finally {
    for (const c of clients) if (c.exitCode === null) c.kill()
    await server.gracefullyShutdown(false)
    rmSync(dir, { recursive: true, force: true })
  }
}
if (process.argv[2] === 'child') {
  await clients(process.argv[3], Number(process.argv[4]), Number(process.argv[5]))
  process.exit(0)
} else await run(Number(process.argv[2] ?? 10), Number(process.argv[3] ?? 30))
