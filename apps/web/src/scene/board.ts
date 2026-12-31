import * as T from 'three'
import { angle, clamp, dist, at, ticks, HZ, B } from '@friendly/sim'
import type { Frame, Point, Defence, Skill } from '@friendly/protocol'
import { Kit, Sculpt, attach, pi } from './sculpt'
import { lighting, shadowMaterial } from './scenery'
import { colours, animateDog, dogRig, type Pose } from './dog'
import { cat, defence } from './props'
import { terrain } from './terrain'
import { Crowd } from './crowd'
import { MapCamera } from './camera'
import { paint } from './paint'
import { Tricks } from './tricks'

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
  readonly crowd = new Crowd(this.kit, this.scene)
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
    this.scene.background = new T.Color('#83bf45')
    lighting(this.scene)
    this.set = terrain(this.kit, this.scene, m, side)
    this.heroes = m.players.map((p) => {
      const dog = dogRig(this.kit, p.hero.breed, 1, colours[p.hero.id])
      this.scene.add(dog.root)
      return dog
    })
    this.shadows = new T.InstancedMesh(
      this.kit.keep(new T.PlaneGeometry(1, 1)),
      shadowMaterial(this.kit),
      560,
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
    for (const d of m.dogs) {
      const next = (d.lure > m.tick ? d.lurePath : d.path)[0]
      this.sample(d.id, d.pos, now, next ? heading(d.pos, next) : 0)
      visible.add(d.id)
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
    if (this.blobs >= 560) return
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
    const me = m.players[side]
    for (const track of this.tracks.values()) {
      const k = still ? 1 : clamp((ms - track.time) / this.gap, 0, 1)
      track.current.x = track.from.x + (track.to.x - track.from.x) * k
      track.current.y = track.from.y + (track.to.y - track.from.y) * k
    }
    this.map.track(this.point(side, me.hero.pos))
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
      rig.root.rotation.y = track.heading
      const pose: Pose =
        h.hp <= 0
          ? 'rest'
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
      const open = clamp((m.tick - ticks(B.open) + 1) / (still ? 1 : 10), 0, 1)
      for (const wing of this.set.gates[s].children)
        wing.rotation.y = wing.userData.sign * open * pi * 0.476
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
    this.crowd.start()
    const stack = new Map<string, number>()
    for (const d of m.dogs) {
      const track = this.tracks.get(d.id)!
      const point = track.current
      const on = this.map.screen(point)
      if (on.x < -85 || on.x > this.map.width + 85 || on.y < -70 || on.y > this.map.height + 80) continue
      const key = Math.round(point.x * 3) + '/' + Math.round(point.y * 3)
      const idx = stack.get(key) ?? 0
      stack.set(key, idx + 1)
      const offset = idx === 0 ? 0 : Math.min(0.37, 0.154 * Math.sqrt(idx)) * (idx % 2 ? 1 : -1)
      const x = point.x + Math.cos(track.heading) * offset,
        z = point.y - Math.sin(track.heading) * offset
      this.crowd.put(
        d,
        x,
        z,
        track.heading,
        t,
        d.stun > m.tick || (d.lure > m.tick && !d.lurePath.length) || track.speed < 0.001,
        still,
      )
      this.shadow({ x, y: z }, 0.91)
    }
    this.crowd.finish()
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
    this.crowd.dispose()
    this.shadows.dispose()
    this.kit.dispose()
  }
}
