import * as T from 'three'
import { MAX_PLAYERS, type Dog, type Recruit } from '@friendly/protocol'
import { B } from '@friendly/sim'
import { animateDog, dogRig, type DogRig } from './dog'
import { Kit } from './sculpt'

const limit = MAX_PLAYERS * (B.combat.limit + B.wave.puppies + B.wave.maxYork + 2)
type Batch = { model: DogRig; parts: { source: T.Mesh; inst: T.InstancedMesh }[]; count: number }

export class Crowd {
  private batches = new Map<Recruit, Batch>()
  constructor(
    private kit: Kit,
    private scene: T.Scene,
  ) {}
  private batch(kind: Recruit) {
    const model = dogRig(this.kit, kind, 0, '#bf4130')
    const parts: Batch['parts'] = []
    model.root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      const inst = new T.InstancedMesh(node.geometry, node.material, limit)
      inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
      inst.frustumCulled = false
      parts.push({ source: node, inst })
      this.scene.add(inst)
    })
    const batch = { parts, model, count: 0 }
    this.batches.set(kind, batch)
    return batch
  }
  start() {
    for (const batch of this.batches.values()) batch.count = 0
  }
  put(d: Dog, x: number, z: number, yaw: number, t: number, stopped: boolean, still: boolean) {
    const b = this.batches.get(d.kind) ?? this.batch(d.kind)
    if (b.count >= limit) return
    const scale = { puppy: 0.255, york: 0.271, lab: 0.329, husky: 0.336, bulldog: 0.39 }[d.kind]
    b.model.root.position.set(x, 0.104, z)
    b.model.root.scale.setScalar(scale)
    b.model.root.rotation.y = yaw
    animateDog(b.model, t + d.id * 0.428, stopped ? 'idle' : 'run', 0, still)
    b.model.root.updateMatrixWorld()
    for (const part of b.parts) part.inst.setMatrixAt(b.count, part.source.matrixWorld)
    b.count++
  }
  finish() {
    for (const b of this.batches.values())
      for (const item of b.parts) {
        item.inst.count = b.count
        if (b.count > 0) {
          item.inst.instanceMatrix.clearUpdateRanges()
          item.inst.instanceMatrix.addUpdateRange(0, b.count * 16)
          item.inst.instanceMatrix.needsUpdate = true
        }
      }
  }
  dispose() {
    for (const b of this.batches.values()) for (const item of b.parts) item.inst.dispose()
  }
}
