import {
  ERRORS,
  PRANKS,
  type Command,
  type Frame,
  type Match,
  type Point,
  type Prank,
} from '@friendly/protocol'
import {
  B,
  HZ,
  allied,
  attackRange,
  bowl,
  chair,
  dist,
  enemies,
  hasTerritory,
  lampFor,
  mayVisit,
  opponents,
  spout,
  visitError,
} from '@friendly/sim'
import type { Controls } from './input'
import { settings } from './session'

export const ACTIONS = [
  'water',
  'poop',
  'build',
  'recall',
  'mark',
  'bite',
  'q',
  'w',
  'r',
  ...PRANKS,
] as const
export type Action = (typeof ACTIONS)[number]
export type Shortcut = Action | 'primary' | 'actions'
export const standard: Action[] = ['water', 'poop', 'build', 'recall']
export function readShortcuts(): Action[] {
  const list = settings.get('shortcuts').split(',') as Action[]
  return list.length === 4 && new Set(list).size === 4 && list.every((k) => ACTIONS.includes(k))
    ? list
    : standard.slice()
}
function drinking(m: Match, side: number) {
  const h = m.players[side].hero
  const choices: { to: Point; cmd: Command }[] = [
    { to: bowl(side, m.players.length), cmd: { type: 'interact', target: 'bowl' } },
  ]
  for (let i = 0; i < (m.players.length === 2 ? 1 : m.players.length); i++) {
    choices.push({
      to: spout(i, m.players.length),
      cmd: { type: 'interact', target: 'fountain', fountainSide: i },
    })
  }
  return choices.sort((a, b) => dist(a.to, h.pos) - dist(b.to, h.pos))[0]
}
type Goal = {
  label: string
  short: string
  to: Point
  what: 'mark' | 'lamp' | 'home' | 'water' | 'prank' | 'guard'
  cmd?: Command
}
export function objective({ match: m, side }: Pick<Frame, 'match' | 'side'>, target: number): Goal {
  const h = m.players[side].hero
  const lamp = lampFor(m, target)
  const own = lampFor(m, side)
  const defend = !allied(m, side, own.owner)
  const water = () => ({
    what: 'water' as const,
    label: 'Uzupełnij wodę',
    short: 'Pij',
    ...drinking(m, side),
  })
  if (defend && !mayVisit(m, side, target)) {
    if (h.bladder < B.mark.cost) return water()
    return {
      what: 'home',
      label: 'Odbij swoją latarnię',
      short: 'Odbij',
      to: own.pos,
      cmd: { type: 'interact', target: own.id },
    }
  }
  if (mayVisit(m, side, target)) {
    return { what: 'prank', label: 'Zrób psikusa', short: 'Psikus', to: chair(target, m.players.length) }
  }
  if (h.bladder < B.mark.cost) return water()
  if (!hasTerritory(m, side)) {
    const poi = m.places
      .filter((o) => o.kind !== 'lamp')
      .sort((a, b) => dist(a.pos, h.pos) - dist(b.pos, h.pos))[0]
    return {
      what: 'mark',
      label: 'Oznacz punkt w parku',
      short: 'Oznacz',
      to: poi.pos,
      cmd: { type: 'interact', target: poi.id },
    }
  }
  const guard = m.players[target].guardedUntil - m.tick
  if (guard > 0) {
    const next = m.places
      .filter((o) => o.kind !== 'lamp' && !allied(m, side, o.owner))
      .sort((a, b) => dist(a.pos, h.pos) - dist(b.pos, h.pos))[0]
    return {
      what: 'guard',
      label: 'Furtka za ' + Math.ceil(guard / HZ) + ' s',
      short: next ? 'Oznacz' : 'Woda',
      to: next?.pos ?? drinking(m, side).to,
      cmd: next ? { type: 'interact', target: next.id } : drinking(m, side).cmd,
    }
  }
  return {
    what: 'lamp',
    label: 'Oznacz latarnię rywala',
    short: 'Latarnia',
    to: lamp.pos,
    cmd: { type: 'interact', target: lamp.id },
  }
}
export function perform(ui: Controls, f: Frame, target: number, action: Shortcut) {
  const { match: m, side } = f
  const h = m.players[side].hero
  const normal = () => ui.set({ type: 'normal' })
  if (action === 'actions') {
    ui.set({ type: 'actions' })
    return
  }
  if (action === 'build') {
    ui.set({ type: 'build', kind: 'water', slot: null })
    return
  }
  if (action === 'q' || action === 'w' || action === 'r') {
    ui.skill(action)
    return
  }
  if (action === 'primary') {
    const goal = objective(f, target)
    if (goal.cmd) {
      normal()
      ui.send(goal.cmd)
    } else ui.set({ type: 'pranks' })
    return
  }
  if (action === 'water') {
    normal()
    ui.send(drinking(m, side).cmd)
    return
  }
  if (action === 'recall') {
    normal()
    ui.send({ type: 'recall' })
    return
  }
  if (action === 'poop') {
    normal()
    ui.send({ type: 'drop' })
    return
  }
  if (action === 'mark') {
    const chosen = m.places.filter(
      (o) =>
        !allied(m, side, o.owner) &&
        (o.gateOf === undefined ||
          (m.players[o.gateOf].outAt === null &&
            (allied(m, side, o.gateOf) ||
              (hasTerritory(m, side) && m.players[o.gateOf].guardedUntil <= m.tick)))),
    )
    const nearest = chosen.sort((a, b) => dist(a.pos, h.pos) - dist(b.pos, h.pos))[0]
    if (!nearest) {
      ui.warn('Nie ma teraz wolnego punktu.')
      return
    }
    normal()
    ui.send({ type: 'interact', target: nearest.id })
    return
  }
  if (action === 'bite') {
    const rival = enemies(m, side)
      .filter((e) => dist(h.pos, e.pos) <= attackRange(m.players[side]) + 1.5)
      .sort((a, b) => dist(h.pos, a.pos) - dist(h.pos, b.pos))[0]
    if (!rival) {
      ui.warn('Podejdź bliżej rywala.')
      return
    }
    normal()
    ui.send({ type: 'attack', target: rival.id })
    return
  }
  const error = visitError(m, side, target)
  if (error) {
    ui.warn(ERRORS[error])
    return
  }
  normal()
  ui.send({ type: 'prank', target, kind: action as Prank })
}
export function selectedRival(m: Match, side: number, selected: number) {
  const rivals = opponents(m, side)
  return rivals.includes(selected)
    ? selected
    : (rivals.find((i) => lampFor(m, i).owner === side && mayVisit(m, side, i)) ??
        rivals.find((i) => mayVisit(m, side, i)) ??
        rivals.find((i) => m.players[i].guardedUntil <= m.tick) ??
        rivals[0] ??
        (side === 0 ? 1 : 0))
}
