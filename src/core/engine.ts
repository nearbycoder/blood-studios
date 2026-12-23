import {
  type Actor,
  type Pose,
  type Project,
  type Camera,
  motions,
  easings,
  locate,
  lerp,
  clamp,
} from './types'

export interface Joint {
  id: string
  name: string
  owner: string
  parent: number
  rest: Pose
  role: number
  side: number
  phase: number
}

interface Kernel {
  memory: WebAssembly.Memory
  __wasm_call_ctors(): void
  blood_alloc(size: number, align: number): number
  stage_sample(...args: number[]): number
  stage_ease(mode: number, u: number): number
}

let module: WebAssembly.Module
export async function loadBlood(bytes?: ArrayBuffer | Uint8Array) {
  if (!module) {
    const data = bytes ?? (await fetch('/engine.wasm').then((r) => r.arrayBuffer()))
    module = await WebAssembly.compile(data as BufferSource)
  }
}
export class Rig {
  private core: Kernel
  private capacity = 0
  private ptr = 0
  private table!: Float32Array
  private keys!: Float32Array
  private controls!: Float32Array
  local!: Float32Array
  world!: Float32Array
  private actors: Actor[] = []
  private props = new Map<string, Actor[]>()
  private project!: Project
  private offsets: number[] = []
  constructor(
    public joints: Joint[],
    p: Project,
  ) {
    this.core = new WebAssembly.Instance(module).exports as unknown as Kernel
    this.core.__wasm_call_ctors()
    this.update(p)
  }
  update(p: Project) {
    this.project = p
    const core = this.core,
      count = this.joints.length
    const actors = new Map(p.actors.map((a) => [a.id, a]))
    this.props.clear()
    for (const a of p.actors) {
      if (a.parent && !a.hidden && /\/Hand\.[RL]$/.test(a.parent)) {
        const held = this.props.get(a.parent) ?? []
        held.push(a)
        this.props.set(a.parent, held)
      }
    }
    const keySize = this.joints.reduce((n, j) => n + 11 * (p.tracks[j.id]?.length || 0), 0)
    const sizes = [16 * count, keySize, 8 * count, 9 * count, 16 * (count + 1)]
    const needed = sizes.reduce((a, b) => a + b) * 4
    if (needed > this.capacity) {
      this.capacity = Math.max(needed * 2, 4096)
      this.ptr = core.blood_alloc(this.capacity, 16)
      if (!this.ptr) throw Error('Blood could not allocate the rig.')
    }
    let offset = this.ptr
    const views = sizes.map((size) => {
      const block = new Float32Array(core.memory.buffer, offset, size)
      offset += size * 4
      return block
    })
    this.offsets = views.flatMap((v) => [v.byteOffset, v.length])
    ;[this.table, this.keys, this.controls, this.local, this.world] = views
    let k = 0
    this.actors = this.joints.map((j, n) => {
      const a = actors.get(j.owner)!
      const pose = j.id === j.owner ? a.pose : (a.joints[j.name] ?? j.rest)
      const keys = p.tracks[j.id] ?? []
      this.table.set([j.parent + 1, j.role, k, keys.length, ...pose, j.side, j.phase, 0], 16 * n)
      for (const key of keys) {
        this.keys.set([key.time, easings.indexOf(key.ease), ...key.pose], k)
        k += 11
      }
      return a
    })
  }
  sample(time: number, amplitude = 0, rest = false): Camera {
    const { shot, u, elapsed } = locate(this.project, time)
    let last = ''
    for (let i = 0; i < this.joints.length; i++) {
      const a = this.actors[i],
        at = i * 8
      if (last === a.id) {
        this.controls.copyWithin(at, at - 8, at)
        continue
      }
      const action = shot.actions[a.id] ?? a.motion
      this.controls[at] = rest ? 0 : motions.indexOf(action)
      this.controls[at + 1] = elapsed * a.speed
      this.controls[at + 2] = u
      this.controls[at + 3] = a.intensity
      this.controls[at + 4] = time * a.speed
      this.controls[at + 5] = !rest && (a.hidden || shot.hidden.includes(a.id)) ? 1 : 0
      this.controls[at + 6] = shot.speaker === a.id ? clamp(amplitude) : 0
      let waveSide = 1
      if ((action === 'Wave' || action === 'Explain') && this.props.size) {
        const held = (side: string) =>
          this.props.get(a.id + '/Hand.' + side)?.some((prop) => !shot.hidden.includes(prop.id))
        if (held('R')) waveSide = held('L') ? 0 : -1
      }
      this.controls[at + 7] = waveSide
      last = a.id
    }
    const o = this.offsets
    const code = this.core.stage_sample(o[0], o[1], o[2], o[3], o[4], o[5], time, o[6], o[7], o[8], o[9])
    if (code !== 0) throw Error('Invalid joint or curve offsets (' + code + ').')
    const q = this.core.stage_ease(easings.indexOf(shot.ease), u)
    return shot.from.map((v, i) => lerp(v, shot.to[i], q)) as Camera
  }
  position(index: number) {
    const offset = (index + 1) * 16 + 12
    return [this.world[offset], this.world[offset + 1], this.world[offset + 2]] as [number, number, number]
  }
  keyPose(index: number, time: number): Pose {
    const joint = this.joints[index],
      keys = this.project.tracks[joint.id]
    if (!keys?.length) return Array.from(this.table.subarray(index * 16 + 4, index * 16 + 13)) as Pose
    const n = keys.findIndex((k) => k.time > time)
    if (n <= 0) return [...(n === 0 ? keys[0] : keys.at(-1)!).pose]
    const a = keys[n - 1],
      b = keys[n]
    const u = this.core.stage_ease(easings.indexOf(a.ease), (time - a.time) / (b.time - a.time))
    return a.pose.map((v, i) => lerp(v, b.pose[i], u)) as Pose
  }
}
