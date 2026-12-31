import { siteRequest, type SiteRequest, type SiteResponse } from '@friendly/protocol'
import { applyRequest, newRoom, view, PublicError, GRACE, type StoredRoom } from './edge-room'

interface Statement {
  bind(...values: (number | string)[]): Statement
  first<T>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
}
interface Bindings {
  DB: { prepare(sql: string): Statement }
  ASSETS?: { fetch(req: Request): Promise<Response> }
}
interface Row {
  revision: number
  expires: number
  payload: string
}
const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alpha[n % alpha.length]).join('')
async function digest(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, '0')).join('')
}
async function throttle(db: Bindings['DB'], ip: string, op: 'create' | 'join') {
  const now = Date.now(),
    until = (Math.floor(now / 60_000) + 1) * 60_000
  const key = await digest(op + '/' + ip + '/' + until)
  const item = await db
    .prepare(
      'INSERT INTO room_limit(bucket,expires,actions) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET actions=actions+1 RETURNING actions',
    )
    .bind(key, until)
    .first<{ actions: number }>()
  if (!item || item.actions > (op === 'create' ? 12 : 80)) throw new PublicError(429, 'busy')
  if (op === 'create') {
    await db.prepare('DELETE FROM room_limit WHERE expires <= ?').bind(now).run()
    // Room codes and sleeping checkpoints have no automatic expiry.
  }
}
export async function exchange(db: Bindings['DB'], op: SiteRequest, ip: string): Promise<SiteResponse> {
  const token = ('token' in op ? op.token : null) ?? crypto.randomUUID()
  const hash = await digest(token)
  if (op.type === 'create' || op.type === 'join') await throttle(db, ip, op.type)
  if (op.type === 'create') {
    const now = Date.now()
    const r = newRoom(crypto.getRandomValues(new Uint32Array(1))[0], op.name, op.capacity, hash, now)
    for (let i = 0; i < 5; i++) {
      const name = code()
      const result = await db
        .prepare('INSERT OR IGNORE INTO live_rooms(code,revision,expires,payload) VALUES(?,0,?,?)')
        .bind(name, now + GRACE, JSON.stringify(r))
        .run()
      if (result.meta.changes) return { code: name, token, frame: view(r, 0), rejected: [] }
    }
    throw new PublicError(503, 'busy')
  }
  // A successful compare-and-swap is the linearization point of a purchase or
  // join. Losing contenders re-read and validate against the winning command.
  for (let attempt = 0; attempt < 12; attempt++) {
    const row = await db
      .prepare('SELECT revision,expires,payload FROM live_rooms WHERE code=?')
      .bind(op.code)
      .first<Row>()
    const now = Date.now()
    if (!row) throw new PublicError(410, 'expired')
    const room = JSON.parse(row.payload) as StoredRoom
    const { changed, answer } = applyRequest(room, op, hash, now)
    if (!changed) return answer
    const result = await db
      .prepare(
        'UPDATE live_rooms SET revision=revision+1,expires=?,payload=? WHERE code=? AND revision=?',
      )
      .bind(now + GRACE, JSON.stringify(room), op.code, row.revision)
      .run()
    if (result.meta.changes) {
      if (op.type === 'join') answer.token = token
      return answer
    }
  }
  throw new PublicError(503, 'busy')
}
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
async function endpoint(req: Request, env: Bindings) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (req.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'source' }, 403)
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return json({ error: 'source' }, 403)
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > 8192
  )
    return json({ error: 'input' }, 400)
  const input = siteRequest.safeParse(await req.json().catch(() => null))
  if (!input.success) return json({ error: 'input' }, 400)
  const ip = req.headers.get('CF-Connecting-IP') || 'shared'
  try {
    return json(await exchange(env.DB, input.data, ip))
  } catch (e) {
    return e instanceof PublicError ? json({ error: e.code }, e.status) : json({ error: 'offline' }, 503)
  }
}
export default {
  async fetch(req: Request, env: Bindings) {
    const u = new URL(req.url)
    if (u.pathname === '/api/rooms') return endpoint(req, env)
    if (u.pathname === '/health') return json({ online: !!env.DB })
    if (env.ASSETS) return env.ASSETS.fetch(req)
    return new Response('Brak pliku', { status: 404 })
  },
}
