import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import {
  siteResponse,
  VERSION as v,
  type SiteRequest,
  type Command,
  type Frame,
} from '@friendly/protocol'
import { at, replay, lampFor, ticks } from '@friendly/sim'

const address = process.argv[2]
if (!address?.startsWith('https://')) throw Error('Podaj adres HTTPS własnego wdrożenia Sites.')
const origin = new URL(address).origin
const timings: number[] = []
const minInterval = 100
const rates: number[] = []
const commandTimes: number[] = []
let transfers = 0,
  deltas = 0
async function request(op: SiteRequest) {
  const before = performance.now()
  const response = await fetch(origin + '/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(op),
    signal: AbortSignal.timeout(11000),
  })
  const raw = await response.json()
  if (!response.ok) {
    const order =
      op.type === 'pulse' ? (op.packets[0]?.cmd.type ?? 'poll') + ' at tick ' + op.tick : op.type
    throw Error(String(response.status) + ' ' + raw.error + ' on ' + order)
  }
  const elapsed = performance.now() - before
  if (op.type === 'pulse') {
    if (op.packets.length) commandTimes.push(elapsed)
    else timings.push(elapsed)
  }
  return siteResponse.parse(raw)
}
const host = await request({ type: 'create', name: 'Spacer 1', capacity: 10, v })
const code = host.code
type Member = { token: string; frame: Frame; seq: number }
const visitors: Member[] = [{ token: host.token!, frame: host.frame!, seq: 0 }]
async function update(a: Member, cmd?: Command, full = false) {
  const f = a.frame
  const p = await request({
    type: 'pulse',
    v,
    code,
    token: a.token,
    round: f.match.round,
    rev: full ? -1 : f.rev,
    tick: f.match.tick,
    packets: cmd ? [{ v, round: f.match.round, seq: ++a.seq, cmd }] : [],
  })
  assert.deepEqual(p.rejected, [])
  if (p.frame) {
    a.frame = p.frame
    transfers++
  } else {
    assert.ok(p.delta)
    assert.ok(replay(f, p.delta))
    deltas++
  }
}
const everyone = (fn: (m: Member, i: number) => Promise<void>) => Promise.all(visitors.map(fn))
const leave = (a: Member) => request({ type: 'exit', v, code, token: a.token })
const percentile = (v: number[], n: number) =>
  Math.round([...v].sort((a, b) => a - b)[Math.floor((v.length - 1) * n)])
try {
  for (let i = 1; i < 10; i++) {
    const r = await request({ type: 'join', v, name: 'Spacer ' + (i + 1), code })
    visitors.push({ token: r.token!, frame: r.frame!, seq: 0 })
    if (i === 5) await everyone((a) => update(a))
  }
  assert.equal(new Set(visitors.map((a) => a.token)).size, 10)
  await assert.rejects(request({ v, type: 'join', code, name: 'Poza limitem' }), /409 full/)
  await everyone((a) => update(a, { type: 'ready', breed: 'lab', trait: a.frame.match.traits[0] }))
  await everyone((a) => update(a))
  const phases = visitors.map(({ frame: f }) => [
    f.side,
    f.match.phase,
    f.match.players.filter((p) => p.ready).length,
    f.connected.filter(Boolean).length,
    f.match.tick,
  ])
  assert.ok(
    visitors.every((a) => a.frame.match.phase === 'countdown'),
    JSON.stringify(phases),
  )
  const start = performance.now()
  while (visitors.some((a) => a.frame.match.tick < 0)) {
    await delay(350)
    await everyone((a) => update(a))
  }
  await everyone((a, i) => update(a, { type: 'steer', direction: at(i, 0, -1, 10) }))
  await everyone((a, i) => update(a, { type: 'build', kind: 'water', at: at(i, 1.35, 10.43, 10) }))
  await everyone((a) => update(a, undefined, true))
  assert.ok(
    visitors.every(
      (a) => a.frame.match.towers.length === 10 && a.frame.match.players.every((p) => p.coins === 120),
    ),
  )
  const stamped = visitors.map((a) => a.frame.match.tick)
  const skew = Math.max(...stamped) - Math.min(...stamped)
  await everyone(async (a, i) => {
    await delay(i * 30)
    const was = performance.now()
    let responses = 0,
      lastStick = -Infinity,
      dropped = false,
      marked = false,
      claimed = false,
      visited = false
    while (a.frame.match.tick < ticks(31)) {
      const t = performance.now()
      const m = a.frame.match,
        me = m.players[i],
        target = (i + 1) % 10
      const lamp = lampFor(m, target)
      let cmd: Command | undefined
      if (m.tick < ticks(3)) {
        if (t - lastStick >= 180) {
          cmd = { type: 'steer', direction: at(i, 0, -1, 10) }
          lastStick = t
        }
      } else if (!dropped) {
        cmd = { type: 'drop' }
        dropped = true
      } else if (!marked) {
        cmd = { type: 'interact', target: 3 * i }
        marked = true
      } else if (!claimed && me.marks >= 1) {
        cmd = { type: 'interact', target: lamp.id }
        claimed = true
      } else if (!visited && lamp.owner === i) {
        cmd = { type: 'prank', target, kind: 'bark' }
        visited = true
      }
      await update(a, cmd)
      assert.ok(a.frame.connected.every(Boolean))
      responses++
      await delay(Math.max(0, minInterval - (performance.now() - t)))
    }
    rates.push((1000 * responses) / (performance.now() - was))
  })
  await everyone((a) => update(a, undefined, true))
  for (const a of visitors) {
    const m = a.frame.match
    assert.ok(
      m.players.every((p) => p.patience === 86 && p.raids === 1 && p.marks === 2),
      JSON.stringify(m.players.map((p) => [p.patience, p.raids, p.marks, p.hero.intent.type])),
    )
    assert.equal(m.towers.filter((t) => t.kind === 'water').length, 10)
    assert.equal(m.places.filter((o) => o.kind === 'tree' && o.owner !== null).length, 10)
  }
  console.log(
    JSON.stringify({
      users: 10,
      pranks: 10,
      marks: 20,
      sprinklers: 10,
      eleventh: 'rejected',
      commands: commandTimes.length,
      skewMs: skew * 50,
      realtimeSeconds: Math.round((performance.now() - start) / 1000),
      full: transfers,
      deltas,
      requestedIntervalMs: minInterval,
      meanHz: Number((rates.reduce((sum, hz) => sum + hz, 0) / rates.length).toFixed(2)),
      slowestHz: Number(Math.min(...rates).toFixed(2)),
      p50Ms: percentile(timings, 0.5),
      p95Ms: percentile(timings, 0.95),
      concurrentCommandP95Ms: percentile(commandTimes, 0.95),
    }),
  )
} finally {
  for (const visitor of visitors) await leave(visitor).catch(() => {})
}
