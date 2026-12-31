import * as T from 'three'
import { angle, B, clamp, dist } from '@friendly/sim'
import type { Effect, Match, Point } from '@friendly/protocol'
import { Sculpt, Kit, pi } from './sculpt'
import { cat } from './props'

const white = '#fffbee'
function sausage() {
  const g = new Sculpt(1)
  g.tube(
    '#e46724',
    [
      [-0.44, 0.02, 0],
      [-0.16, 0, 0],
      [0.12, 0.036, 0],
      [0.402, 0.172, 0],
    ],
    0.112,
  )
  for (const x of [-0.22, -0.027, 0.158])
    g.bar('#ffcb6e', [x, 0.073, -0.075], [x + 0.068, 0.111, 0.084], 0.023)
  g.ball('#c94f20', [-0.441, 0.022, 0], 0.114).ball('#dc6324', [0.404, 0.174, 0], 0.113)
  return g
}
function ball() {
  const g = new Sculpt(1).ball('#c0e936', [0, 0, 0], 0.231)
  for (const s of [-1, 1]) g.ring(white, [0, 0.141 * s, 0], 0.187, 0.023)
  return g
}
function slipper() {
  return new Sculpt(1)
    .orb('#622d28', [0, 0, 0], [0.162, 0.069, 0.364])
    .orb('#ffc26c', [0, 0.046, 0], [0.162, 0.063, 0.361])
    .orb('#ee6848', [0, 0.108, 0.122], [0.176, 0.113, 0.237])
    .orb(white, [0, 0.135, 0.127], [0.182, 0.112, 0.049])
}
function splash() {
  const g = new Sculpt()
  for (let j = 0; j < 12; j++) {
    const a = (j * pi) / 6
    const r = j % 2 ? 0.91 : 1
    g.orb(
      j % 3 ? '#37c4fc' : '#c4faff',
      [r * Math.sin(a), j % 2 ? 0.072 : -0.132, r * Math.cos(a)],
      [0.066, 0.136, 0.07],
    )
  }
  return g
}
function soil() {
  const g = new Sculpt()
  g.orb('#71452b', [0, 0, 0], [0.48, 0.038, 0.34])
  for (let i = 0; i < 11; i++) {
    const a = (pi * 2 * i) / 11
    g.orb(
      i % 2 ? '#b9743d' : '#925630',
      [Math.cos(a) * 0.46, 0.04, Math.sin(a) * 0.33],
      [0.125, 0.08 + (i % 3) * 0.024, 0.12],
    )
  }
  return g
}
function dust() {
  const g = new Sculpt()
  for (let j = 0; j < 7; j++) {
    const a = (j * pi * 2) / 7
    g.orb(
      j % 2 ? '#f9dfa6' : '#fff3ce',
      [0.38 * Math.sin(a), j % 2 ? 0.05 : 0.234, 0.38 * Math.cos(a)],
      [0.199, 0.178, 0.225],
    )
  }
  return g
}
// Alternating prints sit on the grass, so trees and props occlude them
// naturally. They are local, decorative and independent of the frame rate.
export class Footprints {
  private prints: { position: Point; angle: number; born: number }[] = []
  private paw: T.InstancedMesh
  private ref: Point | null = null
  private sign = 1
  private transform = new T.Object3D()
  constructor(kit: Kit, scene: T.Scene) {
    const disk = new T.CircleGeometry(1, 10)
    const shape = new Sculpt()
    const dot = (x: number, z: number, rx: number, rz: number) => {
      shape.part(disk, white, [x, 0, z], [rx, rz, 1], [-pi / 2, 0, 0])
    }
    dot(0, -0.05, 0.091, 0.078)
    dot(-0.09, 0.056, 0.036, 0.049)
    dot(0, 0.088, 0.038, 0.05)
    dot(0.09, 0.056, 0.036, 0.049)
    disk.dispose()
    const ink = kit.keep(
      new T.MeshBasicMaterial({ color: '#664227', opacity: 0.33, transparent: true, depthWrite: false }),
    )
    this.paw = new T.InstancedMesh(kit.keep(shape.geo()), ink, 14)
    this.paw.frustumCulled = false
    scene.add(this.paw)
  }
  draw(at: Point, now: number, still: boolean) {
    const last = this.ref
    if (still || !last || dist(last, at) > 1.5) {
      this.prints.length = 0
      this.ref = { ...at }
    } else if (dist(last, at) >= 0.43) {
      const angle = Math.atan2(at.x - last.x, at.y - last.y)
      const foot = this.sign * 0.15
      this.prints.push({
        position: { x: last.x + foot * Math.cos(angle), y: last.y - foot * Math.sin(angle) },
        angle,
        born: now,
      })
      this.sign = -this.sign
      this.ref = { ...at }
    }
    while (this.prints.length > 14 || (this.prints.length && now - this.prints[0].born > 1550))
      this.prints.shift()
    const tmp = this.transform
    this.paw.count = this.prints.length
    for (const [i, p] of this.prints.entries()) {
      tmp.position.set(p.position.x, 0.099, p.position.y)
      tmp.rotation.y = p.angle
      tmp.scale.setScalar(Math.min(1, (p.born + 1550 - now) / 900))
      tmp.updateMatrix()
      this.paw.setMatrixAt(i, tmp.matrix)
    }
    this.paw.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.paw.dispose()
  }
}

type Decoration = { node: T.Mesh; last: number; born: number }
const models = {
  ball,
  slipper,
  sausage,
  dig: soil,
  evict: dust,
  boss: () => cat(new Sculpt(1), '#2d3343'),
  spray: splash,
  flee: dust,
  poop: dust,
}
type Animated = keyof typeof models
const duration: Record<Animated, number> = {
  ball: 0.62,
  slipper: 0.51,
  sausage: 1.04,
  dig: 1.56,
  evict: 0.39,
  boss: 1.21,
  spray: 0.61,
  flee: 0.36,
  poop: 0.41,
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const animated = (kind: Effect['kind']): kind is Animated => Object.hasOwn(models, kind)

// Visual-only copies of projectiles and props live briefly after a combat
// decision. Their positions never participate in a hit test or change a result.
export class Tricks {
  private visible = new Map<number, Decoration>()
  private serial = 0
  constructor(
    private kit: Kit,
    private scene: T.Scene,
  ) {}
  draw(m: Match, viewer: number, now: number, still: boolean, lite: boolean) {
    this.serial++
    const n = m.players.length
    let count = 0
    for (const f of m.effects) {
      const kind = f.kind
      if (
        !animated(kind) ||
        (kind === 'boss' && !f.value) ||
        (lite && (kind === 'flee' || kind === 'poop'))
      )
        continue
      const age = (m.tick - f.tick) / B.hz
      if (age > duration[kind] || count++ >= (lite ? 14 : 40)) continue
      let item = this.visible.get(f.id)
      if (!item) {
        const node = this.kit.mesh('effect:' + kind, models[kind])
        this.scene.add(node)
        item = { node, last: this.serial, born: now - age * 1000 }
        this.visible.set(f.id, item)
      }
      item.last = this.serial
      const obj = item.node
      const u = still
        ? 0.37
        : clamp(Math.min(age + 0.12, (now - item.born) / 1000) / duration[kind], 0, 1)
      const arc = 4 * u * (1 - u)
      let from: Point = f.from,
        to = f.to,
        height = 0.34,
        scale = 1
      const facing = angle(f.side ?? viewer, n)
      obj.rotation.set(0, facing, 0)
      if (kind === 'sausage') {
        from = f.to
        to = f.from
        height = 1.02 + 1.71 * arc - 0.47 * u
        scale = 1.12 * clamp((1 - u) * 5, 0, 1)
        obj.rotation.y += u * 6.28
        obj.rotation.z = u * 5.4
      } else if (kind === 'boss') {
        height = 0.27 + u * 2.08 + arc * 1.52
        obj.rotation.y = angle(viewer, n) + Math.sin(u * pi) * 0.576
        scale = 1.4 * clamp((1 - u) * 5, 0, 1)
      } else if (kind === 'spray') {
        const r = 1 - (1 - u) * (1 - u)
        height = 1.12 + 0.726 * arc - 0.998 * u
        scale = 0.2 + r * 1.62
        obj.rotation.y += u * 0.74
      } else if (kind === 'dig') {
        from = to
        height = 0.1
        scale = clamp(Math.min(u, 1 - u) * 7, 0, 1)
      } else if (kind === 'flee' || kind === 'poop' || kind === 'evict') {
        height = 0.2 + u * 0.36
        scale = 0.167 + arc * 0.74
      } else {
        const initial = kind === 'ball' ? 1.26 : 1.71
        height = lerp(initial, 0.37, u) + arc * 1.37
        obj.rotation.x = 5.1 * u
        obj.rotation.y += u * 5.92
      }
      obj.scale.setScalar(scale)
      obj.position.set(lerp(from.x, to.x, u), height, lerp(from.y, to.y, u))
    }
    for (const [id, item] of this.visible)
      if (item.last !== this.serial) {
        this.scene.remove(item.node)
        this.visible.delete(id)
      }
  }
}
