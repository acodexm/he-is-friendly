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
import { ticks, lampFor, pos } from '@friendly/sim'
import { upgradeRoom } from '../apps/server/src/upgrade'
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
  assert.equal(send(r, 'Bolek', { type: 'drop' }, now), null)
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
  assert.equal(send(next, 'Bolek', { type: 'drop' }, later), 'wait')
  expire(next, later + 240000, false)
  assert.deepEqual(next.game, original)
  assert.equal(enter(next, 'Saba', 'Saba', later + 240000), 0)
  assert.equal(next.waiting, false)
  expire(next, later + 241000, false)
  assert.equal(next.game.tick, original.tick + 20)
  assert.equal(next.game.players[1].name, 'Bolek')
  assert.deepEqual(next.game.players[1].choices, original.players[1].choices)
  assert.equal(next.game.towers.length, 2)
  assert.equal(next.game.towers[1].kind, 'poop')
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
  assert.deepEqual(r.game.towers, [])
  assert.ok(!('dogs' in r.game))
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
  assert.equal(r.game.phase, 'game')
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
function dbForTest(beforeCommit?: () => Promise<void>) {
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
          if (sql.includes('WHERE code=? AND revision=?')) await beforeCommit?.()
          return { meta: { changes: Number(stmt.run(...args).changes) } }
        },
      }
    },
  }
}
// Previous wire format, including current grid slots that now block a prank.
function legacy(r: StoredRoom) {
  const m = r.game
  return {
    ...r,
    game: {
      ...m,
      v: 3,
      dogs: [{ kind: 'puppy', id: 33 }],
      nextId: 34,
      players: m.players.map(
        ({
          guardedUntil: _until,
          lastRaid: _raid,
          hero: { dropAt: _drop, immune: _immune, ...hero },
          ...p
        }) => ({
          ...p,
          hero: { ...hero, intent: { type: 'attack', target: 33 } },
          perks: ['pack'],
          choices: ['race', 'zoom', 'tank'],
          puppies: 1,
          sprinklers: 3,
          income: 5,
        }),
      ),
      places: m.places.map(({ gateOf: _gate, ...p }) => ({
        ...p,
        owner: p.kind === 'lamp' ? null : p.owner,
      })),
      towers: [pos(0, 8), pos(-1, 10), pos(1, 9), pos(0, 11), pos(1, 8)].map((q, i) => ({
        id: 20 + i,
        kind: i === 4 ? 'poop' : 'water',
        pos: q,
        side: 0,
        up: false,
        uses: 1,
        spent: 80,
        readyAt: 0,
        off: 0,
      })),
    },
  }
}
test('Zapis v3 na dysku zachowuje czas, graczy i teren. Za usunięte budowle przysługuje zwrot', (t) => {
  const r = room()
  ready(r)
  expire(r, start + 45000, false)
  r.game.places[0].owner = 1
  r.game.players[1].patience = 66
  const dir = mkdtempSync(join(tmpdir(), 'game-v3-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const filename = join(dir, 'rooms.sqlite')
  const archive = diskArchive(filename)
  const db = new DatabaseSync(filename)
  db.prepare('INSERT INTO rooms(code,version,data) VALUES(?,?,?)').run(
    code,
    3,
    JSON.stringify(legacy(r)),
  )
  db.close()
  const restored = archive.read(code)!,
    m = restored.game
  assert.equal(m.v, v)
  assert.equal(m.tick, r.game.tick)
  assert.equal(m.random, r.game.random)
  assert.equal(m.places[0].owner, 1)
  assert.equal(m.players[1].patience, 66)
  assert.equal(lampFor(m, 1).owner, 1)
  assert.equal(m.players[0].hero.intent.type, 'idle')
  assert.equal('dogs' in m, false)
  assert.equal(m.towers.length, 3)
  assert.equal(m.players[0].coins, r.game.players[0].coins + 160)
  assert.deepEqual(m.players[1].perks, ['sip'])
  assert.deepEqual(m.players[0].choices, ['nimble', 'zoom', 'tank'])
  assert.deepEqual(restored.log.changes, [])
  const before = structuredClone(restored)
  upgradeRoom(restored)
  assert.deepEqual(restored, before)
  enter(restored, 'Bolek', 'Bolek', start + 3600000)
  assert.equal(send(restored, 'Bolek', { type: 'restore' }, start + 3600001), null)
  assert.equal(restored.waiting, true)
  enter(restored, 'Saba', 'Saba', start + 3600002)
  assert.equal(restored.waiting, false)
  assert.equal(restored.game.host, 1)
  assert.equal(restored.game.tick, m.tick)
  frameSchema.parse(view(restored, 0))
})

test('Decyzja o wznowieniu po aktualizacji wczytuje także drugi zapis v3', () => {
  const playing = room()
  ready(playing)
  expire(playing, start + 6500, false)
  const lobby = legacy(room(['Bolek'], 2))
  const stored = {
    ...lobby,
    saved: { game: legacy(playing).game, hashes: ['Saba', 'Bolek'] },
  } as unknown as StoredRoom
  upgradeRoom(stored)
  assert.equal(stored.saved!.game.v, v)
  assert.equal(stored.game.v, v)
  assert.equal(send(stored, 'Bolek', { type: 'restore' }), null)
  assert.equal(stored.game.tick, playing.game.tick)
  assert.equal(stored.game.phase, 'game')
  assert.equal(stored.waiting, true)
  frameSchema.parse(view(stored, 1))
})

test('Sites · stare polecenie wysyłki w kolejce nie blokuje nowej komendy', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: start })
  const db = dbForTest()
  const host = await exchange(db, { type: 'create', capacity: 2, name: 'Saba', v }, 'test')
  await exchange(db, { type: 'join', code: host.code, name: 'Bolek', v }, 'test')
  const row = await db
    .prepare('SELECT payload FROM live_rooms WHERE code=?')
    .bind(host.code)
    .first<{ payload: string }>()
  const r = JSON.parse(row!.payload) as StoredRoom
  ready(r)
  r.game.tick = ticks(10)
  r.game.phase = 'game'
  const queue = [
    {
      hash: r.seats[0].hash,
      at: start,
      packets: [{ seq: 2, round: 1, v: 3, cmd: { type: 'send', kind: 'puppy' } }],
    },
  ]
  await db
    .prepare('UPDATE live_rooms SET payload=? WHERE code=?')
    .bind(JSON.stringify({ ...legacy(r), queue }), host.code)
    .run()
  const pulse = {
    type: 'pulse' as const,
    v,
    code: host.code,
    token: host.token!,
    round: 1,
    rev: -1,
    tick: ticks(10),
  }
  const press: Packet = { seq: 2, v, round: 1, cmd: { type: 'drop' } }
  const answer = await exchange(db, { ...pulse, packets: [press] }, 'test')
  assert.deepEqual(answer.rejected, [])
  const read = await exchange(db, { ...pulse, packets: [] }, 'test')
  assert.deepEqual(answer.frame, read.frame)
  assert.equal(read.frame!.match.towers.filter((t) => t.kind === 'poop').length, 1)
  frameSchema.parse(read.frame)
})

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

test('Jeden człowiek i siedem botów w pokoju 4 × 4. Boty nie głosują za gospodarza i nie blokują uśpienia', () => {
  const r = room(['Figa'], 10)
  assert.equal(send(r, 'Figa', { type: 'format', lineup: { size: 4, slots: 8 } }), null)
  ready(r)
  expire(r, start + 58_000, false)
  const before = structuredClone(r.game)
  assert.equal(r.seats.length, 1)
  assert.equal(r.game.players.length, 8)
  assert.equal(view(r, 0).connected.filter(Boolean).length, 8)
  assert.ok(r.game.players.slice(1).some((p) => p.marks > 0))
  frameSchema.parse(view(r, 0))
  const time = start + 59_000
  leave(r, 0, time)
  assert.equal(r.asleep, true)
  expire(r, time + 9_000_000, false)
  enter(r, 'Figa', 'Nowy nick', time + 9_000_000)
  assert.equal(view(r, 0).saved?.players, 8)
  assert.equal(send(r, 'Figa', { type: 'restore' }, time + 9_000_000), null)
  assert.equal(r.waiting, false)
  assert.deepEqual(r.game, before)
  frameSchema.parse(view(r, 0))
  expire(r, time + 9_001_000, false)
  assert.equal(r.game.tick, before.tick + ticks(1))
  leave(r, 0, time + 9_001_000)
  enter(r, 'Figa', 'X', time + 9_002_000)
  assert.equal(send(r, 'Figa', { type: 'fresh' }, time + 9_002_000), null)
  assert.equal(r.game.players.length, 1)
  assert.equal(r.game.capacity, 10)
  assert.equal(r.game.lineup.slots, 0)
})
test('Po zmianie gospodarza 3 × 3 × 3 zachowuje strony i boty. Rewanż odtwarza skład bez fałszywych połączeń', () => {
  const r = room(['Figa', 'Azor', 'Luka'], 10)
  assert.equal(send(r, 'Figa', { type: 'format', lineup: { slots: 9, size: 3 } }), null)
  assert.equal(send(r, 'Luka', { type: 'team', player: 2, team: 0 }), null)
  ready(r)
  expire(r, start + 4400, false)
  const teams = r.game.players.map((p) => p.team)
  leave(r, 0, start + 4500)
  assert.equal(r.game.host, 1)
  leave(r, 1, start + 4600)
  assert.equal(r.game.host, 2)
  leave(r, 2, start + 4900)
  const now = start + 1_000_000
  enter(r, 'Luka', 'Inna', now)
  enter(r, 'Figa', 'Figa', now)
  assert.equal(send(r, 'Luka', { type: 'restore' }, now), null)
  assert.equal(r.game.host, 2)
  assert.equal(enter(r, 'Azor', 'A', now + 1000), 1)
  assert.deepEqual(
    view(r, 1).match.players.map((p) => p.team),
    teams,
  )
  assert.equal(r.seats.length, 3)
  frameSchema.parse(view(r, 1))
  expire(r, now + 750_000, false)
  assert.equal(r.game.phase, 'result')
  for (const name of ['Figa', 'Luka', 'Azor'])
    assert.equal(send(r, name, { type: 'rematch' }, now + 750_010), null)
  assert.equal(r.game.players.length, 3)
  assert.equal(r.game.host, 2)
  assert.equal(r.seats[r.game.host].hash, 'Luka')
  frameSchema.parse(view(r, 2))
  for (const name of ['Figa', 'Luka', 'Azor'])
    assert.equal(
      send(r, name, { type: 'ready', breed: 'chi', trait: r.game.traits[1] }, now + 750_050),
      null,
    )
  assert.equal(send(r, 'Luka', { type: 'start' }, now + 750_060), null)
  assert.deepEqual(
    r.game.players.map((p) => p.team),
    teams,
  )
  assert.ok(view(r, 1).connected.every(Boolean))
})

test('Sites · ruch pozostałych graczy nie zagłodzi potwierdzenia obecności po kolizji zapisów', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: start })
  let race: (() => Promise<void>) | undefined
  const db = dbForTest(async () => {
    await race?.()
  })
  const call = (op: SiteRequest) => exchange(db, op, 'test')
  const host = await call({ type: 'create', v, capacity: 2, name: 'Reks' })
  const code = host.code
  const guest = await call({ type: 'join', code, v, name: 'Saba' })
  const pulse = (token: string, ...packets: Packet[]) =>
    call({ type: 'pulse', code, v, token, tick: 0, round: 1, rev: -1, packets })
  const press: Packet = {
    seq: 1,
    v,
    round: 1,
    cmd: { type: 'ready', breed: 'chi', trait: host.frame!.match.traits[0] },
  }
  await pulse(host.token!, press)
  await pulse(guest.token!, press)
  t.mock.timers.tick(3400)
  let seq = 1
  // A new joystick direction lands between a heartbeat's read and its save.
  // This is a genuine second service call against the same SQLite row.
  race = async () => {
    const order: Packet = { seq: ++seq, v, round: 1, cmd: { type: 'steer', direction: { x: 1, y: 0 } } }
    assert.deepEqual((await pulse(guest.token!, order)).rejected, [])
  }
  const answer = await pulse(host.token!)
  race = undefined
  assert.equal(seq, 2)
  assert.equal(answer.frame?.match.players[1].seq, seq)
  t.mock.timers.tick(1100)
  const next = await pulse(guest.token!)
  assert.equal(next.frame?.match.players[1].seq, seq)
  assert.deepEqual(next.frame?.connected, [true, true])
  assert.equal(next.frame?.match.host, 0)
  race = async () => {
    const order: Packet = { seq: ++seq, v, round: 1, cmd: { type: 'steer', direction: { x: 0, y: -1 } } }
    assert.deepEqual((await pulse(guest.token!, order)).rejected, [])
  }
  await call({ type: 'exit', code, v, token: host.token! })
  race = undefined
  const after = await pulse(guest.token!)
  assert.equal(after.frame?.match.host, 1)
  assert.deepEqual(after.frame?.connected, [false, true])
  await assert.rejects(pulse(host.token!), /expired/)
})
