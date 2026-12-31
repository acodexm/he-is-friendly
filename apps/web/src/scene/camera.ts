import * as T from 'three'
import { angle, clamp, local, world, at, pos } from '@friendly/sim'
import type { Point } from '@friendly/protocol'

export class MapCamera {
  readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 185)
  readonly tilt = 0.91
  readonly ratio = Math.sin(this.tilt)
  width = 1
  height = 1
  top = 90
  bottom = 150
  scale = 1
  normal = 1
  focus = pos(0, 8.4)
  follow = true
  private lastFrame = 0
  building = false
  saved: { focus: Point; scale: number; follow: boolean } | null = null
  constructor(
    readonly side: number,
    readonly n: number,
  ) {}
  get middle() {
    return (this.height + this.top - this.bottom) / 2
  }
  get landscape() {
    return this.width > this.height * 1.3 && this.height <= 570
  }
  resize(w: number, h: number) {
    const k = this.scale / this.normal
    this.width = w
    this.height = h
    this.normal = Math.min(Math.max(38, w / 7.9), Math.max(38, h / 10.4), 87)
    this.scale = this.normal * clamp(k, 0.53, 2.1)
    this.top = this.landscape ? 65 : w < 700 ? 116 : 98
    this.bottom = this.landscape ? 28 : w < 700 ? 128 : 64
    if (this.building) this.forBuild()
    this.update()
  }
  forBuild() {
    if (!this.saved) this.saved = { focus: { ...this.focus }, scale: this.scale, follow: this.follow }
    this.building = true
    this.follow = false
    this.bottom = this.landscape ? 10 : 211
    this.top = this.landscape ? 62 : 104
    this.scale = clamp(
      Math.min(this.width / 9.3, (this.height - this.bottom - this.top) / (7.9 * this.ratio)),
      32,
      78,
    )
    const here = this.saved.focus
    this.focus = pos((this.landscape ? (this.width * 0.215) / this.scale : 0) + here.x, here.y)
    this.update()
  }
  unbuild() {
    if (!this.building || !this.saved) return
    this.building = false
    this.focus = this.saved.focus
    this.scale = this.saved.scale
    this.follow = this.saved.follow
    this.saved = null
    this.resize(this.width, this.height)
  }
  update() {
    const { width: w, height: h, camera: c, side, n, scale: s } = this
    const p = at(side, this.focus.x, this.focus.y + (h / 2 - this.middle) / (s * this.ratio), n)
    const rot = angle(side, n)
    const run = 55 * Math.cos(this.tilt)
    c.position.set(p.x + run * Math.sin(rot), 55 * this.ratio, p.y + run * Math.cos(rot))
    c.left = -w / s / 2
    c.right = -c.left
    c.top = h / s / 2
    c.bottom = -c.top
    c.lookAt(p.x, 0, p.y)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
  screen(p: Point, elevation = 0) {
    const q = local(this.side, p, this.n)
    return pos(
      this.width / 2 + (q.x - this.focus.x) * this.scale,
      this.middle + ((q.y - this.focus.y) * this.ratio - elevation * Math.cos(this.tilt)) * this.scale,
    )
  }
  ground(x: number, y: number) {
    return world(
      this.side,
      pos(
        this.focus.x + (x - this.width / 2) / this.scale,
        this.focus.y + (y - this.middle) / (this.scale * this.ratio),
      ),
      this.n,
    )
  }
  pan(dx: number, dy: number) {
    this.follow = false
    const edge = this.n <= 2 ? 5.8 : 14
    this.focus.x = clamp(this.focus.x - dx / this.scale, -edge, edge)
    this.focus.y = clamp(this.focus.y - dy / this.scale / this.ratio, -14.5, 14.5)
    this.update()
  }
  zoom(x: number, y: number, k: number) {
    const before = this.ground(x, y)
    this.scale = clamp(
      this.scale * k,
      Math.max(12, this.normal * 0.43),
      Math.min(143, this.normal * 2.85),
    )
    const after = this.screen(before)
    this.pan(x - after.x, y - after.y)
  }
  centre(p: Point, follow = true) {
    this.focus = local(this.side, p, this.n)
    this.follow = follow
    this.update()
  }
  track(p: Point, ms: number, still: boolean, direction: Point | null) {
    const dt = this.lastFrame ? clamp((ms - this.lastFrame) / 1000, 0, 0.12) : 0.12
    this.lastFrame = ms
    if (!this.follow || this.building) return
    const here = local(this.side, p, this.n)
    const heading = direction ? local(this.side, direction, this.n) : pos(0, 0)
    const target = pos(here.x + heading.x * 0.52, here.y - 0.42 + heading.y * 0.64)
    const dx = target.x - this.focus.x,
      dy = target.y - this.focus.y
    if (Math.hypot(dx, dy) < 0.0005) return
    const k = still || Math.hypot(dx, dy) > 9 ? 1 : 1 - Math.exp(-9 * dt)
    this.focus = pos(this.focus.x + dx * k, this.focus.y + dy * k)
    this.update()
  }
}
