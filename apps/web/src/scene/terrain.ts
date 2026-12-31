import * as T from 'three'
import { angle, at, bowl, chair, gate, halfWidth, local, spout } from '@friendly/sim'
import type { Match, Point } from '@friendly/protocol'
import { Kit, Sculpt, seeded, attach, pi } from './sculpt'
import {
  bench,
  block,
  bush,
  cream,
  fence,
  grass,
  hydrant,
  lamp,
  metal,
  tree,
  woodLight,
} from './scenery'
import { fountainModel, grill, house, kennel, monument, owner, waterBowl } from './props'
import { colours } from './dog'

// Flat colour and contact shadows are baked into the terrain's existing
// draw call. A little tuft of daisies is a few dozen triangles in total.
const disk = new T.CircleGeometry(1, 10)
const petal = new T.CircleGeometry(1, 5)
const plane = new T.PlaneGeometry(1, 1)
const crown = new T.SphereGeometry(1, 7, 4)
function oval(g: Sculpt, c: string, x: number, z: number, rx: number, rz: number, h = 0.023, roll = 0) {
  g.part(disk, c, [x, h, z], [rx, rz, 1], [-pi / 2, 0, roll])
}
function strip(g: Sculpt, c: string, x: number, z: number, w: number, d: number, h = 0.023, roll = 0) {
  g.part(plane, c, [x, h, z], [w, d, 1], [-pi / 2, 0, roll])
}
function daisy(g: Sculpt, x: number, z: number, scale: number, tint: string) {
  const y = 0.115 * scale
  g.cyl('#40843c', [x, 0.043, z], 0.017, 0.031, 0.099, [0, 0, 0.227], 4)
  for (let i = 0; i < 5; i++) {
    const a = pi * 0.4 * i
    g.part(
      petal,
      tint,
      [x + 0.06 * scale * Math.cos(a), y, z + 0.055 * scale * Math.sin(a)],
      [0.056 * scale, 0.053 * scale, 1],
      [-1.27, 0, a],
    )
  }
  g.part(petal, '#f59626', [x, y + 0.026, z + 0.01], [0.046 * scale, 0.046 * scale, 1], [-1.27, 0, 0])
}
function blooms(g: Sculpt, x: number, z: number, side: number, tint = cream) {
  oval(g, '#7cb840', x, z, 0.414, 0.178, 0.034, -side * 0.354)
  for (const [i, dx, dz] of [
    [0, -0.183, 0.011],
    [1, 0.085, -0.082],
    [2, 0.195, 0.133],
  ]) {
    daisy(g, x + dx * side, z + dz, i === 0 ? 1.13 : 0.863, i === 2 ? '#ffcd36' : tint)
  }
}
function paw(g: Sculpt, x: number, z: number, a: number, dark = false) {
  const c = dark ? '#81bf43' : '#e6bb7c'
  const h = dark ? 0.033 : 0.039
  oval(g, c, x, z, 0.106, 0.086, h, a)
  for (const s of [-1, 0, 1]) {
    const u = s * 0.089,
      v = 0.134 - Math.abs(s) * 0.031
    oval(
      g,
      c,
      x + u * Math.cos(a) + v * Math.sin(a),
      z + u * Math.sin(a) - v * Math.cos(a),
      0.035,
      0.051,
      h,
      -a - 0.39 * s,
    )
  }
}
function kennelSpot(n: number) {
  // Leave the actual spawn at the front of the porch. Narrow radial yards
  // have less room between the fence and the building slots.
  const z = n >= 9 ? 10.71 : 11.15
  const x = -Math.min(3.77, halfWidth(n, z - 0.42) - 0.907)
  return { x, z, scale: n >= 9 ? 0.858 : 1.02 }
}

const flatsOffset = (n: number) => (0.214 * n) / (2 * pi)

const point3 = (p: Point, y: number): [number, number, number] => [p.x, y, p.y]
function yard(n: number) {
  const g = new Sculpt()
  const span = halfWidth(n, 7.2)
  const r = seeded(88 + n)
  const porch = kennelSpot(n)
  // Widen the lawn radially outside the gate for large groups.
  for (let i = 0; i < 9; i++) {
    const z = 7.445 + i
    const w = halfWidth(n, z)
    g.box(i % 2 === 0 ? '#99d255' : '#a2d95c', [0, -0.041, z], [w * 2, 0.115, 1])
    if (i > 0 && i < 7)
      for (const s of [-1, 1]) {
        const x = s * (w - 0.296)
        strip(g, '#7ab544', x, z, 0.5, 0.998, 0.022, -s * (n > 5 ? 0.185 : 0))
      }
  }
  // Sunlit and shaded grass along the feet of the pickets.
  for (const s of [-1, 1]) {
    const width = span - 0.637
    strip(g, '#79ad3e', s * (span - width * 0.5), 7.15, width, 0.279, 0.026)
    for (let i = 0; i < Math.floor(width / 0.27); i++)
      strip(g, '#82bc42', s * (0.746 + i * 0.27), 7.285, 0.185, 0.217, 0.028, -0.356)
    if (span > 2.91) {
      blooms(g, s * 1.973, 7.648, s, s === 1 ? '#ff9670' : cream)
      blooms(g, s * (span - 0.841), 7.613, s, '#fff5cd')
    }
  }
  oval(g, '#7db13e', porch.x + 0.08, porch.z + 0.09, 1 * porch.scale, 0.795 * porch.scale, 0.021)
  oval(g, '#8dc242', -2.895, 11.917, 0.694, 0.574, 0.024)
  oval(g, '#bed66d', -2.811, 11.851, 0.579, 0.458, 0.026)
  oval(g, '#79b044', -2.052, 12.912, 0.455, 0.385, 0.026)
  oval(g, '#7eb145', 1.852, 13.113, 0.655, 0.508, 0.024)
  oval(g, '#88bd4d', 1.936, 13.142, 0.763, 0.407, 0.022)
  paw(g, -1.72, 12.158, 1.144, true)
  paw(g, -2.14, 11.926, 1.324, true)
  for (let i = 0; i < 3; i++) paw(g, -1.148 - 0.279 * i, 14.299 + 0.351 * i, -0.454, true)
  for (const s of [-1, 1]) {
    if (span > 3.1) {
      oval(g, '#89c24a', s * 2.559, 9.12, 0.647, 0.342, 0.021, 0.388 * s)
      oval(g, '#9bce51', s * 2.12, 10.031, 0.368, 0.193, 0.022)
      if (s > 0) blooms(g, 2.284, 10.526, 1)
    }
    const w = halfWidth(n, 14.5)
    blooms(g, s * (w - 1.228), 14.058, s, s === 1 ? '#f68c61' : '#fff9be')
    if (s < 0) {
      for (let j = 0; j < 4; j++)
        bush(g, -w + 0.516 + 0.522 * j, 0, 15.46 + r() * 0.226, 0.74 + r() * 0.33, (j + 2) % 5)
      blooms(g, -w + 1.689, 14.923, 1, '#ffb460')
    }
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
      if (i % 3 === 0 && !(s < 0 && n >= 8 && Math.abs(y - porch.z) < 1.17)) {
        oval(g, '#6fa242', s * (w - 0.319), y, 0.574, 0.392, 0.03)
        bush(g, s * (w - 0.318), 0, y, 0.567 + r() * 0.33, i % 4)
      }
    }
    for (let i = 0; i < 19; i++) {
      const z = 7.62 + r() * 6.159
      const x = s * (1.79 + r() * (halfWidth(n, z) - 2.15))
      if (Math.hypot(x - porch.x, z - porch.z) < 1 || Math.hypot(x + 2.7, z - 12) < 1.07) continue
      if (i % 5 === 0) daisy(g, x, z, 0.905, '#fffada')
      else grass(g, x, z, 0.83 + r() * 0.483)
    }
  }
  // A well-trodden garden path replaces the twelve construction pads.
  for (let i = 0; i < 14; i++) {
    const z = 7.27 + i * 0.327,
      x = Math.sin(i * 0.42) * 0.092
    strip(g, i % 2 ? '#eec78f' : '#f6d79e', x, z, 1.04 + Math.sin(i * 1.63) * 0.14, 0.349, 0.043)
    if (i % 3 === 0) paw(g, x + (i % 2 ? 0.13 : -0.13), z, -0.23)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) grass(g, s * (0.78 + r() * 0.7), 7.81 + i * 0.63, 0.7)
    blooms(g, s * 1.38, 10.48, s, s === 1 ? '#ff8e88' : '#fff4bf')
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
  for (let i = 0; i < 3; i++) {
    const x = -1.945 + 0.293 * i,
      z = 12.567 - 0.093 * i
    g.cyl(i % 2 === 0 ? '#fbe1aa' : '#ebc98e', [x, 0.033, z], 0.142, 0.164, 0.069, [0, 0, 0], 7)
  }
  // The garden path continues to the front door and softens the lawn edge.
  for (let i = 0; i < 4; i++)
    strip(
      g,
      i % 2 ? '#ebd2a3' : '#ead7ad',
      0.66 + 0.275 * i,
      14.01 + 0.344 * i,
      0.795,
      0.32,
      0.034,
      -0.075,
    )
  for (const s of [-1, 1]) {
    const w = halfWidth(n, 15.35)
    if (s > 0 && w < 4.2) continue
    for (let k = 0; k < 4; k++) {
      const x = s * (w - 0.192 - 0.387 * k)
      strip(g, '#89bd49', x, 15.601, 0.393, 0.746, 0.019)
    }
  }
  return g
}
// The avenue continues outside the arena. Only the playable trees use the
// detailed model; each background crown is a handful of low-poly volumes.
function shadeTree(g: Sculpt, x: number, z: number, size: number, variant = 0, base = -0.055) {
  const c = [
    ['#41864a', '#669d47', '#8dba51'],
    ['#327952', '#48944e', '#73ae47'],
    ['#538d42', '#7bb344', '#a7c64b'],
  ][Math.abs(variant) % 3]
  if (base > 0) {
    strip(g, '#9b9f82', x, z, 0.684, 1.023, base + 0.008)
    oval(g, '#808b69', x, z, 0.267, 0.414, base + 0.012)
  } else oval(g, '#75a34b', x + 0.08 * size, z + 0.089 * size, 0.81 * size, 0.547 * size, base + 0.01)
  g.cyl(
    '#83573a',
    [x, base + 0.529 * size, z],
    0.081 * size,
    0.134 * size,
    1.121 * size,
    [0, 0, 0.071],
    6,
  )
  for (const [j, dx, y, dz, r] of [
    [0, -0.327, 1.21, 0.07, 0.63],
    [1, 0.284, 1.31, -0.133, 0.725],
    [2, -0.12, 1.715, -0.105, 0.564],
  ]) {
    g.part(
      crown,
      c[j],
      [x + dx * size, base + y * size, z + dz * size],
      [r * size, r * size * 1.105, r * size],
      [0, j * 0.66, 0],
      0.387,
    )
  }
}
function car(g: Sculpt, x: number, z: number, paint: string) {
  oval(g, '#4b555a', x + 0.047, z + 0.045, 0.612, 0.952, 0.025)
  g.box(metal, [x, 0.144, z], [0.86, 0.193, 1.605])
    .box(paint, [x, 0.309, z], [0.838, 0.259, 1.728])
    .box('#456474', [x, 0.501, z + 0.079], [0.771, 0.241, 0.947])
    .box(paint, [x, 0.645, z + 0.109], [0.762, 0.101, 0.682])
    .box('#566c74', [x, 0.702, z + 0.035], [0.462, 0.011, 0.251])
    .box('#b0c9cd', [x, 0.542, z - 0.384], [0.601, 0.071, 0.061])
  for (const side of [-1, 1]) {
    for (const j of [-1, 1])
      g.box('#35434c', [x + 0.401 * side, 0.167, z + j * 0.56], [0.103, 0.287, 0.293])
    g.box('#ffe7a7', [x + side * 0.274, 0.342, z - 0.867], [0.182, 0.081, 0.05]).box(
      '#bc3932',
      [x + side * 0.292, 0.296, z + 0.861],
      [0.164, 0.102, 0.062],
    )
  }
}
function crossing(g: Sculpt, x: number, z: number) {
  for (let i = -3; i <= 3; i++) strip(g, '#f1e4c9', x + 0.327 * i, z, 0.174, 0.913, 0.029)
}
function apartment(g: Sculpt, style: number, levels: number) {
  block(g, style, levels)
  const h = levels * 1.263 + 0.366
  g.box('#88939a', [1.58, h + 0.091, -0.31], [1.541, 0.121, 0.986])
  for (let i = -1; i <= 1; i++)
    g.box('#58677a', [1.58 + i * 0.44, h + 0.162, -0.31], [0.353, 0.04, 0.759])
  g.box('#eee4cb', [0.18, h / 2, -1.774], [0.599, h, 0.068])
  for (const i of [-2, -1, 1, 2]) {
    for (let j = 0; j < levels; j++) {
      const x = 1.316 * i,
        y = 0.761 + 1.263 * j
      g.box('#f8ebd1', [x, y, -1.819], [0.914, 0.826, 0.106])
        .box((i + j) % 2 ? '#587891' : '#7fa2b2', [x, y, -1.881], [0.784, 0.682, 0.05])
        .box('#ebe4d9', [x + 0.057, y, -1.913], [0.049, 0.704, 0.023])
    }
  }
  return g
}
// Keep distant facades quiet: an awning, a few windows and a pitched or
// vented roof are enough to continue the housing estate at the widest zoom.
function outbuilding(g: Sculpt, x: number, z: number, q: number) {
  const wall = ['#d9b786', '#dd9b71', '#83b0a1', '#c8ae8a'][q % 4]
  const h = q % 2 === 0 ? 1.341 : 2.174
  strip(g, '#6a9a4f', x + 0.18, z + 0.127, 4.876, 2.964, -0.048)
  g.box(wall, [x, h / 2 - 0.055, z], [4.476, h, 2.483])
  for (const s of [-1, 1]) {
    g.box('#efe3c1', [x + s * 0.97, h * 0.584, z + 1.237], [1.083, 0.69, 0.08]).box(
      '#73949b',
      [x + s * 0.97, h * 0.584, z + 1.292],
      [0.906, 0.553, 0.063],
    )
    if (q % 2 === 0)
      g.box(
        s > 0 ? '#bf7451' : '#cb855e',
        [x + s * 1.151, h + 0.251, z],
        [2.448, 0.121, 2.674],
        [0, 0, -s * 0.238],
      )
  }
  if (q % 2)
    g.box('#74868d', [x, h, z], [4.759, 0.147, 2.696]).box(
      '#c89977',
      [x + 0.919, h + 0.198, z - 0.37],
      [0.61, 0.381, 0.46],
    )
}
function avenues(g: Sculpt) {
  const r = seeded(71)
  // Two through streets, a crosswalk to each playground and a side street
  // behind the houses, with a much quieter lane behind the apartment blocks.
  for (const s of [-1, 1]) {
    strip(g, '#83ba58', s * 18.922, 0, 10.236, 37.5, -0.076)
    strip(g, '#c4c6a9', s * 18.451, 0, 0.89, 80, -0.067)
    strip(g, '#c4c2a8', s * 9, 0, 3.546, 131, -0.039)
    strip(g, '#707a81', s * 9, 0, 2.454, 131, 0.012)
    strip(g, '#8a9586', s * 25.128, 0, 2.284, 131, -0.034)
    strip(g, '#768582', s * 25.128, 0, 1.859, 131, -0.023)
    for (let j = -33; j <= 33; j++) {
      const z = j * 1.928
      if (
        Math.abs(Math.abs(z) - 20.51) < 1.76 ||
        Math.abs(Math.abs(z) - 37) < 1.74 ||
        Math.abs(Math.abs(z) - 14.89) < 1.09 ||
        Math.abs(z) < 1
      )
        continue
      strip(g, '#e6dec4', s * 9, z, 0.094, 0.892, 0.022)
    }
    for (const z of [-14.89, 0, 14.89]) crossing(g, s * 9, z)
    for (const z of [20.51, 37]) {
      strip(g, '#bdc1aa', 0, s * z, 104, 3.766, -0.047)
      strip(g, '#768287', 0, s * z, 104, 2.343, 0.013)
      for (let j = -21; j <= 21; j++) {
        const x = j * 2.013
        if (Math.abs(Math.abs(x) - 9) < 1.691 || Math.abs(Math.abs(x) - 25.128) < 1.465) continue
        strip(g, '#e1dabe', x, s * z, 0.853, 0.093, 0.025)
      }
    }
    for (let j = -20; j <= 20; j++) {
      for (let k = 0; k < 2; k++) {
        strip(
          g,
          (j + k) % 2 ? '#c3cabe' : '#d9d9c9',
          s * (6.547 + 0.864 * k),
          j * 0.91,
          0.852,
          0.895,
          0.036,
        )
      }
      if (j % 4 === 2 || j % 4 === -2)
        shadeTree(g, s * 7.526, j * 0.91, 0.865 + r() * 0.292, j + 18, 0.038)
    }
    strip(g, '#bfc4ac', s * 6.992, 0, 1.773, 38.526, 0.004)
    strip(g, '#ebe3bf', s * 7.841, 0, 0.078, 38.475, 0.041)
    strip(g, '#ddd7b8', s * 10.177, 0, 0.079, 38.564, 0.019)
    strip(g, '#9cc957', 0, s * 17.331, 12.338, 3.09, -0.057)
    strip(g, '#d7c299', s * 2.604, s * 18.647, 1.014, 1.073, -0.044)
    for (const x of [-4.33, -2.419, 5.064])
      shadeTree(g, s * x, s * (17.143 + r() * 0.905), 1 + r() * 0.466, Math.round(x), -0.038)
    for (let i = -3; i <= 3; i++) {
      const z = i * 5.25
      if (i % 2 !== 0) outbuilding(g, s * 21.536, z, (i + 3) / 2 + (s > 0 ? 1 : 0))
      else {
        strip(g, '#b3c598', s * 21.491, z, 4.301, 2.328, -0.059)
        strip(g, '#d7caa6', s * 21.38, z, 0.655, 2.635, -0.052)
        oval(g, '#86b455', s * 20.287, z, 0.671, 0.774, -0.039)
      }
      for (const x of [15.63, 17.425, 22.764, 27.28]) {
        if (x > 22 && x < 24 && i % 2 !== 0) continue
        shadeTree(g, s * (x + r() * 0.723), z + r() * 2, 1.027 + r() * 0.596, Math.round(x) + i)
      }
    }
    for (let j = -4; j <= 4; j++) {
      const x = j * 5.67
      if (j % 2 === 0) outbuilding(g, x, s * 24.502, Math.abs(j) + 1)
      for (let k = 0; k < 3; k++) {
        shadeTree(
          g,
          x - 1.42 + k * 1.469 + r(),
          s * (j % 2 === 0 ? 27.482 : 23.918 + r() * 1.665),
          0.968 + r() * 0.645,
          j + k,
        )
      }
    }
  }
}
function playground(n: number) {
  const g = new Sculpt()
  // Fill the larger wedges of three to six plot layouts with a sandpit,
  // a small slide and a seat, set back from the actual running lanes.
  const width = n === 5 ? 1.6 : 2.79
  oval(g, '#86bf50', 0, 0.589, width + 0.52, 3.892, -0.034)
  strip(g, '#dac9a3', 0, 4.073, 0.849, 4.589, -0.028)
  oval(g, '#af7346', 0, 0.083, width, 2.213, -0.021)
  oval(g, '#e7c984', 0, 0.08, width - 0.134, 2.045, -0.012)
  for (const s of [-1, 1]) {
    g.bar('#487591', [s * 0.383, 0, -0.856], [s * 0.383, 1.608, -0.856], 0.056)
    g.bar('#d95b38', [s * 0.356, 1.211, -0.647], [s * 0.356, 0.219, 1.075], 0.098)
    shadeTree(g, s * (width + 0.59), 3.094, 1.091, s + 2, -0.032)
  }
  g.box('#e97343', [0, 0.701, 0.233], [0.674, 0.117, 2.091], [0.514, 0, 0])
  for (let i = 0; i < 4; i++)
    g.bar('#6298ac', [-0.363, 0.247 + i * 0.291, -0.867], [0.363, 0.247 + i * 0.291, -0.867], 0.039)
  if (n <= 4) {
    shadeTree(g, -2.889, -2.213, 1.166, 1, -0.032)
    shadeTree(g, 3.017, -1.882, 1.432, 2, -0.032)
    g.part(bench(new Sculpt()).geo(), cream, [-2.664, 0.014, 0.235], [1, 1, 1], [0, pi / 2, 0])
  }
  return g.geo()
}
function farEnd(g: Sculpt) {
  for (const s of [-1, 1]) {
    outbuilding(g, s * 3.771, -4.946, s + 2)
    strip(g, '#789f59', s * 3.62, 3.864, 6.461, 4.114, -0.065)
    strip(g, '#aec397', s * 3.62, 3.864, 5.896, 3.717, -0.061)
    outbuilding(g, s * 3.249, 4.14, s + 1)
    shadeTree(g, s * 6.831, -5.553, 1.296, 1)
    shadeTree(g, s * 1.584, 3.124, 1.166, 2)
    shadeTree(g, s * 4.116, 7.011, 1.335, 0)
  }
  return g
}
function radialStreet(g: Sculpt, n: number) {
  const circle = (r: number, h: number, c: string) =>
    g.part(new T.CircleGeometry(r, 80), c, [0, h, 0], [1, 1, 1], [-pi / 2, 0, 0])
  circle(27.251, -0.083, '#c6c6b0')
  circle(26.811, -0.078, '#758187')
  circle(24.403, -0.072, '#c6c6b0')
  circle(23.868, -0.069, '#8abd59')
  circle(19.913, -0.053, '#ddd8bd')
  circle(18.741, -0.045, '#92c655')
  for (let i = 0; i < 80; i++) {
    const p = at(i, 0, 25.607, 80)
    strip(g, '#eae2ca', p.x, p.y, 0.963, 0.101, -0.071, angle(i, 80))
  }
  const island = n <= 5 ? playground(n) : null
  for (let i = 0; i < n; i++) {
    const plant = (x: number, y: number, size: number, v: number, sector = i) => {
      const p = at(sector, x, y, n)
      shadeTree(g, p.x, p.y, size, v, -0.033)
    }
    plant(-2.87, 17.332, 1.111, 2)
    const offset = i - flatsOffset(n)
    plant(-4.623, 20.717, 1.037, 1, offset)
    plant(4.862, 21.866, 1.196, 2, offset)
    if (island) {
      const o = at(i + 0.5, 0, n === 5 ? 13.01 : 12.481, n)
      g.part(island, cream, [o.x, 0, o.y], [1, 1, 1], [0, angle(i + 0.5, n), 0])
    }
    if (n <= 8) {
      plant(-5.257, 16.584, 0.983, 1)
      plant(5.631, 17.272, 1.267, 0)
    }
    if (n < 7) {
      for (const x of [-8, -6.69, 7.086]) plant(x, 14.431, 1.267, Math.floor(x))
    }
    const p = at(i, 2.617, 18.447, n)
    strip(g, '#d9cea6', p.x, p.y, 1.125, 1.515, -0.036, angle(i, n))
  }
  for (let i = 0; i < 50; i++) {
    const p = at(i, 0, 28.76 + (i % 3) * 1.21, 50)
    shadeTree(g, p.x, p.y, 1.11 + (i % 4) * 0.16, i)
  }
}
function surroundings(n: number) {
  const g = new Sculpt(),
    r = seeded(382)
  g.box('#76bd4b', [0, -0.26, 0], [132, 0.336, 132])
  if (n === 2) {
    avenues(g)
    g.box('#8ad153', [0, -0.08, 0], [12.77, 0.16, 14])
    // A soft bend in the paving follows the two actual running lanes.
    const lane = (z: number) => 0.454 + Math.min(0.405, Math.max(0, 5 - Math.abs(z)) * 0.177)
    for (let i = -9; i < 9; i++) {
      const dz = 0.777
      const z = dz * (i + 0.5),
        x = (lane(z - dz / 2) + lane(z + dz / 2)) * 0.5
      const turn = Math.atan2(lane(z + dz / 2) - lane(z - dz / 2), dz)
      for (const s of [-1, 1]) {
        strip(g, '#d7ad71', s * x, z, 1.016, dz + 0.134, 0.009, turn * s)
        strip(
          g,
          i % 2 ? '#f4d396' : '#f6dba3',
          s * x,
          z,
          0.94,
          dz + 0.079,
          0.014 + (i % 2) * 0.002,
          turn * s,
        )
      }
    }
    strip(g, '#c7aa72', 0, 0, 11.115, 1.206, 0.026)
    for (let x = -5; x <= 5; x++) strip(g, x % 2 ? '#f7d795' : '#f5d9a5', x, 0, 0.987, 1.104, 0.035)
    for (const s of [-1, 1]) {
      oval(g, '#8dc64c', s * 4.141, s * 3.955, 1.47, 0.906, 0.004)
      oval(g, '#7abd49', s * 4.136, s * 3.937, 0.821, 0.622, 0.008)
      oval(g, '#77bb43', s * 4.786, s * 2.186, 1.191, 0.446, 0.016, -0.71)
      oval(g, '#7cbf44', s * -4.97, s * 1.927, 1.033, 0.442, 0.014, 1.273)
      oval(g, '#83c649', s * -2.292, s * 3.812, 0.835, 0.382, 0.004, -0.232)
      oval(g, '#94d553', s * 2.312, s * 5.887, 0.688, 0.429, 0.003, 0.406)
      for (let j = 0; j < 3; j++)
        paw(g, s * (0.587 + (j % 2) * 0.213), s * (2.635 + j * 0.368), s > 0 ? pi - 0.296 : -0.36)
    }
    for (let i = 0; i < 148; i++) {
      const x = r() * 11.7 - 5.85,
        z = r() * 13.7 - 6.85
      if (Math.abs(x) < 1.56 || Math.abs(z) < 0.68) continue
      if (i % 11 === 0) blooms(g, x, z, i % 2 ? 1 : -1)
      else if (i % 6 === 0) daisy(g, x, z, 0.61 + r() * 0.518, cream)
      else grass(g, x, z, 0.67 + r() * 0.51)
    }
  } else {
    radialStreet(g, n)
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
        if (j % 5 === 0) daisy(g, p.x, p.y, 0.85, cream)
        else grass(g, p.x, p.y, 0.61)
      }
    }
    g.cyl('#efcb91', [0, 0.049, 0], 1.22, 1.22, 0.053, [0, 0, 0], 24)
  }
  return g
}
export function terrain(kit: Kit, scene: T.Scene, m: Match, viewer: number) {
  const n = m.players.length
  const gates: T.Group[] = [],
    owners: T.Mesh[] = [],
    flames: T.Mesh[] = []
  const trees: T.Mesh[] = []
  const traffic: Array<(t: number) => void> = []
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
  function auto(paint: string) {
    return add(
      'auto' + paint,
      { x: 0, y: 0 },
      (g) => {
        car(g, 0, 0, paint)
        return g
      },
      0,
      1,
      0,
      0,
    )
  }
  if (n === 2) {
    for (const s of [-1, 1]) {
      for (const [lane, start, paint] of [
        [9.611, 6.12, s === 1 ? '#e98d46' : '#e46853'],
        [8.371, -9.36, s === 1 ? '#5ea7b0' : '#fbba44'],
        [9.611, -16.705, '#edc463'],
      ] as const) {
        const vehicle = auto(paint)
        const dir = lane > 9 ? s : -s
        vehicle.rotation.y = dir > 0 ? 0 : pi
        vehicle.position.x = s * lane
        traffic.push((time) => {
          vehicle.position.z = T.MathUtils.euclideanModulo(s * start - dir * time * 3.4 + 62, 124) - 62
        })
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const vehicle = auto(['#d37b43', '#659dac', '#c85448'][i % 3])
      const r = i % 2 ? 25.025 : 26.131
      const dir = i % 2 ? 1 : -1
      traffic.push((time) => {
        const turn = angle(i + 0.22, n) + (dir * time * 3.4) / r
        vehicle.position.set(r * Math.sin(turn), -0.083, r * Math.cos(turn))
        vehicle.rotation.y = turn - (dir * pi) / 2
      })
    }
  }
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
    const porch = kennelSpot(n)
    add('bed', at(i, porch.x, porch.z, n), kennel, a + 0.321, porch.scale, 1.31)
    add('bowl', bowl(i, n), waterBowl)
    add('grill', at(i, 1.744, 13.07, n), grill, a - 0.41, 1.03, 1.2)
    owners.push(add('chair', chair(i, n), owner, a, 1.02, 1.51, 0.086))
    const home = add('house', at(i, 2.65, 16.91, n), house, a, 0.82, 2.52)
    home.userData.home = true
    add(
      'banner' + i,
      at(i, -0.696, 7.008, n),
      (g) => {
        g.cyl(metal, [0, 0.868, 0], 0.035, 0.035, 1.727)
          .box(colours[m.players[i].team], [-0.317, 1.461, 0], [0.633, 0.391, 0.059])
          .cyl('#f9c254', [0, 1.763, 0], 0.057, 0.069, 0.094, [0, 0, 0], 7)
          .box(cream, [-0.071, 1.461, 0], [0.046, 0.39, 0.066])
          .cyl(cream, [-0.348, 1.409, 0], 0.087, 0.087, 0.069, [pi / 2, 0, 0], 7)
        for (const s of [-1, 0, 1])
          g.cyl(
            cream,
            [-0.348 + s * 0.1, 1.555 - Math.abs(s) * 0.042, 0],
            0.038,
            0.038,
            0.071,
            [pi / 2, 0, 0],
            6,
          )
        return g
      },
      a,
    )
    const ember = add(
      'smoke',
      at(i, 1.78, 12.895, n),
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
        at(i, -5.18, 9.55, n),
        (g) => {
          tree(g, 0, 0, 1.026, 1)
          return g
        },
        a,
        1,
        2.7,
      )
      for (const x of [-17, 0, 17]) add('farEnd', at(i, x, 37, n), farEnd, a, 1, 0, 0)
      for (let j = -2; j <= 2; j++) {
        const p = at(i, 12.31, 6.077 * j, n)
        const b = add(
          'apt' + (j + 2),
          p,
          (g) => apartment(g, j + 2, 3 + (Math.abs(j) % 2)),
          a - pi / 2,
          0.854,
          4,
        )
        if (local(viewer, p, n).y > 8) b.scale.y *= 0.82
      }
    } else {
      const sector = i - flatsOffset(n)
      add(
        'flat' + (i % 4),
        at(sector, 0, 22.661, n),
        (g) => apartment(g, i % 4, 4),
        angle(sector, n) + pi,
      )
      if (n <= 5)
        add(
          'outerFlat' + (i % 3),
          at(sector + 0.5, 0, 22.661, n),
          (g) => apartment(g, i % 3, 3),
          angle(sector + 0.5, n) + pi,
        )
      add('farEnd', at(i + 0.5, 0, 39.441, n), farEnd, angle(i + 0.5, n), 1, 0, 0)
    }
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
        trees.push(
          add(
            'tree' + (obj.id % 3),
            where,
            (g) => {
              tree(g, 0, 0, n === 2 ? 0.872 : n >= 8 ? 0.562 : 0.71, obj.id % 3)
              return g
            },
            0,
            1,
            n >= 8 ? 1.757 : 2.37,
          ),
        )
        break
      case 'statue':
        add('statue', where, monument, 0, 0.95, 1.692)
        break
    }
  }
  function animate(seconds: number, still: boolean, rain: boolean) {
    for (const drive of traffic) drive(still ? 0 : seconds)
    for (const [i, tree] of trees.entries()) {
      const wind = still
        ? 0
        : Math.sin(seconds * 1.81 + i * 0.36) + 0.4 * Math.sin(seconds * 3.16 - i * 0.95)
      tree.rotation.z = wind * (rain ? 0.043 : 0.018)
    }
  }
  return { gates, owners, flames, obstacles, animate }
}
