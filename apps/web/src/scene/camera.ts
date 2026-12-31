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
    this.normal = Math.min(Math.max(34, w / 10.35), Math.max(34, h / 12.25), 88)
    this.scale = this.normal * clamp(k, 0.53, 2.1)
    this.top = this.landscape ? 69 : w < 700 ? 108 : 95
    this.bottom = this.landscape ? 80 : w < 700 ? 158 : 103
    if (this.building) this.forBuild()
    this.update()
  }
  forBuild() {
    if (!this.saved) this.saved = { focus: { ...this.focus }, scale: this.scale, follow: this.follow }
    this.building = true
    this.follow = false
    this.bottom = this.landscape ? 8 : this.width < 700 ? 208 : 177
    this.top = this.landscape ? 66 : this.width < 700 ? 116 : 108
    this.scale = clamp(
      Math.min((this.width - 16) / 3.7, (this.height - this.bottom - this.top) / (4.95 * this.ratio)),
      61,
      92,
    )
    this.focus = pos(this.landscape ? 2.16 : 0, 9.55)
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
  track(p: Point) {
    if (!this.follow || this.building) return
    const here = local(this.side, p, this.n)
    const sx = (this.width / this.scale) * 0.258
    const sy = Math.max(0.9, ((this.height - this.top - this.bottom) / this.scale / this.ratio) * 0.292)
    const x = clamp(this.focus.x, here.x - sx, here.x + sx)
    const y = clamp(this.focus.y, here.y - sy, here.y + sy)
    if (x === this.focus.x && y === this.focus.y) return
    this.focus = pos(x, y)
    this.update()
  }
}
