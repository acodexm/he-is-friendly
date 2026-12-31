import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type Triple = [number, number, number]
type Paint = number | string
const primitives = new Map<string, T.BufferGeometry>()
function geometry(key: string, create: () => T.BufferGeometry) {
  let g = primitives.get(key)
  if (!g) {
    g = create()
    primitives.set(key, g)
  }
  return g
}
const colorCache = new Map<Paint, T.Color>()
function tint(paint: Paint) {
  let c = colorCache.get(paint)
  if (!c) {
    c = new T.Color(paint)
    colorCache.set(paint, c)
  }
  return c
}
const scratch = new T.Vector3(),
  normal = new T.Vector3()
const transform = new T.Matrix4(),
  normalMatrix = new T.Matrix3(),
  rotation = new T.Quaternion(),
  scale = new T.Vector3()
const angles = new T.Euler()
const none: Triple = [0, 0, 0]
const one: Triple = [1, 1, 1]

// Bake all the coloured pieces of one rigid part together. No material, mesh,
// texture, or animation loop per petal, paving stone or window.
export class Sculpt {
  private points: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private faces: number[] = []
  constructor(public detail = 0) {}
  part(
    g: T.BufferGeometry,
    c: Paint,
    center: Triple,
    dimensions: Triple = one,
    r: Triple = none,
    shade = 0,
  ) {
    const count = this.points.length / 3,
      vs = g.getAttribute('position'),
      ns = g.getAttribute('normal')
    const color = tint(c),
      painted = g.getAttribute('color')
    rotation.setFromEuler(angles.set(...r))
    transform.compose(scratch.set(...center), rotation, scale.set(...dimensions))
    normalMatrix.getNormalMatrix(transform)
    for (let i = 0; i < vs.count; i++) {
      scratch.fromBufferAttribute(vs, i).applyMatrix4(transform)
      normal.fromBufferAttribute(ns, i).applyMatrix3(normalMatrix).normalize()
      this.points.push(scratch.x, scratch.y, scratch.z)
      this.normals.push(normal.x, normal.y, normal.z)
      const light = shade ? 1 - shade * Math.max(0, 0.5 - vs.getY(i) * 0.5) : 1
      if (painted) this.colors.push(painted.getX(i), painted.getY(i), painted.getZ(i))
      else this.colors.push(color.r * light, color.g * light, color.b * light)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.faces.push(count + g.index.getX(i))
    else for (let i = 0; i < vs.count; i++) this.faces.push(count + i)
    return this
  }
  orb(c: Paint, center: Triple, radii: Triple, r: Triple = none, shade = 0.1) {
    const n = [8, 14, 32, 48][this.detail]
    const g = geometry('o' + n, () => new T.SphereGeometry(1, n, Math.round(n * 0.68)))
    return this.part(g, c, center, radii, r, shade)
  }
  ball(c: Paint, center: Triple, r: number) {
    return this.orb(c, center, [r, r, r])
  }
  box(c: Paint, center: Triple, size: Triple, r: Triple = none, round = 0) {
    if (round > 0) {
      const segments = this.detail >= 2 ? 3 : 1
      const g = geometry(
        'r' + size.join(',') + ':' + round + ':' + segments,
        () => new RoundedBoxGeometry(...size, segments, round),
      )
      return this.part(g, c, center, one, r)
    }
    return this.part(
      geometry('box', () => new T.BoxGeometry()),
      c,
      center,
      size,
      r,
    )
  }
  cyl(
    c: Paint,
    center: Triple,
    top: number,
    bottom: number,
    height: number,
    r: Triple = none,
    n = this.detail > 1 ? 24 : 10,
  ) {
    const ratio = top / bottom
    const g = geometry('c' + ratio + ':' + n, () => new T.CylinderGeometry(ratio, 1, 1, n))
    return this.part(g, c, center, [bottom, height, bottom], r)
  }
  ring(c: Paint, center: Triple, radius: number, thickness: number, r: Triple = [Math.PI / 2, 0, 0]) {
    const n = this.detail > 1 ? 36 : 20
    const g = geometry(
      't' + radius + ':' + thickness + ':' + n,
      () => new T.TorusGeometry(radius, thickness, this.detail > 1 ? 10 : 5, n),
    )
    return this.part(g, c, center, one, r)
  }
  bar(c: Paint, from: Triple, to: Triple, radius: number, top = radius, n = 8) {
    const v = new T.Vector3(...to).sub(new T.Vector3(...from))
    const length = v.length()
    const e = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
    )
    return this.cyl(
      c,
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
      top,
      radius,
      length,
      [e.x, e.y, e.z],
      n,
    )
  }
  tube(c: Paint, points: Triple[], radius: number, segments = 12) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const g = new T.TubeGeometry(curve, segments, radius, this.detail >= 2 ? 10 : 5)
    this.part(g, c, none)
    return this
  }
  // Smooth tapered forms (ears, fur tufts, leaves, paws) use a swept cross section.
  sweep(c: Paint, rows: [number, number, number, number, number][], n = this.detail > 1 ? 30 : 10) {
    const vertex: number[] = [],
      triangles: number[] = []
    for (let i = 0; i < rows.length; i++) {
      const [x, y, z, rx, rz] = rows[i]
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n
        vertex.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz)
        if (i) {
          const u = (i - 1) * n + j,
            v = (i - 1) * n + ((j + 1) % n)
          triangles.push(u, u + n, v, v, u + n, v + n)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertex, 3))
    geo.setIndex(triangles)
    geo.computeVertexNormals()
    return this.part(geo, c, none)
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.faces)
    g.computeBoundingSphere()
    return g
  }
}
export class Kit {
  cache = new Map<string, T.BufferGeometry>()
  matte = new T.MeshLambertMaterial({ vertexColors: true })
  gloss = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0 })
  lit = new T.MeshBasicMaterial({ vertexColors: true })
  private extras = new Set<T.Material | T.Texture | T.BufferGeometry>()
  keep<T extends import('three').Material | import('three').Texture | import('three').BufferGeometry>(
    value: T,
  ) {
    this.extras.add(value)
    return value
  }
  mesh(name: string, make: () => Sculpt, material: T.Material = this.matte) {
    let g = this.cache.get(name)
    if (!g) {
      g = make().geo()
      this.cache.set(name, g)
    }
    const m = new T.Mesh(g, material)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
  dispose() {
    for (const item of [...this.cache.values(), this.matte, this.gloss, this.lit, ...this.extras])
      item.dispose()
    this.extras.clear()
    this.cache.clear()
  }
}
export function attach<T extends import('three').Object3D>(
  parent: import('three').Object3D,
  node: T,
  x = 0,
  y = 0,
  z = 0,
) {
  node.position.set(x, y, z)
  parent.add(node)
  return node
}
export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}
export const pi = Math.PI
