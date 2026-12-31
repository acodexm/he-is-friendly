import * as T from 'three'
import type { Breed, Recruit } from '@friendly/protocol'
import { Kit, Sculpt, attach, pi } from './sculpt'

export type Coat = Breed | Recruit
export const colours = [
  '#28c5f0',
  '#ff6b50',
  '#af82ff',
  '#ffbf27',
  '#43d394',
  '#f675b6',
  '#68a1ff',
  '#bbd64d',
  '#fa9153',
  '#df82fb',
]
const coats: Record<Coat, [string, string, string, string]> = {
  lab: ['#f6a538', '#c16a25', '#ffe3aa', '#6a321e'],
  chi: ['#d8813d', '#ab5029', '#fff1d2', '#502b26'],
  husky: ['#627389', '#344154', '#fff9ec', '#242f46'],
  puppy: ['#fbcb76', '#b16b43', '#fff2ce', '#734436'],
  york: ['#826e68', '#504343', '#edab5e', '#36292a'],
  bulldog: ['#ede1c5', '#9a5837', '#fff6e3', '#552f24'],
}
const ink = '#27182a'
const white = '#fffdf1'
export type Pose = 'idle' | 'run' | 'rest' | 'drink' | 'mark' | 'jump' | 'pose'
export type DogRig = ReturnType<typeof dogRig>

// +Z is the nose. Each pivot stays at a joint, even in the instanced crowd.
export function dogRig(kit: Kit, breed: Coat, detail = 1, scarf = colours[0]) {
  const root = new T.Group()
  const body = attach(root, new T.Group())
  const face = attach(body, new T.Group(), 0, 1.52, 0.51)
  const [fur, ear, cream, brow] = coats[breed]
  const big = detail >= 2,
    small = detail === 0,
    husky = breed === 'husky',
    chi = breed === 'chi',
    bully = breed === 'bulldog',
    york = breed === 'york'
  const width = bully ? 1.12 : chi ? 0.77 : york ? 0.84 : 1
  const base = breed + ':' + detail
  const material = big ? kit.gloss : kit.matte
  const mesh = (name: string, make: (g: Sculpt) => void, mat: T.Material = material) =>
    kit.mesh(
      base + ':' + name,
      () => {
        const g = new Sculpt(detail)
        make(g)
        return g
      },
      mat,
    )
  const torso = attach(
    body,
    mesh('body', (g) => {
      g.orb(fur, [0, 0.82, -0.12], [0.54 * width, 0.54, chi ? 0.65 : 0.86], [-0.05, 0, 0], 0.25)
        .orb(fur, [0, 1.03, 0.28], [0.52 * width, 0.56, 0.52])
        .orb(cream, [0, 0.83, 0.495], [0.39 * width, 0.48, 0.32])
      if (husky || york) g.orb(ear, [0, 1, -0.28], [0.51, 0.4, 0.7])
      if (bully) g.orb(ear, [0.29, 0.91, -0.44], [0.35, 0.4, 0.4])
    }),
  )
  const collar = attach(
    body,
    mesh('scarf' + scarf, (g) => {
      g.cyl(scarf, [0, 1.105, 0.34], 0.544, 0.575, 0.24, [-0.17, 0, 0], big ? 36 : 12)
      if (big) {
        g.ring(scarf, [0, 1.005, 0.36], 0.512, 0.086, [pi / 2 - 0.16, 0, 0])
        g.orb(scarf, [-0.57, 1.06, 0.23], [0.148, 0.15, 0.13])
        g.orb(scarf, [-0.711, 1, 0.11], [0.29, 0.097, 0.14], [0.2, -0.4, 0.15])
        g.orb(scarf, [-0.68, 0.928, 0.23], [0.224, 0.09, 0.08], [0.1, 0, 0.7])
        g.ring('#eb8a14', [0, 0.92, 0.903], 0.058, 0.019, [0, 0, 0])
        g.cyl('#d37b10', [0, 0.784, 0.91], 0.156, 0.156, 0.06, [pi / 2 - 0.1, 0, 0])
        g.cyl('#ffcf35', [0, 0.784, 0.945], 0.139, 0.139, 0.035, [pi / 2 - 0.1, 0, 0])
        g.orb('#fff3bc', [0, 0.752, 0.971], [0.058, 0.047, 0.016])
        for (const i of [-1, 0, 1])
          g.orb(
            '#fff3bc',
            [0.06 * i, 0.829 - 0.027 * Math.abs(i), 0.971],
            [0.024, 0.029, 0.015],
            [0, 0, -0.4 * i],
          )
      } else g.ball('#ffcf27', [0, 0.932, 0.89], 0.114)
    }),
  )
  const head = attach(
    face,
    mesh('head', (g) => {
      const head = new T.SphereGeometry(1, big ? 56 : small ? 10 : 20, big ? 42 : small ? 8 : 16)
      const attr = head.getAttribute('position')
      for (let i = 0; i < attr.count; i++) {
        const y = attr.getY(i),
          cross = Math.exp(-((y + 0.34) ** 2) / 0.075)
        attr.setXYZ(
          i,
          attr.getX(i) * (0.853 + 0.068 * cross),
          y * 0.818 + 0.059,
          attr.getZ(i) * (0.777 + 0.061 * cross) - 0.035 * y,
        )
      }
      head.computeVertexNormals()
      g.part(head, fur, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.32)
      for (const s of [-1, 1]) {
        if (husky) {
          g.orb(cream, [s * 0.411, -0.02, 0.475], [0.356, 0.391, 0.258], [0.1, s * 0.45, -s * 0.35])
          g.orb(cream, [s * 0.43, -0.305, 0.23], [0.46, 0.295, 0.46])
          g.orb(ear, [s * 0.348, 0.32, 0.54], [0.135, 0.3, 0.135], [0.17, s * 0.15, -s * 0.77])
          g.orb(white, [0, 0.035, 0.68], [0.135, 0.455, 0.14])
        }
        if (york || chi) g.orb(cream, [s * 0.46, -0.31, 0.27], [0.33, 0.255, 0.46])
        if (bully && s < 0) g.orb(ear, [-0.42, 0.12, 0.43], [0.37, 0.412, 0.311], [0, -0.46, 0])
        if (!small && (husky || york || chi)) {
          g.sweep(husky ? cream : fur, [
            [s * 0.83, -0.44, 0.22, 0, 0],
            [s * 0.78, -0.31, 0.24, 0.14, 0.12],
            [s * 0.76, -0.22, 0.21, 0.16, 0.15],
            [s * 0.945, -0.125, 0.16, 0, 0],
          ])
        }
      }
      if (big || !small) {
        g.orb(fur, [0, 0.798, 0.015], [0.12, 0.224, 0.165], [0.38, 0, -0.55])
        g.orb(fur, [-0.16, 0.78, 0.08], [0.096, 0.18, 0.13], [0.59, 0, -0.08])
        if (big) g.orb('#ffbd51', [0.087, 0.82, 0.126], [0.066, 0.15, 0.087], [0.58, 0, -0.92])
      }
    }),
  )
  const eyes = attach(
    face,
    mesh('eyes', (g) => {
      for (const s of [-1, 1]) {
        const x = s * (chi ? 0.398 : 0.374)
        const z = husky ? 0.715 : 0.67
        const size = chi ? 1.19 : 1
        const iris = husky ? '#49c7fa' : '#94471d'
        if (!small) {
          g.orb(
            brow,
            [x, 0.098, z - 0.007],
            [0.173 * size, 0.208 * size, 0.097],
            [0, s * 0.31, -0.035 * s],
          )
          g.orb(
            '#fffbdf',
            [x, 0.073, z + 0.006],
            [0.163 * size, 0.201 * size, 0.097],
            [0, s * 0.31, -0.035 * s],
          )
        }
        g.orb(
          ink,
          [x - 0.02 * s, 0.091, z + 0.048],
          [0.144 * size, 0.178 * size, 0.104],
          [0, s * 0.26, 0],
        )
        if (big || husky)
          g.orb(
            iris,
            [x - 0.019 * s, 0.07, z + 0.061],
            [0.127 * size, 0.147 * size, 0.104],
            [0, s * 0.3, 0],
          )
        if (!small)
          g.orb(
            '#211524',
            [x - 0.021 * s, 0.096, z + 0.088],
            [0.107 * size, 0.125 * size, 0.093],
            [0, s * 0.26, 0],
          )
        g.orb(white, [x - 0.051 - 0.014 * s, 0.153, z + (small ? 0.122 : 0.165)], [0.043, 0.044, 0.018])
        if (big) g.orb('#fffdfc', [x + 0.021 - 0.025 * s, 0.057, z + 0.174], [0.018, 0.019, 0.012])
      }
    }),
  )
  const eyebrows = attach(
    face,
    mesh('brows', (g) => {
      if (!small)
        for (const s of [-1, 1]) {
          const c = husky || york ? white : ear
          g.orb(c, [s * 0.398, 0.395, 0.57], [0.134, 0.05, 0.058], [0.25, 0.25 * s, -0.22 * s])
        }
    }),
  )
  const lower = attach(
    face,
    mesh('mouth', (g) => {
      g.orb(cream, [0, -0.534, 0.6], [0.348, 0.243, 0.249])
      g.orb('#4e202a', [0, -0.455, 0.768], [0.386, 0.295, 0.142])
      if (!small) {
        g.orb('#902739', [0, -0.539, 0.842], [0.279, 0.152, 0.106])
        for (const s of [-1, 1])
          g.orb(white, [s * 0.279, -0.432, 0.871], [0.044, 0.054, 0.032], [0, 0, -0.32 * s])
      }
    }),
  )
  const tongue = attach(
    face,
    mesh('tongue', (g) => {
      g.orb('#f55068', [0, 0, 0], [0.178, 0.205, 0.09], [-0.36, 0, 0])
      if (!small) {
        g.orb('#ff7381', [0, -0.082, 0.04], [0.177, 0.137, 0.089], [-0.36, 0, 0])
        g.tube(
          '#cf3750',
          [
            [0, 0.087, 0.057],
            [0, 0.015, 0.103],
            [0, -0.084, 0.13],
          ],
          0.009,
          5,
        )
      }
    }),
    0.015,
    -0.635,
    0.912,
  )
  const muzzle = attach(
    face,
    mesh('muzzle', (g) => {
      const z = bully ? 0.703 : 0.761
      for (const s of [-1, 1]) {
        g.orb(cream, [s * 0.184, -0.24, z], [0.299, 0.221, 0.245], [0.07, s * 0.16, s * 0.03])
        if (big) {
          for (const [x, y, size] of [
            [0.263, -0.237, 0.019],
            [0.339, -0.179, 0.017],
            [0.361, -0.274, 0.013],
          ]) {
            g.orb('#ac6534', [s * x, y, 0.997 - (x - 0.25) * 0.36], [size, size, 0.01], [0, 0.35 * s, 0])
          }
          g.orb('#f58e3a', [s * 0.603, -0.173, 0.605], [0.112, 0.045, 0.023], [0, 0.7 * s, -0.1 * s])
        }
      }
      g.orb(ink, [0, -0.088, z + 0.235], [0.242, 0.165, 0.149], [0.04, 0, 0])
      if (!small) {
        g.orb('#38232a', [0, -0.054, z + 0.226], [0.246, 0.112, 0.155])
        for (const s of [-1, 1])
          g.orb(
            '#170f1d',
            [s * 0.112, -0.104, z + 0.362],
            [0.05, 0.036, 0.014],
            [0.18, s * 0.45, s * 0.18],
          )
        g.orb('#89635c', [-0.044, 0.009, z + 0.354], [0.067, 0.019, 0.016], [0.3, -0.25, 0.1])
        g.tube(
          '#622a25',
          [
            [0, -0.219, z + 0.148],
            [0, -0.269, z + 0.188],
            [0, -0.348, z + 0.151],
          ],
          0.011,
          6,
        )
      }
    }),
  )
  const ears = [-1, 1].map((s) => {
    const upright = husky || chi || york
    const shape = attach(
      face,
      mesh('ear' + s, (g) => {
        if (upright) {
          const tall = chi ? 0.929 : 0.65
          g.sweep(ear, [
            [0.04 * s, -0.26, 0, 0.04, 0.05],
            [0, -0.099, 0, 0.355, 0.221],
            [0.05 * s, 0.13, 0, 0.325, 0.189],
            [0.165 * s, 0.4 * tall, 0, 0.25, 0.155],
            [0.27 * s, 0.82 * tall, -0.005, 0.137, 0.098],
            [0.295 * s, 0.966 * tall, 0, 0.081, 0.069],
            [0.294 * s, tall, 0, 0.003, 0.001],
          ])
          g.sweep(chi ? '#f19983' : cream, [
            [s * 0.015, -0.121, 0.175, 0.006, 0.003],
            [s * 0.053, 0.052, 0.17, 0.23, 0.061],
            [s * 0.147, 0.42 * tall, 0.145, 0.16, 0.051],
            [s * 0.257, 0.78 * tall, 0.086, 0.061, 0.034],
            [s * 0.276, tall * 0.87, 0.071, 0.003, 0.002],
          ])
        } else {
          g.sweep(ear, [
            [s * 0.205, -0.881, 0.104, 0.003, 0.01],
            [s * 0.222, -0.85, 0.106, 0.114, 0.101],
            [s * 0.246, -0.77, 0.122, 0.2, 0.17],
            [s * 0.246, -0.614, 0.082, 0.258, 0.213],
            [s * 0.206, -0.394, 0.06, 0.298, 0.205],
            [s * 0.152, -0.116, 0.026, 0.284, 0.212],
            [s * 0.077, 0.099, 0.013, 0.251, 0.196],
            [s * 0.026, 0.19, 0, 0.173, 0.153],
            [s * 0.023, 0.223, 0, 0.005, 0.005],
          ])
          if (big)
            g.orb('#dc802c', [s * 0.145, -0.057, 0.207], [0.156, 0.069, 0.023], [0, 0.22 * s, s * 0.35])
        }
      }),
      s * (upright ? 0.54 : 0.709),
      upright ? 0.526 : 0.46,
      upright ? -0.14 : -0.007,
    )
    return shape
  })
  const tail = attach(
    body,
    mesh('tail', (g) => {
      g.tube(
        fur,
        [
          [0, 0, 0],
          [0.03, 0.076, -0.21],
          [0.04, 0.259, -0.448],
          [0.04, 0.55, -0.56],
          [0.03, 0.721, -0.509],
        ],
        0.118,
        10,
      )
      g.orb(cream, [0.03, 0.717, -0.511], [0.121, 0.204, 0.126], [0.35, 0, 0])
      if (husky) g.orb(cream, [0, 0.501, -0.391], [0.2, 0.322, 0.216], [0.58, 0, 0])
    }),
    0,
    0.85,
    -0.744,
  )
  const legs = [] as T.Group[]
  for (const z of [-1, 1])
    for (const x of [-1, 1]) {
      const pivot = attach(body, new T.Group(), x * 0.32 * width, 0.736, z * 0.435 - 0.09)
      attach(
        pivot,
        mesh('leg' + z, (g) => {
          g.orb(fur, [0, -0.216, 0], [0.178, 0.36, 0.176])
          g.orb(cream, [0, -0.551, 0.048], [0.19, 0.177, 0.234])
          if (!small)
            for (const offset of [-1, 0, 1])
              g.orb(cream, [offset * 0.097, -0.583, 0.188], [0.08, 0.111, 0.117])
        }),
      )
      legs.push(pivot)
    }
  return {
    root,
    body,
    face,
    head,
    eyes,
    ears,
    eyebrows,
    lower,
    tongue,
    muzzle,
    legs,
    tail,
    torso,
    collar,
    breed,
  }
}
export function animateDog(d: DogRig, t: number, pose: Pose, attack = 0, still = false) {
  t = still ? 0.31 : t
  const wave = Math.sin(t * 2.9),
    run = pose === 'run' || pose === 'jump',
    stride = run ? Math.sin(t * 13) : 0
  const rest = pose === 'rest',
    drink = pose === 'drink',
    mark = pose === 'mark',
    show = pose === 'pose'
  d.body.position.y = rest ? -0.28 : run ? 0.055 + Math.abs(stride) * 0.115 : wave * 0.016
  d.body.rotation.x = rest ? -0.06 : run ? -0.07 * Math.cos(13 * t) : 0
  d.face.position.y = rest ? 1.28 : drink ? 1.06 : (show ? 1.685 : 1.55) + wave * 0.015 + attack * 0.08
  d.face.position.z = (show ? 0.461 : 0.51) + attack * 0.21 + (drink ? 0.17 : 0)
  d.face.rotation.set(
    rest ? 0.5 : drink ? 0.92 + wave * 0.12 : show ? -0.055 + wave * 0.035 : -0.17 + attack * 0.29,
    mark ? 0.68 : Math.sin(1.7 * t) * (show ? 0.135 : 0.04),
    rest ? 0.25 : show ? 0.049 + 0.05 * Math.sin(t * 1.98) : 0.04 * wave,
  )
  d.tongue.position.y = -0.626 - 0.021 * Math.sin(t * 8)
  d.tongue.scale.y = rest ? 0.3 : 1 + Math.sin(t * 8) * 0.075
  d.lower.position.y = -attack * 0.075
  d.eyes.scale.y = rest ? 0.03 : Math.max(0.055, Math.min(1, Math.abs(((t + 1.23) % 4.7) - 2.28) * 11))
  d.tail.rotation.set(
    0.15 + wave * 0.082,
    Math.sin(t * 9) * 0.39,
    Math.sin(t * 8.6) * (rest ? 0.08 : 0.72),
  )
  for (let i = 0; i < 4; i++) {
    const leg = d.legs[i],
      pair = i === 0 || i === 3 ? 1 : -1
    leg.rotation.x = rest ? (i < 2 ? 0.92 : -0.95) : stride * pair * 0.71 + (show && i === 2 ? -0.45 : 0)
    leg.rotation.z = mark && i === 0 ? -1.35 : 0
  }
  const floppy = d.breed === 'lab' || d.breed === 'puppy' || d.breed === 'bulldog'
  for (let i = 0; i < 2; i++) {
    d.ears[i].rotation.z =
      (i * 2 - 1) *
      (floppy ? 0.07 + 0.066 * wave + (run ? 0.28 * Math.abs(stride) : 0) : -0.06 + 0.046 * wave)
    d.ears[i].rotation.x = floppy ? 0.118 * wave + stride * 0.184 : 0.02 * wave
  }
}
