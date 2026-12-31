import * as T from 'three'
import { Kit, Sculpt, seeded, attach, pi } from './sculpt'
import { animateDog, dogRig } from './dog'
import {
  bench,
  block,
  bush,
  fence,
  flowers,
  grass,
  hydrant,
  lamp,
  lighting,
  shadowMaterial,
  tree,
} from './scenery'

export function makeMenu(kit: Kit) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 95)
  scene.background = new T.Color('#83dcff')
  scene.fog = new T.Fog('#c8edff', 9, 42)
  const sun = lighting(scene, true)
  const sky = kit.keep(
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir;
  void main(){
   float k=smoothstep(-.095,.4,normalize(dir).y);
   gl_FragColor=vec4(mix(vec3(.69,.933,1.),vec3(.035,.517,.978),k),1.);
   #include <colorspace_fragment>
  }`,
    }),
  )
  const dome = attach(scene, new T.Mesh(kit.keep(new T.SphereGeometry(66, 24, 16)), sky))
  dome.renderOrder = -5
  const r = seeded(71)
  const ground = kit.mesh('parkFloor', () => {
    const g = new Sculpt()
    g.box('#8ad64c', [0, -0.222, 7.35], [75, 0.368, 25])
    for (let row = -6; row <= 7; row++) {
      const offset = 0.4 * Math.sin(row * 0.7) - 0.386 * row
      for (let col = -2; col <= 2; col++) {
        const x = col * 0.867 + offset + (row % 2) * 0.105,
          z = row * 0.858
        g.box(
          ['#ffdb99', '#ffe5ab', '#ffdea0', '#fbd695', '#ffda91'][Math.floor(r() * 5)],
          [x, -0.06, z],
          [0.872, 0.108, 0.858],
          [0, 0, 0],
          0.024,
        )
      }
    }
    for (let i = 0; i < 320; i++) {
      const x = r() * 15 - 9,
        z = r() * 13 - 7
      if (Math.abs(x + z * 0.45) < 2.06 || z < -4.7) continue
      if (i % 6 === 0)
        flowers(g, x, z, 0.49 + r() * 0.68, ['#fffef1', '#ffdc2f', '#fff9ec', '#fa9c60'][i % 4])
      else grass(g, x, z, 0.28 + r() * 0.91)
    }
    for (let i = 0; i < 83; i++) {
      const x = r() * 6 - 3,
        z = r() * 5 - 1.6
      if (Math.abs(x + z * 0.45) > 2.1) continue
      const sz = 0.014 + r() * 0.039
      g.orb('#e1b273', [x, 0.003, z], [sz, 0.008, sz * 0.55], [0, r() * pi, 0])
    }
    return g
  })
  ground.castShadow = false
  scene.add(ground)
  const clouds = attach(
    scene,
    kit.mesh(
      'clouds',
      () => {
        const g = new Sculpt(1)
        for (const [x, y, z, s] of [
          [-5, 6.12, -21, 1],
          [-13, 6.1, -18, 1.2],
          [1, 5.63, -17, 0.67],
          [8, 6, -23, 1.3],
          [-0.26, 7.53, -27, 1.12],
          [-19, 7, -24, 1.4],
        ]) {
          for (const [dx, dy, k] of [
            [-1.1, 0.1, 0.76],
            [0, 0.39, 1],
            [0.98, 0.12, 0.68],
            [0.35, -0.181, 0.64],
            [1.56, 0, 0.4],
          ]) {
            g.orb('#fffdf3', [x + s * dx, y + s * dy, z], [s * k * 1.12, s * k * 0.77, s * k])
          }
        }
        return g
      },
      kit.lit,
    ),
  )
  clouds.castShadow = false
  const far = attach(scene, new T.Group())
  for (const [x, z, a, n, i, scale] of [
    [-11, -9, 0.61, 6, 1, 1.19],
    [-6.3, -13, 0.17, 4, 0, 1.15],
    [-1.85, -19, -0.17, 5, 4, 1.05],
    [3.6, -12, -0.39, 5, 2, 1.2],
    [10, -7, -0.95, 6, 3, 1.13],
  ]) {
    const item = attach(
      far,
      kit.mesh('block' + i + ':' + n, () => block(new Sculpt(), i, n)),
      x,
      0.001,
      z,
    )
    item.rotation.y = a
    item.scale.set(scale, 0.705 * scale, scale)
    item.castShadow = false
  }
  const trees = attach(
    scene,
    kit.mesh('menuTrees', () => {
      const g = new Sculpt(1)
      for (const [x, z, s, i] of [
        [-8, -2, 2.4, 1],
        [-4.8, -5.7, 1.19, 1],
        [3.75, -3.9, 1.54, 0],
        [4.4, -1.7, 2.04, 1],
        [0.7, -8, 1.14, 1],
        [-2.2, -9.6, 1.41, 2],
        [-8, -10, 1.92, 1],
        [8, -9, 2.08, 0],
      ])
        tree(g, x, z, s, i, true)
      for (let i = 0; i < 38; i++) bush(g, r() * 21 - 12, -0.08, -7.2 + r() * 1.24, 0.75 + r() * 0.87, i)
      return g
    }),
  )
  trees.castShadow = false
  attach(
    scene,
    kit.mesh('menuFence', () => {
      const g = new Sculpt()
      fence(g, -12.1, 0.045, -3.81, 1.19)
      fence(g, 3.55, 9.78, -3.81, 1.19)
      for (let i = 0; i < 16; i++) {
        const x = -9 + i * 0.54
        bush(g, x, -0.06, -3.16 + r() * 0.12, r() * 0.58 + 0.44, i)
      }
      for (let i = 0; i < 11; i++)
        bush(g, r() * 2.9 + 3.26, -0.036, -3.42 + r() * 0.86, 0.64 + r() * 0.79, i)
      return g
    }),
  )
  const benchObj = attach(
    scene,
    kit.mesh('bench', () => bench(new Sculpt())),
    -2.01,
    0.01,
    -2.62,
  )
  benchObj.rotation.y = 0.18
  const hydrantObj = attach(
    scene,
    kit.mesh('hydrantHD', () => hydrant(new Sculpt(2))),
    1.97,
    0.003,
    -0.68,
  )
  hydrantObj.scale.setScalar(1.15)
  hydrantObj.rotation.y = -0.63
  const lampObj = attach(
    scene,
    kit.mesh('lamp', () => lamp(new Sculpt(1))),
    -2.67,
    0,
    -3.71,
  )
  lampObj.scale.setScalar(1.51)
  const lamp2 = attach(scene, lampObj.clone(), 2.73, 0, -5.83)
  lamp2.scale.setScalar(1.6)
  const foreground = attach(
    scene,
    kit.mesh('field', () => {
      const g = new Sculpt(1)
      for (let i = 0; i < 24; i++) {
        const x = i < 12 ? 1.39 + r() * 0.9 : -2.76 - r() * 0.91
        const z = 0.89 + r() * 1.2
        flowers(g, x, z, 0.55 + r() * 0.76, i % 4 === 0 ? '#ffc321' : '#fffcee')
        grass(g, x + 0.06, z + 0.07, 1.05 + r() * 0.99)
      }
      return g
    }),
  )
  const shadow = shadowMaterial(kit)
  const plane = kit.keep(new T.PlaneGeometry(1, 1))
  function contact(x: number, z: number, w: number, d: number) {
    const sh = attach(scene, new T.Mesh(plane, shadow), x, 0.012, z)
    sh.scale.set(w, d, 1)
    sh.rotation.x = -pi / 2
    return sh
  }
  contact(0.09, 0.04, 2.53, 1.59)
  contact(2.07, -0.63, 1.37, 0.94)
  const dog = dogRig(kit, 'lab', 3, '#ea3022')
  scene.add(dog.root)
  dog.root.rotation.y = -0.65
  const ball = attach(
    scene,
    kit.mesh('ballMenu', () => {
      const g = new Sculpt(2)
      g.ball('#b3dd21', [0, 0, 0], 0.225)
      const pts = Array.from({ length: 27 }, (_, i): [number, number, number] => {
        const a = (pi * 2 * i) / 26,
          el = Math.cos(a * 2) * 0.77
        return [
          0.224 * Math.cos(a) * Math.cos(el),
          0.224 * Math.sin(el),
          0.224 * Math.sin(a) * Math.cos(el),
        ]
      })
      g.tube('#fffef3', pts, 0.014, 44)
      return g
    }),
    -0.897,
    0.229,
    0.872,
  )
  ball.rotation.set(0.74, 0.37, 0.45)
  contact(-0.897, 0.872, 0.641, 0.56)
  const butterflies = Array.from({ length: 4 }, (_, i) => {
    const root = attach(scene, new T.Group())
    const wings = [-1, 1].map((s) =>
      attach(
        root,
        kit.mesh('wing' + s + (i % 2), () => {
          const g = new Sculpt(1)
          g.orb(i % 2 ? '#ff8b0d' : '#fff099', [s * 0.073, 0, 0], [0.084, 0.014, 0.067])
          return g
        }),
      ),
    )
    return { root, wings }
  })
  // The camera stays still in the menu. Cache the distant skyline and foliage at
  // a softer focus; the whole playable foreground is rendered live.
  const backdrop = new T.Scene()
  const haze = lighting(backdrop, true)
  haze.castShadow = false
  backdrop.fog = new T.Fog('#b9e8fc', 7, 36)
  backdrop.add(far, trees, clouds, dome)
  const texture = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    samples: 4,
  })
  texture.texture.colorSpace = T.SRGBColorSpace
  scene.background = texture.texture
  let needsBackground = true
  function renderBackdrop(renderer: T.WebGLRenderer) {
    if (!needsBackground) return
    renderer.setRenderTarget(texture)
    renderer.render(backdrop, camera)
    renderer.setRenderTarget(null)
    needsBackground = false
  }
  let mobile = false
  function resize(w: number, h: number) {
    const a = w / h
    mobile = a < 0.91
    const portraitZoom = Math.max(0.255, Math.min(h <= 700 ? 0.282 : 0.314, 0.753 * a))
    const height = mobile ? portraitZoom : Math.min(0.679, a * 0.441)
    const distance = 2.61 / (2 * height * Math.tan((18 * pi) / 180))
    const x = mobile ? 0.544 : a > 2 ? 0.703 : 0.741
    const y = mobile ? (h <= 700 ? 0.512 : 0.506) : 0.548
    camera.aspect = a
    camera.position.set(0, 1.564 + (distance - 5) * 0.084, distance)
    camera.lookAt(0, 1.205, 0)
    camera.setViewOffset(w, h, (0.5 - x) * w, (0.5 - y) * h, w, h)
    camera.updateProjectionMatrix()
    dome.position.copy(camera.position)
    foreground.visible = true
    hydrantObj.position.x = mobile ? 1.765 : 1.961
    far.position.y = mobile ? 0.45 : -0.385
    texture.setSize(Math.ceil(w * 0.456), Math.ceil(h * 0.456))
    needsBackground = true
  }
  function animate(t: number, still: boolean) {
    if (still) t = 0
    animateDog(dog, t, 'pose', 0, still)
    dog.face.rotation.y += 0.522
    clouds.position.x = 0
    for (const [i, b] of butterflies.entries()) {
      b.root.position.set(
        -2.81 + i * 1.59 + 0.371 * Math.sin(t * 0.77 + i),
        0.98 + 0.488 * (i % 3) + 0.29 * Math.sin(t * 1.33 + i * 0.63),
        -1.1 - i * 0.471,
      )
      b.root.rotation.set(0.7, i + t * 0.65, 0.1)
      b.wings.forEach((v, k) => (v.rotation.z = (k * 2 - 1) * (0.5 + Math.sin(t * 17) * 0.647)))
    }
  }
  return { scene, camera, resize, animate, sun, dog, renderBackdrop, dispose: () => texture.dispose() }
}
