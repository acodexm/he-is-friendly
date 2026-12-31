import type { Board } from './board'
import {
  B,
  at,
  ABILITIES,
  canBuild,
  contested,
  focusTime,
  allied,
  mayVisit,
  district,
  prankSpot,
  interactionPoint,
  lampFor,
  gate,
  radius,
  dist,
  local,
  chair,
  clamp,
  ticks,
} from '@friendly/sim'
import type { Point } from '@friendly/protocol'
import { colours } from './dog'
import { objective } from '../actions'

const ink = '#142d47',
  paper = '#fffcee'
type C = CanvasRenderingContext2D
function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke = '',
  line = 2,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.lineWidth = line
    c.strokeStyle = stroke
    c.stroke()
  }
}
function text(c: C, msg: string, x: number, y: number, size = 14, color = paper) {
  c.font = '1000 ' + size + 'px "Nunito Variable", sans-serif'
  c.lineWidth = Math.max(2.5, size * 0.239)
  c.strokeStyle = ink
  c.strokeText(msg, x, y)
  c.fillStyle = color
  c.fillText(msg, x, y)
}
function bar(c: C, x: number, y: number, w: number, h: number, v: number, max: number, col: string) {
  box(c, x, y, w, h, h / 2, '#203349')
  if (v > 0) box(c, x + 1, y + 1, (w - 2) * Math.min(1, v / max), Math.max(1, h - 2), h / 2, col)
}
function badge(c: C, x: number, y: number, i: number, r: number) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  if (i === 0) c.arc(0, 0, r, 0, Math.PI * 2)
  else {
    const k = i === 1 ? 4 : Math.min(i + 3, 8)
    for (let n = 0; n < k; n++)
      c.lineTo(Math.cos((n * 2 * Math.PI) / k) * r, Math.sin((n * 2 * Math.PI) / k) * r)
    c.closePath()
  }
  c.lineWidth = 2
  c.fillStyle = colours[i]
  c.strokeStyle = ink
  c.fill()
  c.stroke()
  if (i === 0) {
    c.fillStyle = ink
    for (const [u, v, a] of [
      [0, 0.21, 0.36],
      [-0.44, -0.21, 0.161],
      [0, -0.416, 0.165],
      [0.441, -0.21, 0.161],
    ]) {
      c.beginPath()
      c.arc(u * r, v * r, r * a, 0, 2 * Math.PI)
      c.fill()
    }
  } else if (i === 1) {
    c.rotate(-0.64)
    c.fillStyle = ink
    c.fillRect(-r * 0.36, -r * 0.122, r * 0.72, r * 0.244)
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        c.beginPath()
        c.arc(s * r * 0.372, k * r * 0.137, r * 0.161, 0, Math.PI * 2)
        c.fill()
      }
  } else {
    c.fillStyle = ink
    c.font = '1000 ' + Math.round(r * 1.17) + 'px "Nunito Variable"'
    c.fillText(String(i + 1), 0, 0.8)
  }
  c.restore()
}
export function paint(c: C, board: Board, ms: number, still: boolean) {
  const { map, focus, frame } = board
  const { match: m, side } = frame
  const p = m.players[side],
    h = p.hero,
    S = map.scale,
    W = map.width,
    H = map.height,
    n = m.players.length
  const screen = (q: Point, height = 0) => map.screen(q, height)
  c.clearRect(0, 0, W, H)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  function radiusRing(pos: Point, r: number, stroke: string, fill: string, line = 2) {
    const q = screen(pos, 0.08)
    c.beginPath()
    c.ellipse(q.x, q.y, r * S, r * S * map.ratio, 0, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = stroke
    c.lineWidth = line
    c.stroke()
  }
  const hero = board.point(side, h.pos)
  const target = focus.target ?? (side === 0 ? 1 : 0)
  const goal = objective(frame, target)
  const overview = n > 2 && S < 36
  // Soft circles show the territory that pays for supplies and powers defences.
  for (const o of m.places) {
    if (o.owner === null || o.kind === 'lamp') continue
    if (n > 2 && (!focus.building || !allied(m, side, o.owner))) continue
    const col = colours[m.players[o.owner].team]
    c.save()
    c.setLineDash(allied(m, side, o.owner) ? [7, 6] : [3, 7])
    const guide = focus.building && allied(m, side, o.owner)
    radiusRing(
      o.pos,
      B.mark.reach,
      col + (guide ? 'ec' : '9a'),
      col + (guide ? '39' : '18'),
      guide ? 3 : 1.75,
    )
    c.restore()
  }
  if (focus.building) {
    const selected = focus.slot
    if (selected && focus.kind) {
      const ok = !canBuild(m, side, selected, focus.kind)
      const marker = screen(selected, 0.125)
      radiusRing(
        selected,
        radius(p, focus.kind),
        ok ? '#fff8c6' : '#f45943',
        ok ? '#fdf96436' : '#ef5b4937',
        2.4,
      )
      radiusRing(selected, 0.52, ink, ok ? '#fdde43' : '#ff8465', 2)
      text(c, ok ? '✓' : '×', marker.x, marker.y, 20)
    }
  } else if (focus.towerId) {
    const t = m.towers.find((t) => t.id === focus.towerId)
    if (t) radiusRing(t.pos, radius(p, t.kind), '#fff999', '#ffeb5229')
  }
  for (const o of m.places) {
    const pos = screen(o.pos, { tree: 2.6, lamp: 2.42, hydrant: 1.55, statue: 2.16 }[o.kind])
    if (o.owner !== null) {
      const owner = m.players[o.owner]
      const overlap = dist(o.pos, owner.hero.pos) < 1.17 && owner.outAt === null
      const col = colours[owner.team]
      if (overview || overlap || (n > 2 && o.kind !== 'lamp'))
        radiusRing(o.pos, 0.51, col, col + '38', 2.8)
      else badge(c, pos.x, pos.y - 7, owner.team, 11)
    } else if (m.tick >= ticks(B.open) && !focus.building) {
      const q = screen(o.pos, 0.07)
      c.save()
      c.setLineDash([3.5, 4.2])
      c.globalAlpha = 0.87
      c.beginPath()
      c.ellipse(q.x, q.y, 0.52 * S, 0.52 * S * map.ratio, 0, 0, Math.PI * 2)
      c.lineWidth = 2.2
      c.strokeStyle = paper
      c.stroke()
      c.restore()
    }
    if (contested(m, o.id)) text(c, 'Spór!', pos.x, pos.y - 29, 15, '#ffe05c')
  }
  if (!focus.building && !focus.aim && p.outAt === null && h.hp > 0 && m.tick >= 0) {
    const area = district(hero, n)
    const final = interactionPoint(m, h) ?? goal.to
    const toZone = district(final, n)
    const waypoint =
      area !== toZone && (area >= 0 || toZone >= 0) ? gate(area >= 0 ? area : toZone, n) : null
    const dest = waypoint && dist(waypoint, hero) > 0.88 ? waypoint : final
    const a = screen(hero, 0.1),
      q = screen(dest, 0.1)
    if (h.path.length && h.intent.type !== 'move') {
      c.save()
      c.beginPath()
      c.moveTo(a.x, a.y)
      for (const path of h.path) {
        const v = screen(path, 0.08)
        c.lineTo(v.x, v.y)
      }
      c.setLineDash([2, 12])
      c.lineDashOffset = still ? 0 : -ms / 60
      c.lineWidth = 4
      c.strokeStyle = '#fff9cecb'
      c.stroke()
      c.restore()
    }
    const upper = map.landscape ? 85 : 144,
      lower = H - (map.landscape ? 66 : 175)
    const shown = q.x > 23 && q.x < W - 23 && q.y > upper && q.y < lower
    const y = clamp(q.y, upper, Math.max(upper, lower))
    if (!shown && dist(dest, hero) > 1.3 && h.intent.type !== 'move') {
      const x = clamp(q.x, 25, W - 25)
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(q.y - y, q.x - x))
      c.translate(still ? 0 : Math.sin(ms / 260) * 2.1, 0)
      c.beginPath()
      c.moveTo(12, 0)
      c.lineTo(-8, -10)
      c.lineTo(-4, 0)
      c.lineTo(-8, 10)
      c.closePath()
      c.fillStyle = '#ffdc33'
      c.strokeStyle = ink
      c.lineWidth = 2.7
      c.fill()
      c.stroke()
      c.restore()
    } else if (
      shown &&
      dist(dest, hero) > 1.05 &&
      h.intent.type !== 'move' &&
      h.intent.type !== 'attack'
    ) {
      radiusRing(dest, 0.71 + (still ? 0 : 0.065 * Math.sin(ms / 260)), '#fff6b8', '#ffcb2926', 2.7)
    }
    if (mayVisit(m, side, target) && h.intent.type !== 'prank') {
      for (const kind of ['dig', 'bark', 'sausage'] as const) {
        const spot = prankSpot(kind, target, n)
        const v = screen(spot, kind === 'dig' ? 0.2 : 1.31)
        const label = kind === 'dig' ? 'Dół' : kind === 'sausage' ? 'Grill' : 'Hau!'
        text(c, label, v.x, v.y, 14, '#ffe45b')
      }
    }
  }
  for (const [s, j] of m.players.entries()) {
    const o = screen(chair(s, n), 1.69)
    const colour = colours[j.team]
    const reaction =
      j.patience <= 10
        ? 'Dzwonię po straż!'
        : j.patience <= 25
          ? 'Mam dość!'
          : j.patience <= 50
            ? 'A mój grill?!'
            : j.patience <= 75
              ? 'Czyj to pies?!'
              : ''
    if (j.outAt === null && reaction && m.effects.some((f) => f.kind === 'raid' && f.side === s))
      text(c, reaction, o.x, o.y - 18, 15)
    if (s !== side && j.outAt === null && (n <= 2 || s === target)) {
      const atGate = screen(gate(s, n), 0.66)
      const locked = !mayVisit(m, side, s)
      const wait = Math.ceil((j.guardedUntil - m.tick) / B.hz)
      const label = wait > 0 ? 'Ochrona ' + wait + ' s' : locked ? 'Zamknięte' : 'Otwarte!'
      if (
        !focus.building &&
        h.intent.type !== 'prank' &&
        dist(hero, gate(s, n)) > 1.75 &&
        !m.effects.some((f) => f.kind === 'raid' && f.side === s)
      )
        text(c, label, atGate.x, atGate.y - (n > 2 ? 36 : 4), 13, locked ? paper : '#ffdf4d')
    }
    if (s === side && !allied(m, side, lampFor(m, s).owner) && j.outAt === null) {
      const a = screen(gate(s, n), 0.76)
      text(c, 'Obcy znak!', a.x, a.y - 15, 14, '#ffd64b')
    }
    if (s !== side && n > 2 && (!overview || s === target) && j.outAt === null) {
      const z = screen(gate(s, n), 0.6)
      badge(c, z.x, z.y - 9, j.team, 12)
      text(c, String(j.patience), z.x, z.y + 12, 13, allied(m, s, side) ? '#c7ffbf' : paper)
      if (s === target && m.lineup.size > 1 && !overview)
        text(c, j.name.split(' •')[0].slice(0, 10), z.x, z.y + 28, 12, '#ffe45b')
    }
    if (j.outAt !== null) continue
    const dog = j.hero
    const a = dog.hp > 0 ? board.point(s, dog.pos) : at(s, -2.36, 11.38, n)
    const q = screen(a, 0)
    const y = screen(a, dog.ultimate > Math.max(0, m.tick) && dog.breed === 'chi' ? 2.15 : 1.42).y
    const r = S * (s === side ? 0.593 : 0.54)
    c.beginPath()
    c.ellipse(q.x, q.y, r, r * map.ratio, 0, 0, Math.PI * 2)
    c.strokeStyle = ink
    c.lineWidth = 5.1
    c.stroke()
    c.strokeStyle = colour
    c.lineWidth = 3.1
    c.stroke()
    if (dog.hp <= 0) {
      text(c, 'Zzz', q.x, y)
      continue
    }
    const self = s === side
    if (self && n > 2 && !dog.focus && dog.slow <= m.tick) {
      // A contrasting arrow still identifies your dog among same-colour scarves.
      c.beginPath()
      c.moveTo(q.x - 7, q.y + r * map.ratio + 14)
      c.lineTo(q.x, q.y + r * map.ratio + 4)
      c.lineTo(q.x + 7, q.y + r * map.ratio + 14)
      c.closePath()
      c.strokeStyle = ink
      c.lineWidth = 4
      c.stroke()
      c.fillStyle = '#ffde42'
      c.fill()
    }
    if (!self && overview && !dog.focus && dog.hp === dog.maxHp) {
      badge(c, q.x, y - 11, j.team, 9)
      continue
    }
    const w = self ? (overview ? 50 : 68) : overview ? 34 : 48
    const base = y - (self ? 34 : 18)
    box(c, q.x - w / 2 - 2, base - 1, w + 4, self ? 24 : 11, 6, ink)
    bar(c, q.x - w / 2, base + 1, w, 7, dog.hp, dog.maxHp, allied(m, side, s) ? '#71ef88' : '#ff967d')
    if (self) {
      bar(c, q.x - w / 2, base + 9, w, 6, dog.energy, dog.energyMax, '#46dafa')
      bar(c, q.x - w / 2, base + 15, w, 6, dog.bladder, dog.bladderMax, '#ffde42')
    }
    badge(c, q.x - w / 2 - 7, base + (self ? 11 : 5), j.team, self ? 11 : 10)
    if (dog.stun > Math.max(0, m.tick)) text(c, '✦ ✦', q.x, base - 12, 14, '#ffe467')
    if (dog.slow > Math.max(0, m.tick))
      text(c, 'Wolniej · ' + Math.ceil((dog.slow - m.tick) / B.hz) + ' s', q.x, q.y + 17, 13, '#ffe272')
    if (dog.focus > 0) {
      const v = dog.focus / focusTime(m, s)
      const label =
        dog.intent.type === 'mark'
          ? 'Oznaczanie'
          : dog.intent.type === 'drink'
            ? 'Picie'
            : dog.intent.type === 'prank'
              ? { dig: 'Kopanie', bark: 'Hau! Hau!', sausage: 'Kradzież' }[dog.intent.kind]
              : 'Do budy'
      if (self || !overview) text(c, label, q.x, base - 21, 14)
      const line = overview ? 42 : 74
      bar(c, q.x - line / 2, base - 12, line, 7, v, 1, '#ffdc3f')
    }
    if (dog.shield || dog.invulnerable > Math.max(0, m.tick)) radiusRing(a, 0.79, '#e7ffff', '#85dbf452')
  }
  for (const t of m.towers) {
    const a = screen(t.pos, t.kind === 'granny' ? 1.945 : t.kind === 'poop' ? 0.81 : 1.37)
    if (t.off > m.tick) text(c, 'Brak znaku', a.x, a.y - 5, 13, '#ff9068')
    else if (t.up) text(c, '★', a.x, a.y - 3, 14, '#ffe24b')
    else if (t.kind === 'poop') radiusRing(t.pos, B.towers.poop.range, '#613c2dad', '#ffb4602e', 1.8)
  }
  if (m.boss && m.boss.hp > 0) {
    const a = screen(m.boss.pos, 1.93)
    text(c, 'Bonifacy', a.x, a.y - 16, 16)
    bar(c, a.x - 33, a.y - 7, 66, 8, m.boss.hp, m.boss.maxHp, '#f195ff')
  }
  if (!focus.building && h.intent.type === 'move') {
    const dest = screen(h.intent.to)
    c.lineWidth = 2.5
    c.strokeStyle = '#f9ffff'
    c.beginPath()
    c.ellipse(dest.x, dest.y, 11, 7, 0, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(dest.x, dest.y, 3, 0, Math.PI * 2)
    c.fillStyle = colours[p.team]
    c.fill()
  }
  if (h.intent.type === 'mark') {
    const q = screen(m.places[h.intent.target].pos, 0.28)
    text(c, '▼', q.x, q.y - 23, 17, '#ffeb51')
  }
  if (focus.aim) {
    const info = ABILITIES[h.breed][focus.aim]
    radiusRing(h.pos, info.range, '#f9fdff', '#26aaff3c', 2.75)
    const from = screen(h.pos)
    if (focus.aimPoint) {
      const dest = screen(focus.aimPoint)
      const offset = local(side, { x: focus.aimPoint.x - h.pos.x, y: focus.aimPoint.y - h.pos.y }, n)
      const theta = Math.atan2(offset.y, offset.x)
      c.strokeStyle = '#fff9bf'
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(from.x, from.y)
      if (h.breed === 'husky') {
        c.ellipse(
          from.x,
          from.y,
          S * info.range,
          S * info.range * map.ratio,
          0,
          theta - Math.PI / 6,
          theta + Math.PI / 6,
        )
        c.closePath()
        c.fillStyle = '#ffda4966'
        c.fill()
      } else c.lineTo(dest.x, dest.y)
      c.stroke()
    }
  }
  if (board.tap && ms - board.tap.time < 460) {
    const a = screen(board.tap.point)
    c.globalAlpha = clamp(1 - (ms - board.tap.time) / 460, 0, 1)
    c.beginPath()
    c.arc(a.x, a.y, still ? 13 : 7 + (ms - board.tap.time) / 22, 0, Math.PI * 2)
    c.strokeStyle = '#fffef2'
    c.lineWidth = 3
    c.stroke()
    c.globalAlpha = 1
  }
  for (const f of m.effects) {
    const k = (m.tick - f.tick) / B.hz
    const a = screen(f.from, 0.61),
      z = screen(f.to, 0.87)
    if (
      f.kind === 'raid' ||
      f.kind === 'heal' ||
      f.kind === 'bonus' ||
      f.kind === 'level' ||
      f.kind === 'treat'
    ) {
      c.globalAlpha = clamp(1.7 - k, 0, 1)
      text(
        c,
        f.kind === 'level'
          ? 'Poziom ' + f.value + '!'
          : (f.kind === 'raid' ? '−' : '+') + Math.round(f.value),
        f.kind === 'level' && f.side === side ? screen(hero).x : z.x,
        (f.kind === 'level' && f.side === side ? screen(hero, 1.6).y - 44 : z.y - 25) -
          (still ? 0 : k * 31),
        19,
        f.kind === 'raid' ? '#ff8065' : '#ffe052',
      )
    }
    if (k > 0.48) {
      c.globalAlpha = 1
      continue
    }
    c.globalAlpha = 1 - 2 * k
    if (
      f.kind === 'spray' ||
      f.kind === 'howl' ||
      f.kind === 'stun' ||
      f.kind === 'build' ||
      f.kind === 'mark'
    ) {
      const water = f.kind === 'spray'
      radiusRing(
        f.from,
        (still ? 0.8 : Math.max(0.15, k * 2)) * (water ? 2 : 1.4),
        water ? '#b8faff' : '#fff3ac',
        water ? '#35c7ff63' : '#fff9a438',
        3,
      )
    } else if (f.kind === 'bite' || f.kind === 'dash') {
      c.strokeStyle = paper
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(z.x, z.y)
      c.stroke()
      text(c, '✦', z.x, z.y, 19, '#fff879')
    } else if (f.kind === 'freeze' || f.kind === 'shield') {
      radiusRing(f.from, 0.92, '#edffff', '#96eaff52', 3)
      text(c, f.kind === 'freeze' ? 'Nie idę!' : 'Osłona', a.x, a.y - 36, 15, '#e1ffff')
    } else if (f.kind === 'evict' && !m.effects.some((e) => e.kind === 'raid' && e.tick === f.tick)) {
      text(c, 'Za furtkę!', z.x, z.y - 36, 15, '#ffe45f')
    } else if (f.kind === 'poop') {
      text(c, 'Fuj!', z.x, z.y - 25, 14)
    } else if (f.kind === 'return' || f.kind === 'revive' || f.kind === 'drink') {
      radiusRing(f.to, 0.88, '#efffff', '#e8fafa41')
    }
    if (f.kind === 'howl') text(c, 'Ałuuu!', a.x, a.y - 39, 17, '#e5faff')
    c.globalAlpha = 1
  }
  if (m.park?.kind === 'rain' && !still) {
    c.strokeStyle = '#dafbffad'
    c.lineWidth = 1.6
    c.beginPath()
    for (let i = 0; i < 55; i++) {
      const x = (i * 93.81 + ms * 0.138) % W,
        y = (i * 67.32 + ms * 0.55) % H
      c.moveTo(x, y)
      c.lineTo(x - 3, y + 14)
    }
    c.stroke()
  }
}
