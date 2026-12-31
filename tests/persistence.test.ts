import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  frameSchema,
  siteResponse,
  VERSION as v,
  type Command,
  type Packet,
  type SiteRequest,
} from '@friendly/protocol'
import { ticks } from '@friendly/sim'
import { diskArchive } from '../apps/server/src/archive'
import {
  newRoom,
  enter,
  issue,
  expire,
  leave,
  view,
  applyRequest,
  type StoredRoom,
  GRACE,
} from '../apps/server/src/edge-room'
import site, { exchange } from '../apps/server/src/site'

const start = 1_000_000
const code = 'KOTK23'
function send(r: StoredRoom, key: string, cmd: Command, now = start) {
  const s = r.seats.findIndex((t) => t.hash === key)
  return issue(r, key, { v, round: r.game.round, seq: r.game.players[s].seq + 1, cmd }, now)
}
function room(names = ['Saba', 'Bolek'], cap = names.length) {
  const r = newRoom(23, names[0], cap, names[0], start)
  names.slice(1).forEach((name) => enter(r, name, name, start))
  return r
}
function ready(r: StoredRoom) {
  for (const s of r.seats)
    assert.equal(send(r, s.hash, { type: 'ready', breed: 'lab', trait: r.game.traits[0] }), null)
  if (r.game.phase === 'select')
    assert.equal(send(r, r.seats[r.game.host].hash, { type: 'start' }), null)
  assert.equal(r.game.phase, 'countdown')
}
test('Najdłużej obecny przejmuje rolę gospodarza w poczekalni i w trakcie gry', () => {
  const r = room(['Saba', 'Bolek', 'Figa', 'Azor'], 10)
  leave(r, 0, start + 100)
  assert.deepEqual(
    r.game.players.map((p) => p.name),
    ['Bolek', 'Figa', 'Azor'],
  )
  assert.equal(r.game.host, 0)
  assert.equal(send(r, 'Figa', { type: 'start' }), 'host')
  ready(r)
  expire(r, start + 8500, false)
  leave(r, 0, start + 8500)
  assert.equal(r.seats[r.game.host].hash, 'Figa')
  enter(r, 'Bolek', 'X', start + 17000)
  assert.equal(r.seats[r.game.host].hash, 'Figa')
  leave(r, 1, start + 18000)
  assert.equal(r.seats[r.game.host].hash, 'Azor')
  expire(r, start + 18000 + GRACE + 1, false)
  assert.ok(r.game.players[1].left)
  assert.equal(r.game.phase, 'game')
  r.game.tick = ticks(720) - 1
  expire(r, start + 18000 + GRACE + 101, false)
  for (const name of ['Bolek', 'Azor']) assert.equal(send(r, name, { type: 'rematch' }), null)
  assert.equal(r.game.players.length, 2)
  assert.equal(r.seats[r.game.host].hash, 'Azor')
  assert.equal(r.game.phase, 'select')
})
test('Po ponownym otwarciu bazy SQLite pierwszy wracający decyduje, czas rusza dopiero po drugim', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'friendly-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'rooms.sqlite')
  const r = room(['Saba', 'Bolek'], 10)
  ready(r)
  const now = start + 45670
  expire(r, now, false)
  assert.equal(send(r, 'Saba', { type: 'build', kind: 'water', at: { x: 1, y: 10 } }, now), null)
  assert.equal(send(r, 'Bolek', { type: 'send', kind: 'husky' }, now), null)
  r.game.players[1].choices = ['skin', 'teeth', 'fetch']
  r.game.players[1].pending = 1
  leave(r, 0, now)
  leave(r, 1, now + 1)
  assert.equal(r.asleep, true)
  const original = structuredClone(r.game)
  diskArchive(file).save(code, r)
  const next = diskArchive(file).read(code)!
  const later = start + 10 * 24 * 3600 * 1000
  expire(next, later)
  assert.deepEqual(next.game, original)
  enter(next, 'Bolek', 'Nowa nazwa', later)
  assert.deepEqual(view(next, 0).saved, { tick: original.tick, players: 2, available: true })
  assert.equal(next.game.host, 0)
  assert.equal(send(next, 'Bolek', { type: 'restore' }, later), null)
  assert.equal(next.waiting, true)
  assert.equal(next.game.host, 1)
  assert.equal(send(next, 'Bolek', { type: 'send', kind: 'puppy' }, later), 'wait')
  expire(next, later + 240000, false)
  assert.deepEqual(next.game, original)
  assert.equal(enter(next, 'Saba', 'Saba', later + 240000), 0)
  assert.equal(next.waiting, false)
  expire(next, later + 241000, false)
  assert.equal(next.game.tick, original.tick + 20)
  assert.equal(next.game.players[1].name, 'Bolek')
  assert.deepEqual(next.game.players[1].choices, original.players[1].choices)
  assert.equal(next.game.towers.length, 1)
  frameSchema.parse(view(next, 1))
})
test('Powrót obu graczy, zmiana gospodarza podczas decyzji i nowa czysta gra pod tym samym kodem', () => {
  const r = room()
  ready(r)
  expire(r, start + 60000, false)
  leave(r, 0, start + 60000)
  leave(r, 1, start + 60000)
  const before = structuredClone(r.game)
  const later = start + 9000000
  enter(r, 'Bolek', 'Bolek', later)
  enter(r, 'Saba', 'Saba', later + 1)
  assert.equal(send(r, 'Saba', { type: 'restore' }, later + 1), 'host')
  assert.equal(send(r, 'Saba', { type: 'fresh' }, later + 1), 'host')
  assert.equal(send(r, 'Bolek', { type: 'start' }, later + 1), 'wait')
  leave(r, 0, later + 2)
  assert.equal(r.seats[r.game.host].hash, 'Saba')
  assert.equal(send(r, 'Saba', { type: 'fresh' }, later + 3), null)
  assert.notEqual(r.game.seed, before.seed)
  assert.equal(r.game.tick, -ticks(3))
  assert.equal(r.game.phase, 'select')
  assert.equal(r.game.capacity, 2)
  assert.equal(r.saved, null)
  assert.equal(r.game.players[0].coins, 200)
  assert.deepEqual(r.game.dogs, [])
  assert.equal(enter(r, 'Nowy', 'Nowy', later + 4), 1)
  ready(r)
})
test('Utrata wszystkich połączeń naraz zatrzymuje mecz. Obcy nie odzyskuje cudzych psów z linku', () => {
  const r = room()
  ready(r)
  expire(r, start + 3600)
  r.seats.forEach((s) => (s.seen = start + 3600))
  expire(r, start + 86400000)
  assert.equal(r.asleep, true)
  assert.equal(r.game.phase, 'prep')
  assert.equal(r.game.result, null)
  const tick = r.game.tick
  enter(r, 'Nowy', 'Nowy', start + 86400000)
  assert.equal(view(r, 0).saved?.available, false)
  assert.equal(send(r, 'Nowy', { type: 'restore' }), 'away')
  leave(r, 0, start + 86400001)
  enter(r, 'Saba', 'Saba', start + 86400002)
  assert.equal(view(r, 0).saved?.tick, tick)
  assert.equal(view(r, 0).saved?.available, true)
})
test('Spóźniona wiadomość po wyjściu nie wybudza pokoju ani nie przejmuje roli gospodarza', () => {
  const r = room()
  ready(r)
  const now = start + 30400
  expire(r, now, false)
  leave(r, 0, now)
  leave(r, 1, now)
  assert.throws(
    () =>
      applyRequest(
        r,
        { type: 'pulse', v, code, token: crypto.randomUUID(), tick: 0, round: 0, rev: -1, packets: [] },
        'Saba',
        now + 10,
      ),
    /expired/,
  )
  assert.ok(r.asleep)
})
// Exercise the exact SQL and optimistic concurrency code with a temporary local
// SQLite database. Only the small D1 promise interface is adapted.
function dbForTest() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('drizzle/0000_rooms.sql', 'utf8'))
  return {
    prepare(sql: string) {
      const stmt = db.prepare(sql)
      let args: (number | string)[] = []
      return {
        bind(...data: (number | string)[]) {
          args = data
          return this
        },
        async first<T>() {
          return (stmt.get(...args) ?? null) as T | null
        },
        async run() {
          return { meta: { changes: Number(stmt.run(...args).changes) } }
        },
      }
    },
  }
}
test('Sites · dziesięć równoległych prób dołączenia, limit, współbieżne zapisy i jedno obciążenie za zakup', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: start })
  const db = dbForTest()
  const call = async (op: SiteRequest) => siteResponse.parse(await exchange(db, op, 'test'))
  const host = await call({ type: 'create', capacity: 10, name: 'Gracz 1', v })
  const code = host.code
  const all = await Promise.allSettled(
    Array.from({ length: 10 }, (_, i) => call({ type: 'join', name: 'Pies ' + (i + 2), code, v })),
  )
  assert.equal(all.filter((a) => a.status === 'rejected' && a.reason.message === 'full').length, 1)
  const tickets = [
    host.token!,
    ...all.flatMap((a) => (a.status === 'fulfilled' ? [a.value.token!] : [])),
  ]
  assert.equal(new Set(tickets).size, 10)
  const pulse = (token: string, ...packets: Packet[]) =>
    call({ type: 'pulse', v, code, token, round: 0, rev: -1, tick: 0, packets })
  const trait = host.frame!.match.traits[1]
  await Promise.all(
    tickets.map((token) =>
      pulse(token, { seq: 1, v, round: 1, cmd: { type: 'ready', trait, breed: 'chi' } }),
    ),
  )
  const last = (await pulse(tickets[9])).frame!
  assert.equal(last.match.phase, 'countdown')
  assert.equal(last.match.players.length, 10)
  assert.equal(
    last.match.players.every((p) => p.ready),
    true,
  )
  assert.ok(!JSON.stringify(last).includes(tickets[1]))
  t.mock.timers.tick(3500)
  const build: Packet = {
    seq: 2,
    round: 1,
    v,
    cmd: { type: 'build', kind: 'water', at: { x: 1, y: 10 } },
  }
  const buys = await Promise.all([pulse(tickets[0], build), pulse(tickets[0], build)])
  assert.equal(buys.flatMap((a) => a.rejected).filter((x) => x.reason === 'duplicate').length, 1)
  const confirmed = (await pulse(tickets[1])).frame!.match
  assert.equal(confirmed.players[0].coins, 120)
  assert.equal(confirmed.towers.length, 1)
  await call({ type: 'exit', v, code, token: tickets[0] })
  assert.equal((await pulse(tickets[1])).frame!.match.host, 1)
})
test('Sites · walidacja żądania, źródła i limitu tworzenia pokojów', async () => {
  const DB = dbForTest()
  const post = (op: unknown, origin = 'https://gra.local') =>
    site.fetch(
      new Request('https://gra.local/api/rooms', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(op),
      }),
      { DB },
    )
  const op = { type: 'create', v, capacity: 2, name: 'A' }
  assert.equal((await post(op, 'https://obcy.local')).status, 403)
  assert.equal((await post({ ...op, capacity: 11 })).status, 400)
  assert.equal((await post({ ...op, capacity: 1 })).status, 400)
  assert.equal((await post({ ...op, name: 'A'.repeat(21) })).status, 400)
  for (let i = 0; i < 12; i++) assert.equal((await post(op)).status, 200)
  assert.equal((await post(op)).status, 429)
})
test('Wyjście wykryte po zaniku sygnału nie pozwala starej karcie wznowić gry w tle', () => {
  const r = room()
  ready(r)
  const now = start + 8000
  expire(r, now)
  assert.ok(r.asleep)
  const token = crypto.randomUUID()
  applyRequest(r, { v, code, token, type: 'exit' }, 'Saba', now + 1)
  assert.throws(
    () =>
      applyRequest(
        r,
        { v, code, token, type: 'pulse', rev: -1, round: 0, tick: 0, packets: [] },
        'Saba',
        now + 2,
      ),
    /expired/,
  )
  assert.equal(r.asleep, true)
  enter(r, 'Saba', 'Saba', now + 5)
  assert.ok(view(r, 0).saved?.available)
})
