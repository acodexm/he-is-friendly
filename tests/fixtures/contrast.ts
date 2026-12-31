// Render a controlled ownership example with the same renderer and geometry.
import { VERSION, type Frame } from '@friendly/protocol'
import { at, build, createMatch, manage, ticks } from '@friendly/sim'
import { View } from '../../apps/web/src/scene/view'

const match = createMatch(442)
match.phase = 'game'
match.tick = ticks(125)
for (const [side, p] of match.players.entries()) {
  p.hero.pos = at(side, 2.4, 4.7)
  p.hero.facing = side * Math.PI + 0.12
  for (const [x, kind] of [
    [-1, 'poop'],
    [1, 'water'],
  ] as const) {
    const reason = build(match, side, at(side, x, 8), kind)
    if (reason) throw Error(reason)
  }
}
const error = manage(match, 0, match.towers[0].id, true)
if (error) throw Error(error)
for (const place of match.places)
  if (place.kind !== 'statue')
    place.owner = place.pos.y === 0 ? (place.pos.x > 0 ? 0 : 1) : place.pos.y > 0 ? 0 : 1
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
const view = new View(
  document.querySelector<HTMLCanvasElement>('#world')!,
  document.querySelector<HTMLCanvasElement>('#overlay')!,
)
view.reduced = true
view.show(frame, {})
const map = view.board!.map
map.scale = 44
map.centre({ x: 0, y: 0 }, false)
map.update()
