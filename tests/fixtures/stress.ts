import { BREEDS, VERSION, type Frame } from '@friendly/protocol'
import { at, advance, command, createMatch, gate, step, ticks } from '@friendly/sim'
import { View } from '../../apps/web/src/scene/view'

function fixture() {
  const n = 10
  const match = createMatch(
    442,
    Array.from({ length: n }, (_, i) => 'Pies ' + (i + 1)),
  )
  for (const s of match.players.keys()) {
    const error = command(match, s, { type: 'ready', breed: BREEDS[s % 3], trait: match.traits[0] })
    if (error) throw Error(error)
  }
  advance(match, ticks(3))
  const frame: Frame = {
    v: VERSION,
    side: 0,
    connected: Array(n).fill(true),
    departed: Array(n).fill(false),
    match,
    rev: 0,
    saved: null,
    waiting: false,
  }
  const types = ['ball', 'water', 'granny', 'cat'] as const
  for (const [s, p] of match.players.entries()) {
    p.coins = 600
    for (const [i, [x, y]] of [
      [-1.42, 8.5],
      [1.5, 10.3],
      [-0.5, 11],
    ].entries()) {
      const error = command(match, s, { type: 'build', kind: types[(s + i) % 4], at: at(s, x, y, n) })
      if (error) throw Error(error)
    }
    p.hero.pos = gate(s, n)
    command(match, s, { type: 'drop' })
  }
  // Real movement and cooldowns, no replacement of the rendered objects.
  // Cross through the park in alternating directions in groups of ten.
  function update() {
    if (match.tick % ticks(4) === 0) {
      const offset = match.tick / ticks(4)
      for (const s of match.players.keys()) {
        const error = command(match, s, { type: 'move', to: at(s + offset * 4, 0, 6.8, n) })
        if (error) throw Error(error)
      }
    }
    step(match)
  }
  return { frame, update }
}
export async function measure(seconds: number) {
  const { frame, update } = fixture()
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  const view = new View(canvas, document.querySelector<HTMLCanvasElement>('#overlay')!)
  view.show(frame, {})
  const board = view.board!
  board.map.centre({ x: 0, y: 0 }, false)
  board.map.scale = Math.min((innerWidth - 14) / 29, (innerHeight - 65) / (29 * board.map.ratio))
  board.map.update()
  const gl = view.renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'ukryty'
  const times: number[] = [],
    triangles: number[] = [],
    calls: number[] = []
  const epoch = performance.now() + 2400
  let last = 0,
    clock = epoch - 2400,
    minActive = Infinity,
    maxTraps = 0,
    minTowers = Infinity,
    steps = 0
  const draw = board.draw.bind(board)
  const initial = view.renderer.getPixelRatio()
  await new Promise<void>((done, fail) => {
    board.draw = (renderer, overlay, ms, reduced) => {
      try {
        const now = performance.now()
        while (now - clock >= 50) {
          update()
          clock += 50
          steps++
        }
        draw(renderer, overlay, ms, reduced)
        if (now < epoch) return
        if (last) times.push(now - last)
        maxTraps = Math.max(maxTraps, frame.match.towers.filter((t) => t.kind === 'poop').length)
        minActive = Math.min(
          minActive,
          frame.match.players.filter((p) => p.outAt === null && p.hero.hp > 0).length,
        )
        minTowers = Math.min(minTowers, frame.match.towers.filter((t) => t.kind !== 'poop').length)
        triangles.push(renderer.info.render.triangles)
        calls.push(renderer.info.render.calls)
        last = now
        if (now - epoch >= seconds * 1000) done()
      } catch (error) {
        fail(error)
      }
    }
  })
  const dpr = view.renderer.getPixelRatio()
  view.dispose()
  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length
  const pct = (n: number) => [...times].sort((a, b) => a - b)[Math.floor(n * (times.length - 1))]
  const round = (n: number) => Math.round(n * 100) / 100
  return {
    seconds: round((last - epoch) / 1000),
    view: [innerWidth, innerHeight],
    gpu,
    dprStart: initial,
    dprEnd: round(dpr),
    minActive,
    maxTraps,
    minTowers,
    steps,
    frames: times.length,
    meanFps: round(1000 / mean(times)),
    meanMs: round(mean(times)),
    p50Ms: round(pct(0.5)),
    p95Ms: round(pct(0.95)),
    p99Ms: round(pct(0.99)),
    maxMs: round(Math.max(...times)),
    over33ms: times.filter((t) => t > 1000 / 30 + 0.3).length,
    avgTriangles: Math.round(mean(triangles)),
    avgCalls: Math.round(mean(calls)),
  }
}
Object.assign(window, { measure })
