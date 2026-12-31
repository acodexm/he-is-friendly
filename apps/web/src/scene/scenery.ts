import * as T from 'three'
import { Kit, Sculpt, seeded, pi } from './sculpt'

export const cream = '#fff7da',
  metal = '#31475a',
  wood = '#bb6b39',
  woodLight = '#e9a155'
export function fence(g: Sculpt, from: number, to: number, z: number, size = 1, shade = '#f9d496') {
  const r = seeded(Math.round((from + 15) * 78))
  const across = (to - from) / (0.27 * size)
  for (let i = 0; i < Math.floor(across); i++) {
    const x = from + (0.15 + i * 0.27) * size
    const y = (0.37 + r() * 0.038) * size
    const lean = (r() - 0.5) * 0.11
    g.box(shade, [x, y, z], [0.218 * size, y * 2, 0.107 * size], [0, 0, lean], 0.026 * size)
      .box(
        shade,
        [x - Math.sin(lean) * y, 2 * y - 0.027 * size, z],
        [0.161 * size, 0.161 * size, 0.103 * size],
        [0, 0, pi / 4 + lean],
      )
      .ball('#99623b', [x, 0.56 * size, z + 0.064 * size], 0.017 * size)
  }
  for (const y of [0.23, 0.56])
    g.box(wood, [(from + to) / 2, y * size, z - 0.068 * size], [to - from, 0.095 * size, 0.112 * size])
}
export function tree(g: Sculpt, x: number, z: number, size = 1, variant = 0, detail = false) {
  const r = seeded(71 + variant * 33)
  const bark = '#895438'
  const shades = [
    ['#35834c', '#55a941', '#77c740', '#a0db4e'],
    ['#286c50', '#36954f', '#5aba4f', '#8dd04a'],
    ['#499640', '#72b930', '#aace36', '#d0df42'],
  ][Math.abs(variant) % 3]
  g.cyl(bark, [x, 0.687 * size, z], 0.081 * size, 0.165 * size, 1.375 * size, [0, 0, 0.044], 9)
  for (const s of [-1, 1]) {
    g.bar(
      bark,
      [x, 0.52 * size, z],
      [x + s * 0.399 * size, 1.21 * size, z + 0.03 * size],
      0.087 * size,
      0.047 * size,
    )
    g.bar(
      '#9a693d',
      [x, 0.28 * size, z],
      [x + s * 0.21 * size, 0.024, z + 0.17 * size],
      0.102 * size,
      0.063 * size,
    )
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * pi * 2
    const dx = (i === 6 ? 0 : Math.cos(a) * 0.507) * size,
      dz = (i === 6 ? 0 : Math.sin(a) * 0.451) * size
    const y = (i === 6 ? 2.16 : 1.55 + r() * 0.29) * size
    const radius = (0.583 + r() * 0.13) * size
    const c = shades[i === 6 ? 3 : i % 3]
    g.orb(c, [x + dx, y, z + dz], [radius, radius * 1.08, radius], [0, 0.8 * i, 0], 0.35)
    if (detail) {
      for (let j = 0; j < 7; j++) {
        const t = r() * pi * 2,
          k = r() * 0.8
        const rad = Math.sqrt(1 - k * k)
        const v = (0.12 + r() * 0.11) * size
        g.orb(
          shades[k > 0.6 ? 3 : 2],
          [x + dx + radius * rad * Math.cos(t), y + k * radius, z + dz + radius * rad * Math.sin(t)],
          [v, v * 0.58, v * 0.82],
          [0.22, r() * pi, r() - 0.5],
        )
      }
    }
  }
}
export function bush(g: Sculpt, x: number, y: number, z: number, size: number, t = 0) {
  const paints = ['#438849', '#63b94a', '#96d93d', '#459945', '#649d34']
  for (const [u, v, w, r] of [
    [-0.43, 0.31, 0.05, 0.391],
    [0.12, 0.413, 0, 0.5],
    [0.55, 0.29, 0.145, 0.339],
    [-0.018, 0.226, 0.381, 0.349],
  ]) {
    g.orb(
      paints[(t + Math.floor(Math.abs(u * 12))) % paints.length],
      [x + u * size, y + v * size, z + w * size],
      [r * size, r * 0.9 * size, r * size],
      [0, u + v, 0],
      0.32,
    )
  }
}
export function flowers(g: Sculpt, x: number, z: number, size: number, color = cream) {
  const stem = '#347c38'
  g.bar(stem, [x, 0.01, z], [x + 0.035 * size, 0.231 * size, z], 0.012 * size, 0.012 * size, 5).orb(
    '#5db432',
    [x + 0.078 * size, 0.085 * size, z],
    [0.093 * size, 0.028 * size, 0.041 * size],
    [0, 0.3, 0.55],
  )
  for (let i = 0; i < 5; i++) {
    const a = pi * 0.4 * i
    g.orb(
      color,
      [
        x + (0.036 + Math.cos(a) * 0.072) * size,
        (0.23 + Math.sin(a) * 0.066) * size,
        z - Math.sin(a) * 0.03 * size,
      ],
      [0.061 * size, 0.046 * size, 0.029 * size],
      [-0.49, 0, a],
    )
  }
  g.ball('#ffb014', [x + 0.035 * size, 0.24 * size, z + 0.022 * size], 0.049 * size)
}
export function grass(g: Sculpt, x: number, z: number, size: number) {
  for (const i of [-1, 0, 1]) {
    const h = (i === 0 ? 0.178 : 0.121) * size
    g.cyl(
      i === 1 ? '#91c635' : '#63af3a',
      [x + 0.061 * size * i, h * 0.49, z + 0.015 * i],
      0.007 * size,
      0.037 * size,
      h,
      [0.28, i * 0.33, -i * 0.468],
      4,
    )
  }
}
export function lamp(g: Sculpt) {
  const paint = '#2b5361'
  g.cyl(paint, [0, 0.237, 0], 0.119, 0.174, 0.47)
    .cyl(paint, [0, 1.078, 0], 0.06, 0.086, 1.677)
    .cyl('#e89d35', [0, 0.47, 0], 0.108, 0.109, 0.09)
    .cyl(paint, [0, 1.888, 0], 0.252, 0.092, 0.147)
    .cyl('#fff4ab', [0, 2.139, 0], 0.267, 0.186, 0.414)
    .cyl(paint, [0, 2.416, 0], 0.081, 0.336, 0.171)
    .ball(paint, [0, 2.548, 0], 0.07)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      g.bar(paint, [i * 0.126, 1.935, j * 0.126], [i * 0.184, 2.35, j * 0.184], 0.021)
    }
  return g
}
export function hydrant(g: Sculpt) {
  const red = '#ed3c2a',
    dark = '#b32727'
  g.cyl(dark, [0, 0.091, 0], 0.288, 0.314, 0.181)
    .cyl(red, [0, 0.47, 0], 0.23, 0.246, 0.772)
    .ring(dark, [0, 0.205, 0], 0.24, 0.028)
    .ring(red, [0, 0.83, 0], 0.251, 0.048)
    .orb(red, [0, 0.811, 0], [0.252, 0.218, 0.252])
    .cyl(dark, [0, 1.054, 0], 0.078, 0.083, 0.086)
    .cyl('#ffc958', [0, 0.725, 0], 0.236, 0.238, 0.062)
    .cyl(dark, [0, 0.52, 0.217], 0.153, 0.163, 0.17, [pi / 2, 0, 0])
    .cyl('#f84d25', [0, 0.52, 0.324], 0.142, 0.14, 0.065, [pi / 2, 0, 0])
    .cyl('#9d2827', [0, 0.52, 0.368], 0.064, 0.065, 0.045, [pi / 2, 0, 0], 6)
  for (const s of [-1, 1]) {
    g.cyl(red, [s * 0.238, 0.573, 0], 0.14, 0.161, 0.23, [0, 0, (s * pi) / 2])
    g.cyl(metal, [s * 0.377, 0.573, 0], 0.147, 0.147, 0.072, [0, 0, pi / 2])
    g.cyl('#91a4a8', [s * 0.424, 0.573, 0], 0.061, 0.061, 0.04, [0, 0, pi / 2], 6)
  }
  return g
}
export function bench(g: Sculpt) {
  for (const s of [-1, 1]) {
    g.box(metal, [s * 0.702, 0.224, 0], [0.09, 0.45, 0.457])
    g.bar(metal, [s * 0.741, 0.25, -0.186], [s * 0.741, 0.983, -0.292], 0.047)
  }
  for (let i = 0; i < 3; i++)
    g.box(woodLight, [0, 0.481, -0.18 + i * 0.185], [1.92, 0.088, 0.163], [0, 0, 0], 0.017)
  for (let i = 0; i < 2; i++)
    g.box(wood, [0, 0.717 + i * 0.204, -0.248 - i * 0.032], [1.92, 0.171, 0.087], [-0.145, 0, 0], 0.017)
  return g
}
export function block(g: Sculpt, style: number, levels = 5) {
  const r = seeded(22 + style)
  const main = ['#ffbd77', '#87c6c6', '#f69f86', '#e5bb8b', '#92b8d5'][style % 5]
  const frame = '#fff1d2',
    roof = '#686e85',
    glass = ['#5989a3', '#486684', '#6f9ebe', '#90b7c8']
  const h = levels * 1.263 + 0.366
  g.box(main, [0, h / 2, 0], [6.79, h, 3.54])
    .box(frame, [0, h - 0.134, 0], [6.95, 0.265, 3.67])
    .box(roof, [0, h + 0.012, 0], [7.014, 0.096, 3.71])
    .box('#c38068', [-1.71, h + 0.294, 0.11], [0.65, 0.58, 0.61])
    .box(frame, [-1.71, h + 0.61, 0.11], [0.769, 0.1, 0.699])
    .box(frame, [0.12, h / 2, 1.783], [1.114, h, 0.12])
    .box(roof, [0, 0.747, 1.904], [0.89, 1.494, 0.09])
    .box(main, [0, 1.538, 2.012], [1.295, 0.113, 0.511])
  for (let i = 0; i < levels; i++)
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 1.311,
        y = 0.742 + 1.263 * i
      if (j === 2 && !i) continue
      const window = glass[Math.floor(r() * glass.length)]
      g.box(frame, [x, y, 1.819], [0.968, 0.868, 0.099])
        .box(window, [x, y, 1.884], [0.822, 0.735, 0.057])
        .box(frame, [x + 0.06, y, 1.928], [0.043, 0.753, 0.018])
        .box('#f9efcc', [x, y - 0.434, 1.937], [1.026, 0.061, 0.223])
      if (!j || j === 3) {
        g.box(roof, [x, y - 0.493, 2.06], [1.351, 0.103, 0.58])
          .box(frame, [x, y - 0.262, 2.34], [1.293, 0.37, 0.09])
          .box(main, [x, y - 0.234, 2.399], [1.189, 0.216, 0.047])
        if ((i + j + style) % 3 === 1) {
          const hues = ['#ff6750', '#2d9eca', '#ffc318', '#faf7e2', '#f3768a']
          g.bar(metal, [x - 0.6, y + 0.277, 2.445], [x + 0.6, y + 0.277, 2.445], 0.012)
          for (let k = 0; k < 3; k++) {
            g.box(
              hues[(style + k + i) % 5],
              [x - 0.411 + k * 0.392, y - 0.01, 2.471],
              [0.331, 0.573 - k * 0.055, 0.045],
              [0.051, -0.1, (k - 1) * 0.063],
            )
            g.box(cream, [x - 0.411 + k * 0.392, y - 0.211 + k * 0.035, 2.502], [0.33, 0.047, 0.016])
          }
        } else if (r() > 0.46) {
          g.box('#db5833', [x, y - 0.036, 2.385], [0.879, 0.14, 0.231])
          for (const k of [-1, 0, 1]) g.ball('#519940', [x + k * 0.235, y + 0.087, 2.394], 0.126)
        }
      }
    }
  for (const s of [-1, 1]) {
    g.box(cream, [s * 3.4, h * 0.5, 0.014], [0.047, h, 0.777])
    for (let i = 0; i < levels; i++)
      for (const z of [-1, 1]) {
        const y = 0.816 + i * 1.263
        g.box(frame, [s * 3.423, y, z], [0.06, 0.84, 0.859])
        g.box(glass[i % 4], [s * 3.474, y, z], [0.049, 0.704, 0.686])
      }
  }
  return g
}
export function lighting(scene: T.Scene, sunny = false) {
  const hemi = new T.HemisphereLight('#fff8ef', '#f3d9d4', sunny ? 1.83 : 2.1)
  const sun = new T.DirectionalLight('#fff1d5', sunny ? 2.08 : 1.76)
  sun.position.set(-5.5, 9.5, 5)
  sun.castShadow = sunny
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 4.7, bottom: -4.7, near: 1, far: 29 })
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.018
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight('#ffe3a9', sunny ? 1.65 : 0.69)
  rim.position.set(1, 3, -5)
  scene.add(hemi, sun, rim)
  return sun
}
export function shadowMaterial(kit: Kit) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 47)
  grad.addColorStop(0, 'rgba(39,31,34,.48)')
  grad.addColorStop(0.58, 'rgba(47,30,39,.32)')
  grad.addColorStop(1, 'rgba(65,35,31,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  return kit.keep(
    new T.MeshBasicMaterial({
      map: kit.keep(new T.CanvasTexture(canvas)),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
}
