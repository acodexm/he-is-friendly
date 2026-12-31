import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { Server, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { memoryArchive } from './archive'
import { ParkRoom } from './room'

export function originPolicy(origins: string, dev: boolean) {
  const list = new Set(
    origins
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  )
  return (origin?: string | null) => {
    if (!origin || list.has(origin)) return true
    if (!dev) return false
    return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(
      origin,
    )
  }
}
export function limiter(limit: number, period: number) {
  const counts = new Map<string, { n: number; end: number }>()
  let purge = 0
  return (key: string, now = Date.now()) => {
    if (now >= purge) {
      for (const [k, v] of counts) if (v.end <= now) counts.delete(k)
      purge = now + period
    }
    let v = counts.get(key)
    if (!v || v.end <= now) {
      v = { n: 0, end: now + period }
      counts.set(key, v)
    }
    return ++v.n <= limit
  }
}
export async function makeServer({
  origins = '',
  dev = false,
  room = ParkRoom,
  archive = memoryArchive(),
  trustProxy = false,
  createsPerMinute = 12,
  requestsPerMinute = 100,
} = {}) {
  const http = createServer()
  const allowed = originPolicy(origins, dev)
  const createAllowed = limiter(createsPerMinute, 60_000),
    requestAllowed = limiter(requestsPerMinute, 60_000)
  const ws = new WebSocketTransport({
    server: http,
    maxPayload: 2048,
    beforeUpgrade(req) {
      if (!allowed(req.headers.get('origin'))) return new Response(null, { status: 403 })
    },
  })
  const server = new Server({ transport: ws, greet: false, gracefullyShutdown: false })
  matchMaker.controller.exposedMethods = ['create', 'joinById', 'reconnect']
  matchMaker.controller.standardHttpStatus = true
  matchMaker.controller.getCorsHeaders = (headers) => {
    const origin = headers.get('origin')
    return { 'Access-Control-Allow-Origin': origin && allowed(origin) ? origin : 'null', Vary: 'Origin' }
  }
  room.archive = archive
  server.define('park', room)
  await server.serverless()
  // Colyseus owns the protocol routes. Gate their input before reading the HTTP
  // body, and serve the built Vite client on the same origin in production.
  const handlers = http.listeners('request')
  http.removeAllListeners('request')
  const assets = express().disable('x-powered-by')
  assets.use(express.static(fileURLToPath(new URL('../../web/dist', import.meta.url))))
  http.on('request', (req: IncomingMessage, res: ServerResponse) => {
    const path = (req.url || '/').split('?')[0]
    if (path === '/health') {
      res.end('OK')
      return
    }
    if (!path.startsWith('/matchmake/')) {
      assets(req, res)
      return
    }
    const origin = req.headers.origin
    if (!allowed(origin)) {
      res.writeHead(403).end()
      return
    }
    const address =
      (trustProxy && req.headers['x-forwarded-for']?.toString().split(',').at(-1)?.trim()) ||
      req.socket.remoteAddress ||
      '-'
    const error = (status: number, msg: string) => {
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
      res
        .writeHead(status, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ code: status, error: msg }))
    }
    if (
      !requestAllowed(address) ||
      (req.method === 'POST' && path.startsWith('/matchmake/create/') && !createAllowed(address))
    ) {
      error(429, 'Za dużo prób. Spróbuj za minutę.')
      return
    }
    if (
      req.method === 'POST' &&
      (req.headers['transfer-encoding'] || Number(req.headers['content-length'] || 0) > 2048)
    ) {
      error(413, 'Za duża wiadomość.')
      return
    }
    for (const handler of handlers) handler.call(http, req, res)
  })
  return { http, server }
}
