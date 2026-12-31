import * as T from 'three'
import {
  angle,
  clamp,
  district,
  gate,
  dist,
  at,
  ticks,
  HZ,
  B,
  mayVisit,
  bed,
  speed,
  steeringStep,
  unavailable,
} from '@friendly/sim'
import type { Frame, Point, Defence, Skill } from '@friendly/protocol'
import { Kit, Sculpt, attach, pi } from './sculpt'
import { lighting, shadowMaterial } from './scenery'
import { colours, animateDog, dogRig, type Pose } from './dog'
import { cat, defence } from './props'
import { terrain } from './terrain'
import { MapCamera } from './camera'
import { paint } from './paint'
import { Footprints, Tricks } from './tricks'

export type Highlight = {
  building?: boolean
  slot?: Point | null
  kind?: Defence
  towerId?: number
  aim?: Skill
  aimPoint?: Point | null
  target?: number
}
type Track = { to: Point; from: Point; current: Point; time: number; heading: number; speed: number }
const heading = (p: Point, q: Point) => Math.atan2(q.x - p.x, q.y - p.y)
export class Board {
  readonly kit = new Kit()
  readonly scene = new T.Scene()
  readonly map: MapCamera
  readonly set: ReturnType<typeof terrain>
  readonly heroes: ReturnType<typeof dogRig>[]
  stick: Point | null = null
  private lastMs = 0
  private predicted: Point | null = null
  private footprints = new Footprints(this.kit, this.scene)
  private tricks = new Tricks(this.kit, this.scene)
  private towers = new Map<number, T.Mesh>()
  private special = new Map<string, T.Mesh>()
  private tracks = new Map<number, Track>()
  private shadows: T.InstancedMesh
  private blobs = 0
  private base = new T.Object3D()
  private lastTick = -1000
  private lastRevision = -1
  private lastId = -1
  private gap = 100
  focus: Highlight = {}
  tap: { point: Point; time: number } | null = null
  constructor(public frame: Frame) {
    const { match: m, side } = frame
    this.map = new MapCamera(side, m.players.length)
    this.map.centre(m.players[side].hero.pos)
    this.scene.background = new T.Color('#83bf45')
    lighting(this.scene)
    this.set = terrain(this.kit, this.scene, m, side)
    this.heroes = m.players.map((p) => {
      const dog = dogRig(this.kit, p.hero.breed, 1, colours[p.team])
      this.scene.add(dog.root)
      return dog
    })
    this.shadows = new T.InstancedMesh(
      this.kit.keep(new T.PlaneGeometry(1, 1)),
      shadowMaterial(this.kit),
      180,
    )
    this.shadows.frustumCulled = false
    this.scene.add(this.shadows)
    this.update(frame)
  }
  point(id: number, fallback: Point) {
    return this.tracks.get(id)?.current ?? fallback
  }
  private sample(id: number, to: Point, t: number, orientation = 0) {
    const track = this.tracks.get(id)
    if (!track || dist(track.to, to) > 2) {
      this.tracks.set(id, {
        from: { ...to },
        to: { ...to },
        current: { ...to },
        time: t,
        heading: orientation,
        speed: 0,
      })
    } else {
      track.speed = dist(track.to, to)
      if (track.speed > 0.001) track.heading = heading(track.to, to)
      else if (id < this.heroes.length) track.heading = orientation
      track.from = { ...track.current }
      track.to = { ...to }
      track.time = t
    }
  }
  update(f: Frame) {
    this.frame = f
    const { match: m } = f,
      now = performance.now()
    if (
      m.tick === this.lastTick &&
      this.lastRevision === f.rev &&
      this.lastId === m.nextId &&
      this.towers.size === m.towers.length
    )
      return
    this.lastId = m.nextId
    this.lastRevision = f.rev
    if (m.tick !== this.lastTick) this.gap = clamp(((m.tick - this.lastTick) / HZ) * 1000, 45, 140)
    this.lastTick = m.tick
    const visible = new Set<number>()
    for (const p of m.players) {
      this.sample(p.hero.id, p.hero.pos, now, p.hero.facing)
      visible.add(p.hero.id)
    }
    for (const id of this.tracks.keys()) if (!visible.has(id)) this.tracks.delete(id)
    for (const [id, node] of this.towers) {
      const t = m.towers.find((t) => t.id === id)
      if (!t || node.userData.up !== t.up) {
        this.scene.remove(node)
        this.towers.delete(id)
      }
    }
    for (const t of m.towers) {
      if (this.towers.has(t.id)) continue
      const obj = attach(
        this.scene,
        this.kit.mesh(t.kind + ':' + t.up, () => defence(new Sculpt(1), t.kind, t.up)),
        t.pos.x,
        0.104,
        t.pos.y,
      )
      obj.userData.up = t.up
      obj.rotation.y = angle(t.side, m.players.length) + pi
      this.towers.set(t.id, obj)
    }
    const live = new Set<string>()
    const prop = (key: string, name: string, p: Point, make: () => Sculpt, scale = 1) => {
      live.add(key)
      let item = this.special.get(key)
      if (!item) {
        item = attach(this.scene, this.kit.mesh('prop' + name, make))
        item.scale.setScalar(scale)
        this.special.set(key, item)
      }
      item.position.set(p.x, 0.115, p.y)
      item.rotation.y = angle(f.side, m.players.length)
    }
    if (m.boss && m.boss.hp > 0)
      prop('boss', 'boss', m.boss.pos, () => cat(new Sculpt(1), '#2d3343'), 1.47)
    for (const p of m.players)
      if (p.catUntil > Math.max(0, m.tick))
        prop(
          'cat' + p.hero.id,
          'friend',
          at(p.hero.id, 0.92, 6.893, m.players.length),
          () => cat(new Sculpt(1), '#2d3343'),
          0.82,
        )
    for (const [i, p] of (m.park?.food ?? []).entries())
      prop('food' + i, 'food', p, () =>
        new Sculpt(1).orb('#f4672a', [0, 0.249, 0], [0.386, 0.174, 0.165], [0, 0.44, 0]).tube(
          '#ffde52',
          [
            [-0.27, 0.356, 0.087],
            [0, 0.422, 0],
            [0.257, 0.346, -0.086],
          ],
          0.033,
        ),
      )
    if (m.park?.animal)
      prop('squirrel', 'squirrel', m.park.animal, () =>
        new Sculpt(1)
          .orb('#bb5934', [0, 0.23, 0], [0.18, 0.214, 0.241])
          .orb('#ea7435', [0.19, 0.416, 0], [0.168, 0.171, 0.172])
          .orb('#c55522', [-0.27, 0.485, 0], [0.143, 0.314, 0.175], [0, 0, 0.532])
          .ball('#362929', [0.23, 0.472, 0.142], 0.036),
      )
    for (const [key, item] of this.special)
      if (!live.has(key)) {
        this.scene.remove(item)
        this.special.delete(key)
      }
  }
  private shadow(p: Point, w: number, y = 0.105) {
    if (this.blobs >= 180) return
    this.base.position.set(p.x, y, p.y)
    this.base.rotation.x = -pi / 2
    this.base.scale.set(w, w * 0.85, 1)
    this.base.updateMatrix()
    this.shadows.setMatrixAt(this.blobs++, this.base.matrix)
  }
  draw(renderer: T.WebGLRenderer, overlay: CanvasRenderingContext2D, ms: number, still: boolean) {
    const { match: m, side } = this.frame,
      t = ms / 1000,
      n = m.players.length
    // Accepted commands can spawn or sell an object between simulation steps.
    // Reconcile before drawing even when React has not committed the new HUD yet.
    this.update(this.frame)
    this.set.animate(t, still, m.park?.kind === 'rain')
    const me = m.players[side]
    for (const track of this.tracks.values()) {
      const k = still ? 1 : clamp((ms - track.time) / this.gap, 0, 1)
      track.current.x = track.from.x + (track.to.x - track.from.x) * k
      track.current.y = track.from.y + (track.to.y - track.from.y) * k
    }
    // Keep the neighbour's reaction in view, then show the dog dash through
    // the same gate. A new input immediately takes over at the true position.
    const leaving = new Set<number>()
    if (!still)
      for (const f of m.effects) {
        if (f.kind !== 'evict' || f.side === null) continue
        const dog = m.players[f.side].hero
        if (dog.intent.type !== 'idle' || dist(dog.pos, f.to) > 0.01 || (side === f.side && this.stick))
          continue
        const track = this.tracks.get(f.side)!
        const age = (m.tick - f.tick) / HZ + clamp(ms - track.time, 0, this.gap) / 1000
        if (age > 0.67) continue
        const yard = district(f.from, n)
        if (yard < 0) continue
        leaving.add(yard)
        const exit = gate(yard, n)
        const k = clamp((age - 0.18) / 0.49, 0, 1)
        const eased = k * k * (3 - 2 * k)
        const length = dist(f.from, exit)
        const run = eased * (length + dist(exit, f.to))
        const [a, b, t] =
          run < length
            ? ([f.from, exit, run / length] as const)
            : ([exit, f.to, (run - length) / dist(exit, f.to)] as const)
        track.current = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
        if (k > 0) {
          track.speed = 0.15
          track.heading = heading(a, b)
        }
      }
    const dt = clamp((ms - this.lastMs) / 1000, 0, 0.09)
    this.lastMs = ms
    const own = this.tracks.get(side)!
    // Predict only the presentation. Local touch input never mutates a server
    // snapshot, and corrections are smoothed over a few rendered frames.
    if (this.stick && !still && !unavailable(me.hero, m.tick)) {
      const drift = this.predicted ? dist(this.predicted, own.to) : 0
      if (!this.predicted || drift > 1.45) this.predicted = { ...own.to }
      const step = speed(m, me) * dt
      const next = steeringStep(m, side, this.predicted, {
        x: this.stick.x * step,
        y: this.stick.y * step,
      })
      const correction = clamp((drift - 0.32) * dt * 7, 0, 0.8)
      this.predicted = {
        x: next.x + (own.to.x - next.x) * correction,
        y: next.y + (own.to.y - next.y) * correction,
      }
      own.current = { ...this.predicted }
      own.heading = Math.atan2(this.stick.x, this.stick.y)
      own.speed = step
    } else if (this.predicted) {
      const blend = still || dist(this.predicted, own.current) > 1.5 ? 1 : 1 - Math.exp(-16 * dt)
      this.predicted.x += (own.current.x - this.predicted.x) * blend
      this.predicted.y += (own.current.y - this.predicted.y) * blend
      const done = dist(this.predicted, own.current) < 0.012
      own.current = { ...this.predicted }
      if (done) this.predicted = null
    }
    const mine = me.hero.hp > 0 ? own.current : bed(side, n)
    const look =
      this.stick ?? (own.speed > 0.001 ? { x: Math.sin(own.heading), y: Math.cos(own.heading) } : null)
    this.map.track(mine, ms, still, look)
    this.footprints.draw(mine, ms, still || me.hero.hp <= 0 || me.outAt !== null)
    this.blobs = 0
    for (const [s, p] of m.players.entries()) {
      const h = p.hero,
        rig = this.heroes[s]
      rig.root.visible = p.outAt === null
      const track = this.tracks.get(s)!
      const point = h.hp > 0 ? track.current : at(s, -2.36, 11.38, n)
      rig.root.position.set(point.x, 0.107, point.y)
      const size =
        (h.breed === 'chi' ? 0.437 : 0.508) *
        (h.ultimate > Math.max(0, m.tick) && h.breed === 'chi' ? 1.5 : 1)
      rig.root.scale.setScalar(size)
      const change = track.heading - rig.root.rotation.y
      rig.root.rotation.y +=
        Math.atan2(Math.sin(change), Math.cos(change)) * (still ? 1 : 1 - Math.exp(-20 * dt))
      const pose: Pose =
        h.hp <= 0
          ? 'rest'
          : h.focus > 0 && h.intent.type === 'prank'
            ? h.intent.kind === 'dig'
              ? 'dig'
              : h.intent.kind === 'sausage'
                ? 'drink'
                : 'bark'
            : h.focus > 0 && h.intent.type === 'drink'
              ? 'drink'
              : h.focus > 0 && h.intent.type === 'mark'
                ? 'mark'
                : track.speed > 0.001
                  ? 'run'
                  : 'idle'
      const lunge = still ? 0 : Math.max(0, 1 - (m.tick - h.attacked) / ticks(0.3))
      animateDog(rig, t + 0.76 * s, pose, lunge, still)
      if (p.outAt === null) this.shadow(point, 1.416)
      const open = leaving.has(s) || (m.tick >= ticks(B.open) && mayVisit(m, side, s))
      for (const wing of this.set.gates[s].children) {
        const angle = wing.userData.sign * (open ? 1 : 0) * pi * 0.476
        wing.rotation.y += (angle - wing.rotation.y) * (still ? 1 : 1 - Math.exp(-14 * dt))
      }
      const owner = this.set.owners[s]
      owner.rotation.z = still ? 0 : Math.sin(t * 7) * (0.015 + Math.max(0, 1 - p.patience / 75) * 0.074)
      owner.position.y =
        0.095 + (still ? 0 : Math.abs(Math.sin(t * 4.52)) * (p.patience < 25 ? 0.11 : 0.006))
      if (!still) {
        const raid = m.effects.findLast((e) => e.kind === 'raid' && e.side === s)
        if (raid) {
          const k = clamp((m.tick - raid.tick) / B.hz / 0.56, 0, 1)
          owner.position.y += Math.sin(pi * k) * 0.24
          owner.rotation.z += Math.sin(pi * 2 * k) * 0.18
        }
      }
      this.set.flames[s].scale.y = still ? 1 : 1 + Math.sin(11 * t + s) * 0.31
    }
    this.tricks.draw(m, side, ms, still, renderer.getPixelRatio() < 0.95)
    for (const t of m.towers) {
      this.shadow(t.pos, 1.245, 0.099)
      const obj = this.towers.get(t.id)!
      obj.scale.y = t.off > m.tick ? 0.61 : 1
      obj.rotation.z = t.off > m.tick ? 0.163 : 0
    }
    for (const o of this.set.obstacles) {
      const proj = this.map.screen(o.pos)
      const blocked = m.players.some((p) => {
        if (p.outAt !== null) return false
        const a = this.map.screen(p.hero.pos, 0.43)
        return (
          Math.abs(a.x - proj.x) < this.map.scale * (o.obj.userData.home ? 1.87 : 0.87) &&
          a.y < proj.y &&
          proj.y - a.y < this.map.scale * (o.height + 0.43)
        )
      })
      const mat = o.obj.material as T.Material
      mat.opacity = blocked ? 0.28 : 1
      mat.depthWrite = !blocked
      this.shadow(o.pos, 1.046 + o.height * 0.358, 0.092)
    }
    this.shadows.count = this.blobs
    this.shadows.instanceMatrix.needsUpdate = true
    renderer.render(this.scene, this.map.camera)
    paint(overlay, this, ms, still)
  }
  dispose() {
    this.shadows.dispose()
    this.footprints.dispose()
    this.kit.dispose()
  }
}
