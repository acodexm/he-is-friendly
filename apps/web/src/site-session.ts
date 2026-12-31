import { VERSION, siteResponse, type SiteRequest, type Packet, type Frame } from '@friendly/protocol'
import { replay } from '@friendly/sim'
import { remember, settings, type Remote, type Listener, type Session } from './session'

async function request(op: SiteRequest, signal?: AbortSignal) {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(op),
    signal,
    keepalive: op.type === 'exit',
  })
  const body = await res.json()
  if (!res.ok) throw Error(body.error ?? 'offline')
  return siteResponse.parse(body)
}
export async function siteSession(req: Remote, l: Listener): Promise<Session> {
  const access = req.type === 'join' ? settings.get('key:' + req.code) : ''
  const result = await request(
    req.type === 'resume'
      ? {
          type: 'pulse',
          v: VERSION,
          code: req.code,
          token: req.token,
          rev: -1,
          tick: 0,
          round: 0,
          packets: [],
        }
      : { ...req, v: VERSION, ...(access ? { token: access } : {}) },
    AbortSignal.timeout(9000),
  ).catch((e) => {
    if (req.type === 'resume' && e.message === 'expired') remember(req.code, '')
    throw e
  })
  const { code } = result
  const token = req.type === 'resume' ? req.token : result.token
  if (!result.frame || !token) throw Error('offline')
  let f: Frame = result.frame
  let seq = f.match.players[f.side].seq,
    last = performance.now(),
    sync = last
  let rev = f.rev,
    stopped = false,
    busy = false,
    retries = 0
  let timer: ReturnType<typeof setTimeout>
  const pending: Packet[] = []
  let controller: AbortController | undefined
  remember(code, token)
  settings.set('key:' + code, token)
  l.frame({ ...f })
  l.connection('online')
  function schedule(ms: number) {
    clearTimeout(timer)
    if (!stopped) timer = setTimeout(pump, ms)
  }
  let inFlight = 0
  async function pump() {
    if (stopped || busy) return
    busy = true
    const started = performance.now()
    const packets = pending.slice(0, 10)
    inFlight = packets.length
    let wait = 100
    controller = new AbortController()
    const abort = setTimeout(() => controller?.abort(), 4500)
    try {
      const data = await request(
        {
          type: 'pulse',
          v: VERSION,
          code,
          token: token!,
          tick: f.match.tick,
          round: f.match.round,
          rev: started - sync > 4500 ? -1 : rev,
          packets,
        },
        controller.signal,
      )
      if (stopped) return
      pending.splice(0, packets.length)
      const prevRound = f.match.round,
        wasSaved = f.saved
      if (data.frame) {
        f = data.frame
        sync = started
      } else if (!data.delta || !replay(f, data.delta)) {
        rev = -1
        wait = 0
        return
      }
      if (prevRound !== f.match.round || (wasSaved && !f.saved)) {
        seq = 0
        pending.length = 0
      }
      seq = Math.max(seq, f.match.players[f.side].seq)
      rev = f.rev
      if (retries) l.connection('online')
      retries = 0
      last = performance.now()
      for (const issue of data.rejected) if (issue.reason !== 'duplicate') l.error(issue.reason)
      l.frame({ ...f })
      wait = pending.length
        ? 0
        : (f.match.phase === 'select' || f.match.phase === 'result' ? 650 : 100) - (last - started)
    } catch (e) {
      if (stopped) return
      retries++
      rev = -1
      if ((e instanceof Error && e.message === 'expired') || performance.now() - last > 30000) {
        stopped = true
        remember(code, '')
        l.connection('lost')
      } else {
        l.connection('reconnecting')
        wait = Math.min(2200, 300 * retries)
      }
    } finally {
      clearTimeout(abort)
      inFlight = 0
      busy = false
      schedule(Math.max(0, wait))
    }
  }
  const wake = () => {
    if (!document.hidden) {
      rev = -1
      schedule(0)
    }
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  schedule(100)
  return {
    code,
    pause() {},
    send(cmd) {
      if (stopped) return
      // Only replace unsent directions. The in-flight prefix is acknowledged
      // by count, so its order and contents must stay intact until the reply.
      if (cmd.type === 'steer' && pending.length > inFlight && pending.at(-1)?.cmd.type === 'steer') {
        pending.at(-1)!.cmd = cmd
        return
      }
      if (pending.length >= 24) {
        l.error('busy')
        return
      }
      pending.push({ v: VERSION, round: f.match.round, seq: ++seq, cmd })
      if (!busy) schedule(0)
    },
    close() {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      clearTimeout(timer)
      controller?.abort()
      remember(code, '')
      if (!stopped) void request({ type: 'exit', v: VERSION, code, token: token! }).catch(() => {})
      stopped = true
    },
  }
}
