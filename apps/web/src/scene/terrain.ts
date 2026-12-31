import * as T from 'three'
import { angle, at, bed, bowl, chair, gate, halfWidth, local, spout } from '@friendly/sim'
import type { Match, Point } from '@friendly/protocol'
import { Kit, Sculpt, seeded, attach, pi } from './sculpt'
import {
  bench,
  block,
  bush,
  cream,
  fence,
  flowers,
  grass,
  hydrant,
  lamp,
  metal,
  tree,
  woodLight,
} from './scenery'
import { fountainModel, grill, house, kennel, monument, owner, waterBowl } from './props'
import { colours } from './dog'

const point3 = (p: Point, y: number): [number, number, number] => [p.x, y, p.y]
function yard(n: number) {
  const g = new Sculpt()
  const span = halfWidth(n, 7.2)
  const r = seeded(88 + n)
  // Widen the paving radially outside the gate for large groups.
  for (let i = 0; i < 9; i++) {
    const y = 7.445 + i
    const w = halfWidth(n, y)
    g.box(i % 2 === 0 ? '#99d755' : '#a2db5c', [0, -0.041, y], [w * 2, 0.115, 1.008])
  }
  fence(g, -span, -0.638, 7.05)
  fence(g, 0.638, span, 7.05)
  for (const s of [-1, 1]) {
    const x = s * 0.682
    g.box('#b07842', [x, 0.501, 7.06], [0.171, 1.018, 0.162]).box(
      cream,
      [x, 1.029, 7.06],
      [0.227, 0.122, 0.222],
    )
    for (let i = 0; i < 21; i++) {
      const y = 7.26 + i * 0.341,
        w = halfWidth(n, y)
      g.box(
        i % 2 ? '#dd9d5a' : '#e3a65c',
        [s * w, 0.377, y],
        [0.148, 0.774, 0.318],
        [0, 0, (r() - 0.5) * 0.11],
      )
      if (i % 3 === 0) bush(g, s * (w - 0.335), 0, y, 0.567 + r() * 0.33, i % 4)
    }
    for (let i = 0; i < 17; i++) {
      const y = 7.56 + r() * 5.48,
        x = s * (1.72 + r() * (halfWidth(n, y) - 2.08))
      if (i % 4 === 0) flowers(g, x, y, 0.81, '#fffada')
      else grass(g, x, y, 0.97)
    }
  }
  for (let y = 8; y <= 11; y++)
    for (let x = -1; x <= 1; x++) {
      g.box('#75b847', [x, 0.025, y], [0.979, 0.037, 0.968], [0, 0, 0], 0.014).box(
        (x + y) % 2 === 0 ? '#bce572' : '#b2dd6b',
        [x, 0.057, y],
        [0.903, 0.051, 0.906],
        [0, 0, 0],
        0.02,
      )
      for (const k of [-1, 1])
        for (const j of [-1, 1])
          g.cyl('#91c753', [x + j * 0.354, 0.086, y + k * 0.34], 0.041, 0.041, 0.017)
    }
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++)
      g.box(
        i % 2 ? '#f0ce99' : '#f6d79e',
        [i * 0.622 - 1.04, 0.024, 11.816 + j * 0.646],
        [0.618, 0.081, 0.639],
        [0, 0, 0],
        0.03,
      )
  }
  g.box('#f5d399', [0, 0.036, 7.065], [1.121, 0.089, 0.959])
  for (let i = 0; i < 7; i++) {
    g.cyl('#f3d9a1', [-2.15 + 0.283 * i, 0.027, 12.386 - 0.063 * i], 0.215, 0.23, 0.069, [0, 0, 0], 8)
  }
  return g
}
function surroundings(n: number) {
  const g = new Sculpt(),
    r = seeded(382)
  g.box('#76bd4b', [0, -0.26, 0], [95, 0.336, 95])
  if (n === 2) {
    // The park itself is a rectangle, with separate paths for the two streams.
    g.box('#8cd456', [0, -0.08, 0], [12.77, 0.16, 14])
    for (const s of [-1, 1]) {
      for (let j = -17; j <= 17; j++)
        for (let k = 0; k < 2; k++) {
          g.box(
            (j + k) % 2 ? '#c3cabe' : '#d9d9c9',
            [s * (6.55 + 0.871 * k), -0.026, j * 0.895],
            [0.855, 0.128, 0.874],
          )
        }
      for (let j = -17; j < 17; j++) {
        const z = j * 0.87
        g.box('#676f78', [s * 9, -0.044, z], [2.39, 0.109, 0.887])
        if (j % 2 === 0) g.box('#f2e7cd', [s * 9, 0.019, z], [0.105, 0.018, 0.838])
        if (j % 4 === 0) tree(g, s * 7.731, z, 0.71 + r() * 0.226, j + 20)
      }
    }
    for (let y = -7; y <= 7; y++) {
      const dx = Math.abs(y) < 3 ? 0.83 : Math.max(0, (4.9 - Math.abs(y)) * 0.358)
      for (const s of [-1, 1])
        g.box(
          (y + s) % 2 ? '#efcd91' : '#f5d898',
          [s * Math.max(0.449, dx), 0.009, y],
          [1.04, 0.045, 0.995],
          [0, 0, 0],
          0.013,
        )
    }
    for (let x = -5; x <= 5; x++)
      g.box(x % 2 ? '#f7d795' : '#f5d9a5', [x, 0.018, 0], [0.994, 0.049, 1.097])
    for (let i = 0; i < 190; i++) {
      const x = r() * 11.7 - 5.85,
        z = r() * 13.7 - 6.85
      if (Math.abs(x) < 1.56 || Math.abs(z) < 0.58) continue
      if (i % 6 === 0) flowers(g, x, z, 0.59 + r() * 0.49)
      else grass(g, x, z, 0.67 + r() * 0.51)
    }
  } else {
    g.cyl('#90d752', [0, -0.063, 0], 7.52, 7.62, 0.137, [0, 0, 0], 64)
    for (let s = 0; s < n; s++) {
      for (let j = 1; j <= 7; j++) {
        const pt = at(s, 0, j, n)
        g.box(
          j % 2 ? '#efca8a' : '#f8d8a1',
          [pt.x, 0.01 + s * 0.0006, pt.y],
          [1.11, 0.046, 0.999],
          [0, angle(s, n), 0],
        )
      }
      for (let j = 0; j < 13; j++) {
        const p = at(s, 0.671 + r() * 1.23, r() * 3.92 + 2.42, n)
        if (j % 5 === 0) flowers(g, p.x, p.y, 0.85)
        else grass(g, p.x, p.y, 0.61)
      }
    }
    g.cyl('#efcb91', [0, 0.049, 0], 1.22, 1.22, 0.053, [0, 0, 0], 24)
    for (let i = 0; i < 32; i++) {
      const p = at(i, 0, 17.42, 32)
      tree(g, p.x, p.y, 0.84 + r() * 0.53, i)
    }
  }
  return g
}
export function terrain(kit: Kit, scene: T.Scene, m: Match, viewer: number) {
  const n = m.players.length
  const gates: T.Group[] = [],
    owners: T.Mesh[] = [],
    flames: T.Mesh[] = []
  const obstacles: { obj: T.Mesh; pos: Point; height: number }[] = []
  function add(
    name: string,
    p: Point,
    make: (g: Sculpt) => Sculpt,
    rot = 0,
    size = 1,
    fadeHeight = 0,
    y = 0.044,
  ) {
    const node = attach(
      scene,
      kit.mesh(name, () => make(new Sculpt(1))),
      ...point3(p, y),
    )
    node.rotation.y = rot
    node.scale.setScalar(size)
    if (fadeHeight) {
      const material = kit.keep(kit.matte.clone())
      material.transparent = true
      node.material = material
      obstacles.push({ obj: node, pos: p, height: fadeHeight })
    }
    return node
  }
  scene.add(kit.mesh('land', () => surroundings(n)))
  const yardMesh = kit.mesh('yard', () => yard(n))
  for (let i = 0; i < n; i++) {
    const a = angle(i, n)
    const base = yardMesh.clone()
    scene.add(base)
    base.rotation.y = a
    const centre = gate(i, n)
    const pivot = attach(scene, new T.Group(), centre.x, 0.063, centre.y)
    pivot.rotation.y = a
    for (const s of [-1, 1]) {
      const leaf = attach(
        pivot,
        kit.mesh('gate' + s, () => {
          const g = new Sculpt()
          for (const y of [0.29, 0.689]) g.box(woodLight, [-s * 0.29, y, 0], [0.587, 0.101, 0.101])
          for (let j = 0; j < 3; j++)
            g.box(cream, [-s * (0.124 + j * 0.188), 0.414, 0], [0.156, 0.839, 0.068])
          return g
        }),
        0.6 * s,
      )
      leaf.userData.sign = s
    }
    gates.push(pivot)
    add('bed', bed(i, n), kennel, a + 0.31, 1.03, 1.3)
    add('bowl', bowl(i, n), waterBowl)
    add('grill', at(i, 1.744, 13.07, n), grill, a - 0.41, 1.03, 1.2)
    owners.push(add('chair', chair(i, n), owner, a, 1.02, 1.51, 0.086))
    const home = add('house', at(i, 2.65, 16.91, n), house, a, 0.82, 2.52)
    home.userData.home = true
    add(
      'banner' + i,
      at(i, -0.696, 7.008, n),
      (g) =>
        g
          .cyl(metal, [0, 0.868, 0], 0.035, 0.035, 1.727)
          .box(colours[i], [-0.273, 1.482, 0], [0.547, 0.351, 0.059]),
      a,
    )
    const ember = add(
      'smoke',
      at(i, 1.741, 13.07, n),
      (g) =>
        g
          .orb('#ffe69b', [0.13, 0.14, 0], [0.082, 0.175, 0.094])
          .orb('#ff9f3c', [-0.072, 0.081, 0.08], [0.086, 0.16, 0.069]),
      a,
      1,
      0,
      0.98,
    )
    flames.push(ember)
    if (i === 0 || n > 2) add('fountain', spout(i, n), fountainModel, a, n > 2 ? 0.69 : 0.96, 1)
    if (n <= 2) {
      add('bench', at(i, 4.729, 2.112, n), bench, a - 0.71)
      add('bench', at(i, -5.012, 1.928, n), bench, a + 1.273)
      add(
        'frame',
        at(i, 4.23, 9.23, n),
        (g) => {
          for (const s of [-1, 1]) g.cyl('#278481', [0.879 * s, 0.816, 0], 0.046, 0.048, 1.63)
          for (const y of [0.641, 1.62]) g.bar('#318c90', [-0.903, y, 0], [0.903, y, 0], 0.048)
          for (const s of [-1, 1])
            g.box(
              s === 1 ? '#e56141' : '#fff4d8',
              [s * 0.407, 1.328, 0.04],
              [0.58, 0.623, 0.06],
              [0.04, 0, s * 0.044],
            )
          return g
        },
        a + 0.34,
        1,
        1.62,
      )
      add(
        'hedge',
        at(i, -5.24, 10.06, n),
        (g) => {
          tree(g, 0, 0, 1.026, 1)
          return g
        },
        a,
        1,
        2.7,
      )
      for (let j = -2; j <= 2; j++) {
        const p = at(i, 12.31, 6.077 * j, n)
        const b = add(
          'apt' + (j + 2),
          p,
          (g) => block(g, j + 2, 3 + (Math.abs(j) % 2)),
          a - pi / 2,
          0.854,
          4,
        )
        if (local(viewer, p, n).y > 8) b.scale.y *= 0.82
      }
    } else if (n >= 3) add('flat' + (i % 4), at(i, 0, 20.821, n), (g) => block(g, i % 4, 4), a + pi, 1)
  }
  for (const obj of m.places) {
    const where = obj.pos
    switch (obj.kind) {
      case 'lamp':
        add('lamp', where, lamp, 0, n === 2 ? 0.86 : 0.723, 2.2)
        break
      case 'hydrant':
        add('hydrant', where, hydrant, angle(viewer, n), 1.04, 0.93)
        break
      case 'tree':
        add(
          'tree' + (obj.id % 3),
          where,
          (g) => {
            tree(g, 0, 0, n === 2 ? 0.872 : 0.71, obj.id % 3)
            return g
          },
          0,
          1,
          2.37,
        )
        break
      case 'statue':
        add('statue', where, monument, 0, 0.95, 1.692)
        break
    }
  }
  return { gates, owners, flames, obstacles }
}
