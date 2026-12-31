import {
  VERSION,
  MAX_PLAYERS,
  ERRORS,
  type Frame,
  type Command,
  type Packet,
  type Reason,
} from '@friendly/protocol'
import { B, advance, createMatch, HZ, submit, ticks } from '@friendly/sim'

export type State = 'online' | 'reconnecting' | 'lost'
export interface Listener {
  frame: (frame: Frame) => void
  error: (reason: Reason) => void
  connection: (state: State) => void
}
export type Remote =
  | { type: 'create'; name: string; capacity: number }
  | { type: 'join'; name: string; code: string }
  | { type: 'resume'; code: string; token: string }
export interface Session {
  code: string
  send: (cmd: Command) => void
  close: () => void
  pause: (paused: boolean) => void
  simulateEnd?: () => void
}
export function localGame(name: string, listener: Listener): Session {
  const random = crypto.getRandomValues(new Uint32Array(1))[0]
  const match = createMatch(random, [name], [], 1, MAX_PLAYERS)
  match.lineup = { slots: 2, size: 1 }
  let last = performance.now(),
    paused = false,
    seq = 0,
    stopped = false
  const emit = () =>
    listener.frame({
      v: VERSION,
      side: 0,
      connected: match.players.map(() => true),
      departed: match.players.map(() => false),
      match,
      rev: seq,
      saved: null,
      waiting: false,
    })
  const timer = setInterval(() => {
    const now = performance.now(),
      n = Math.floor(((now - last) * HZ) / 1000)
    if (paused || match.phase === 'select' || match.phase === 'result') {
      last = now
      return
    }
    if (n <= 0) return
    last += (n * 1000) / HZ
    const t = match.tick
    advance(match, n)
    if (n > 1 || match.tick % 2 === 0 || match.result || (t < 0 && match.tick >= 0)) emit()
  }, 1000 / HZ)
  emit()
  return {
    code: '',
    send(cmd) {
      if (stopped) return
      const packet: Packet = { v: VERSION, seq: ++seq, round: match.round, cmd }
      let reason = submit(match, 0, packet)
      if (!reason && cmd.type === 'ready' && match.phase === 'select') {
        reason = submit(match, 0, { v: VERSION, seq: ++seq, round: match.round, cmd: { type: 'start' } })
      }
      if (reason) listener.error(reason)
      else emit()
    },
    close() {
      stopped = true
      clearInterval(timer)
    },
    simulateEnd() {
      if (stopped || match.players[0].outAt === null || match.phase === 'result') return
      advance(match, ticks(B.limit) - match.tick)
      emit()
    },
    pause(value) {
      paused = value
      last = performance.now()
    },
  }
}
export const settings = {
  get(key: string, defaultValue = '') {
    try {
      return localStorage.getItem('friendly:' + key) ?? defaultValue
    } catch {
      return defaultValue
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem('friendly:' + key, value)
    } catch {
      /* storage can be disabled */
    }
  },
}
export function newTicket() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}
export function remember(code: string, token: string) {
  try {
    if (token) sessionStorage.setItem('room:' + code, token)
    else sessionStorage.removeItem('room:' + code)
  } catch {
    /* reconnect still works without storage while the page is open */
  }
}
export function recovery(code: string) {
  try {
    return sessionStorage.getItem('room:' + code)
  } catch {
    return null
  }
}
export const problem = (message: string) => {
  if (/locked|full|pełny/.test(message)) return 'Pokój jest pełny albo gra już trwa.'
  if (/already/.test(message)) return 'Masz już otwarty ten pokój na tym urządzeniu.'
  if (/deciding/.test(message)) return 'Gospodarz wybiera, czy wznowić mecz. Spróbuj za chwilę.'
  if (/started/.test(message)) return 'Ten mecz już się rozpoczął.'
  if (/not found|expired|invalid room|wygasł/i.test(message))
    return 'Pokój nie istnieje lub wygasł. Sprawdź kod.'
  if (/busy|too many|429/.test(message)) return ERRORS.busy
  if (/input|nick/.test(message)) return 'Sprawdź nick i kod pokoju.'
  return 'Serwer pokojów nie odpowiada. Spróbuj ponownie lub zagraj z botem.'
}
export async function connect(req: Remote, listener: Listener) {
  const which = import.meta.env.VITE_GAME_SERVER_URL
  if (!which && import.meta.env.VITE_GAME_TRANSPORT === 'sites')
    return (await import('./site-session')).siteSession(req, listener)
  return (await import('./socket-session')).socketSession(req, listener)
}
