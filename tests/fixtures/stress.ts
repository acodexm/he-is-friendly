import { RECRUITS, VERSION, type Frame, type Tower } from '@friendly/protocol'
import { at, build, createMatch, gate, moveAlong, spawn, step, ticks } from '@friendly/sim'
import { View } from '../../apps/web/src/scene/view'

function fixture() {
  const match = createMatch(442)
  match.phase = 'game'
  match.tick = ticks(480)
  const frame: Frame = {
    v: VERSION,
    side: 0,
    connected: [true, true],
    departed: [false, false],
    match,
    rev: 0,
    saved: null,
    waiting: false,
  }
  const types = ['ball', 'water', 'granny', 'cat'] as const
  const consumable: Tower[] = []
  for (const s of [0, 1]) {
    match.players[s].coins = 2000
    match.players[s].hero.pos = gate(s)
    for (const x of [-1, 0, 1])
      for (let y = 8; y <= 11; y++) {
        const error = build(match, s, at(s, x, y), x === 0 ? 'poop' : types[(y + (x === 1 ? 1 : 0)) % 4])
        if (error) throw Error(error)
      }
    for (let i = 0; i < 30; i++) {
      const dog = spawn(match, s, RECRUITS[i % 5], false, 1 - s)
      dog.pos = moveAlong(dog.pos, dog.path, i * 0.466)
    }
    for (let i = 0; i < 6; i++) spawn(match, s, i < 2 ? 'puppy' : 'york')
  }
  for (const t of match.towers) if (t.kind === 'poop') consumable.push(structuredClone(t))
  // Controlled stress scene. Run real simulation steps, replenishing consumed
  // traps, attackers and neutrals so load cannot drop as the defence wins.
  function update() {
    for (const p of match.players) p.patience = 100
    step(match)
    for (const t of consumable) if (!match.towers.some((x) => x.id === t.id)) match.towers.push({ ...t })
    for (const s of [0, 1]) {
      const group = match.dogs.filter((d) => d.defender === s)
      const count = group.filter((d) => !d.neutral).length
      for (let i = count; i < 30; i++) spawn(match, s, RECRUITS[match.nextId % 5], false, 1 - s)
      for (let i = group.length - count; i < 6; i++) spawn(match, s, i < 2 ? 'puppy' : 'york')
    }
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
  board.map.scale = Math.min((innerWidth - 14) / 13, (innerHeight - 65) / (29 * board.map.ratio))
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
    minNeutral = Infinity,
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
        minNeutral = Math.min(minNeutral, frame.match.dogs.filter((d) => d.neutral).length)
        minActive = Math.min(minActive, frame.match.dogs.filter((d) => !d.neutral).length)
        minTowers = Math.min(minTowers, frame.match.towers.length)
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
    minNeutral,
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
