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

// Optional equal teams, e.g. 3x3x3. Measure one network client and real
// server-controlled teammates and opponents in each room.
const formation = process.argv[process.argv[2] === 'child' ? 6 : 4] || ''
const teams = formation.toLowerCase().split(/[x×]/).map(Number)
const size = teams[0]
const slots = size * teams.length
if (
  formation &&
  (!Number.isInteger(size) ||
    size < 2 ||
    teams.length < 2 ||
    teams.some((n) => n !== size) ||
    slots > MAX_PLAYERS)
)
  throw Error('Podaj równe drużyny do 10 psów łącznie, np. 3x3, 4x4 lub 3x3x3.')
const seats = formation ? 1 : MAX_PLAYERS

class LoadRoom extends ParkRoom {
  override onJoin(client: Parameters<ParkRoom['onJoin']>[0], opts: unknown) {
    super.onJoin(client, opts)
    if (this.game.players.length !== seats) return
    const m = this.game
    if (formation) {
      if (
        command(m, 0, { type: 'format', lineup: { slots, size } }) ||
        command(m, 0, { type: 'ready', breed: 'lab', trait: m.traits[0] }) ||
        command(m, 0, { type: 'start' }) ||
        m.players.filter((p) => p.bot).length !== slots - 1
      )
        throw Error('Nie udało się zebrać drużyn.')
      advance(m, ticks(3))
      this.publish()
      return
    }
    for (const p of m.players) command(m, p.hero.id, { type: 'ready', breed: 'lab', trait: m.traits[0] })
    advance(m, ticks(3))
    for (const p of m.players) {
      const s = p.hero.id
      command(m, s, { type: 'build', kind: 'water', at: at(s, 1, 10, MAX_PLAYERS) })
      command(m, s, { type: 'build', kind: 'water', at: at(s, -1, 9, MAX_PLAYERS) })
      command(m, s, { type: 'drop' })
    }
    if (m.towers.length !== 30) throw Error('Niepełny pokój')
    advance(m, ticks(5))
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
  lastSendMs: number
  pending: number
  oldestPendingMs: number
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
    for (let i = 0; i < seats; i++) {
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
  // Anchor each batch to the same clock. A small delay on each setInterval
  // callback used to consume the final second reserved for acknowledgements.
  const start = performance.now()
  const end = start + duration * 1000
  let lastSend = start
  for (let n = 1; n <= (duration - 1) * 5; n++) {
    await delay(Math.max(0, start + n * 200 - performance.now()))
    if (performance.now() >= end) break
    for (const c of conns) {
      const seq = ++c.seq
      // Like a held joystick. Every 4 s the direction changes.
      const cmd = {
        type: 'steer',
        direction: at(c.id, 0, Math.floor((seq - 1) / 20) % 2 ? 1 : -1, slots || MAX_PLAYERS),
      }
      c.room.send('command', { v: VERSION, round: 1, seq, cmd })
      c.sent.set(seq, performance.now())
      commands++
    }
    lastSend = performance.now()
  }
  await delay(Math.max(0, end - performance.now()))
  measuring = false
  const stopped = performance.now()
  let pending = 0,
    oldest = stopped
  for (const c of conns) {
    pending += c.sent.size
    for (const sent of c.sent.values()) oldest = Math.min(oldest, sent)
  }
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
    lastSendMs: Math.round(lastSend - start),
    pending,
    oldestPendingMs: Math.round(stopped - oldest),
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
      formation,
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
        ...(formation ? { formation, bots: rooms * (slots - 1) } : {}),
        duration,
        inputsHz: 5,
        framesHz: +(sum('updates') / (duration * sum('users'))).toFixed(2),
        worstGroupP95Ms: max('p95'),
        worstGroupP99Ms: max('p99'),
        ack95ms: max('delay95'),
        commands: sum('commands'),
        acks: sum('acks'),
        pending: sum('pending'),
        oldestPendingMs: max('oldestPendingMs'),
        lastSendMs: max('lastSendMs'),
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
