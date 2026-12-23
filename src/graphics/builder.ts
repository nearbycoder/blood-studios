import {
  PlaneGeometry,
  BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  BoxGeometry,
  CapsuleGeometry,
  IcosahedronGeometry,
  DodecahedronGeometry,
  Matrix4,
  Matrix3,
  Euler,
  Vector3,
  Quaternion,
  Float32BufferAttribute,
  CatmullRomCurve3,
  TubeGeometry,
  Shape,
  ExtrudeGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  type Actor,
  type Shot,
  type Finish,
  type Project,
  type Pose,
  type Texture,
  type V3,
  poses,
  random,
  textures,
} from '../core/types'
import { type Joint } from '../core/engine'

export type Material = Finish & { name: string; owner: string }
export const DEG = Math.PI / 180
export const stride = 9
const cache = new Map<string, BufferGeometry>()
function shape(key: string, create: () => BufferGeometry) {
  if (!cache.has(key)) cache.set(key, create())
  return cache.get(key)!
}
export const identity: V3 = [0, 0, 0]
const unit: V3 = [1, 1, 1]
export const tint = (color: string) =>
  [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255) as V3

// Loft successive horizontal elliptical rings. Optional center offsets and a
// superellipse exponent give sculpted silhouettes without external mesh assets.
type Ring = [number, number, number?, number?, number?]
export function loftGeometry(rings: Ring[], segments: number, exponent = 1) {
  const pos: number[] = [],
    idx: number[] = []
  const signed = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), exponent)
  rings.forEach(([y, rx, rz = rx, x = 0, z = 0], j) => {
    for (let i = 0; i < segments; i++) {
      const t = (i * Math.PI * 2) / segments
      pos.push(
        x + Math.max(0.0001, rx) * signed(Math.sin(t)),
        y,
        z + Math.max(0.0001, rz) * signed(Math.cos(t)),
      )
      if (j) {
        const a = (j - 1) * segments + i,
          b = (j - 1) * segments + ((i + 1) % segments)
        idx.push(a, b, a + segments, b, b + segments, a + segments)
      }
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Surface to recolor for a whole-object direction such as “a teal whale”.
// Several meshes register shared paints before drawing the first face.
const defaultSurface: Partial<Record<Actor['kind'], string>> = {
  keeper: 'Waistcoat',
  explorer: 'Overalls',
  astronaut: 'Overalls',
  robot: 'Shell',
  bee: 'Body',
  bird: 'Body',
  fish: 'Body',
  whale: 'Body',
  dinosaur: 'Body',
  butterfly: 'Tips',
  flower: 'Petals 1',
  pine: 'Needles 1',
  appleTree: 'Foliage 1',
  rock: 'Granite',
  cactus: 'Leaf',
  cloud: 'Cloud',
  book: 'Binding',
  scroll: 'Ivory',
  basket: 'Wood',
  bench: 'Wood',
  chest: 'Wood',
  clock: 'Wood',
  lightbulb: 'Glow',
  lantern: 'Glow',
  gear: 'Steel',
  coin: 'Gold',
  planet: 'Crust',
  moon: 'Crust',
  earth: 'Crust',
  sun: 'Crust',
  star: 'Gold',
  satellite: 'Gold',
  comet: 'Crust',
  cube: 'Surface',
  sphere: 'Surface',
  cone: 'Surface',
  cylinder: 'Surface',
  torus: 'Surface',
  pyramid: 'Surface',
  crystal: 'Surface',
}
export class Builder {
  art: Actor[] = []
  addArt(a: Actor) {
    if (!a.art) throw Error('Missing artwork')
    const { width, height, pivot } = a.art
    const m = this.mat('Paper', '#ffffff', 'Smooth')
    this.art.push(a)
    this.bone(
      'Illustration',
      this.root,
      poses((0.5 - pivot[0]) * width, (pivot[1] - 0.5) * height, 0, 0, 0, 0, width, height, 1),
    )
    this.mesh(
      shape('plane', () => new PlaneGeometry(1, 1)),
      m,
      [0, 0, 0],
    )
  }
  joints: Joint[] = []
  materials: Material[] = []
  actors = new Map<string, { start: number; end: number }>()
  lookup = new Map<string, number>()
  private palettes = new Map<string, number>()
  private vertices = new Float32Array(65536 * stride)
  private indices = new Uint32Array(300000)
  private vert = 0
  private ind = 0
  private owner = ''
  root = 0
  joint = 0
  rand: () => number
  constructor(public p: Project) {
    this.rand = random(p.seed)
  }
  get vertexData() {
    return this.vertices.subarray(0, this.vert * stride)
  }
  get indexData() {
    return this.indices.subarray(0, this.ind)
  }
  private grow(v: number, i: number) {
    if (this.vert + v > 2200000 || this.ind + i > 11000000)
      throw Error('Scene too detailed. Split the project or simplify its models.')
    if ((this.vert + v) * stride > this.vertices.length) {
      const newData = new Float32Array(Math.max(this.vertices.length * 2, (this.vert + v) * stride))
      newData.set(this.vertices)
      this.vertices = newData
    }
    if (this.ind + i > this.indices.length) {
      const newData = new Uint32Array(Math.max(this.indices.length * 2, this.ind + i))
      newData.set(this.indices)
      this.indices = newData
    }
  }
  start(a: Actor) {
    this.owner = a.id
    const parent = a.parent ? (this.lookup.get(a.parent) ?? -1) : -1
    this.root = this.joint = this.joints.length
    this.joints.push({
      id: a.id,
      owner: a.id,
      name: a.name,
      parent,
      rest: poses(),
      role: 0,
      side: 0,
      phase: 0,
    })
    this.lookup.set(a.id, this.root)
    this.actors.set(a.id, { start: this.ind, end: 0 })
  }
  finish() {
    const range = this.actors.get(this.owner)!
    range.end = this.ind
  }
  bone(name: string, parent: number, rest: Pose, role = 27, side = 1, phase = 0) {
    const i = this.joints.length,
      id = this.owner + '/' + name
    if (this.lookup.has(id)) throw Error('Duplicate joint ' + id)
    this.joints.push({ id, owner: this.owner, name, parent, rest, role, side, phase })
    this.lookup.set(id, i)
    this.joint = i
    return i
  }
  at(joint: number) {
    this.joint = joint
    return this
  }
  mat(name: string, color: string, texture: Texture = 'Smooth', roughness = 0.68, detail = 1) {
    const key = this.owner + '/' + name
    const found = this.palettes.get(key)
    if (found !== undefined) return found
    const i = this.materials.length
    this.materials.push({ name, owner: this.owner, color, texture, roughness, detail })
    this.palettes.set(key, i)
    return i
  }
  primary(a: Actor) {
    const name = defaultSurface[a.kind]
    return (
      (name && this.materials.find((m) => m.owner === a.id && m.name === name)) ||
      this.materials.find((m) => m.owner === a.id)
    )
  }
  finishFor(m: Material, actor?: Actor, shot?: Shot): Material {
    const local = shot?.finishes?.[m.owner]?.[m.name]
    if (local) return { ...m, ...local }
    const global = actor?.finishes[m.name]
    if (global) return { ...m, ...global }
    const hint = actor?.finishHint
    if (!actor || !hint) return m
    if (this.primary(actor) !== m) return m
    return { ...m, color: hint.color ?? m.color, texture: hint.texture ?? m.texture }
  }
  materialPixels(p: Project, shot?: Shot) {
    const arr = new Float32Array(this.materials.length * 8)
    const actors = new Map(p.actors.map((a) => [a.id, a]))
    this.materials.forEach((m, i) => {
      const actor = actors.get(m.owner)
      const f = this.finishFor(m, actor, shot)
      const art = this.art.findIndex((a) => a.id === m.owner)
      arr.set(
        [
          ...tint(f.color),
          art >= 0 ? 16 : textures.indexOf(f.texture),
          f.roughness,
          f.detail,
          this.lookup.get(m.owner)! + 1,
          // A negative layer never samples the artwork sheets. Reserve a
          // separate tag for scenery so the flat camera can give it depth.
          actor?.kind === 'world' ? -2 : art,
        ],
        i * 8,
      )
    })
    return arr
  }
  mesh(
    g: BufferGeometry,
    mat: number,
    pos: V3 = identity,
    scale: V3 = unit,
    rot: V3 | Quaternion = identity,
    shade = 1,
  ) {
    const q =
      rot instanceof Quaternion
        ? rot
        : new Quaternion().setFromEuler(new Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'ZYX'))
    const m = new Matrix4().compose(new Vector3(...pos), q, new Vector3(...scale))
    const normal = new Matrix3().getNormalMatrix(m)
    const ps = g.getAttribute('position'),
      ns = g.getAttribute('normal'),
      idx = g.index
    const v = new Vector3(),
      n = new Vector3()
    const start = this.vert,
      count = idx ? idx.count : ps.count
    this.grow(ps.count, count)
    const a = this.vertices
    for (let i = 0; i < ps.count; i++) {
      v.fromBufferAttribute(ps, i).applyMatrix4(m)
      n.fromBufferAttribute(ns, i).applyMatrix3(normal).normalize()
      const s = this.vert++ * stride
      a[s] = v.x
      a[s + 1] = v.y
      a[s + 2] = v.z
      a[s + 3] = n.x
      a[s + 4] = n.y
      a[s + 5] = n.z
      a[s + 6] = this.joint + 1
      a[s + 7] = mat
      a[s + 8] = shade
    }
    if (idx) {
      for (let i = 0; i < count; i++) this.indices[this.ind++] = start + idx.array[i]
    } else {
      for (let i = 0; i < count; i++) this.indices[this.ind++] = start + i
    }
  }
  ball(m: number, p: V3, s: V3 | number, r: V3 = identity, d = 16, shade = 1) {
    this.mesh(
      shape('s' + d, () => new SphereGeometry(1, d, Math.max(5, Math.round(d * 0.68)))),
      m,
      p,
      typeof s === 'number' ? [s, s, s] : s,
      r,
      shade,
    )
  }
  box(m: number, p: V3, s: V3, r: V3 = identity, round = 0, shade = 1) {
    const key = round ? 'r' + round : 'box'
    this.mesh(
      shape(key, () => (round ? new RoundedBoxGeometry(1, 1, 1, 2, round) : new BoxGeometry())),
      m,
      p,
      s,
      r,
      shade,
    )
  }
  stone(m: number, p: V3, s: V3, r: V3 = identity, detail = 0, shade = 1) {
    this.mesh(
      shape('i' + detail, () => new DodecahedronGeometry(1, detail)),
      m,
      p,
      s,
      r,
      shade,
    )
  }
  gem(m: number, p: V3, s: V3, r: V3 = identity) {
    this.mesh(
      shape('gem', () => new IcosahedronGeometry(1)),
      m,
      p,
      s,
      r,
    )
  }
  tube(
    m: number,
    p: V3,
    top: number,
    btm: number,
    h: number,
    r: V3 | Quaternion = identity,
    n = 16,
    shade = 1,
  ) {
    const f = Math.round((top / btm) * 1000) / 1000
    const g = shape('c' + n + '-' + f, () => new CylinderGeometry(f, 1, 1, n))
    this.mesh(g, m, p, [btm, h, btm], r, shade)
  }
  branch(m: number, start: V3, end: V3, btm: number, top = btm, n = 10, shade = 1) {
    const v = new Vector3(...start),
      w = new Vector3(...end),
      dir = w.clone().sub(v)
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize())
    this.tube(m, v.lerp(w, 0.5).toArray(), top, btm, dir.length(), q, n, shade)
  }
  capsule(m: number, p: V3, s: V3, r: V3 = identity) {
    this.mesh(
      shape('capsule', () => new CapsuleGeometry(0.5, 1, 6, 16)),
      m,
      p,
      s,
      r,
    )
  }
  ring(m: number, p: V3, radius: number, width: number, r: V3 = [90, 0, 0], scale: V3 = unit, d = 32) {
    const f = Math.round((width / radius) * 500) / 500
    this.mesh(
      shape('t' + d + '-' + f, () => new TorusGeometry(1, f, 9, d)),
      m,
      p,
      [scale[0] * radius, scale[1] * radius, scale[2] * radius],
      r,
    )
  }
  line(m: number, points: V3[], width: number, n = 12, radial = 6) {
    this.mesh(
      new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), n, width, radial),
      m,
    )
  }
  loft(m: number, rings: Ring[], p: V3 = identity, r: V3 = identity, segments = 28, power = 1) {
    this.mesh(loftGeometry(rings, segments, power), m, p, unit, r)
  }
  plate(
    m: number,
    outline: [number, number][],
    depth: number,
    p: V3 = identity,
    r: V3 = identity,
    bevel = 0.008,
  ) {
    const s = new Shape()
    s.moveTo(...outline[0])
    for (const point of outline.slice(1)) s.lineTo(...point)
    s.closePath()
    const g = new ExtrudeGeometry(s, {
      depth,
      bevelEnabled: !!bevel,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    g.translate(0, 0, -depth / 2)
    this.mesh(g, m, p, unit, r)
  }
  leaf(m: number, p: V3, s: V3, r: V3, shade = 1) {
    const g = shape('leaf', () =>
      loftGeometry(
        [
          [0, 0],
          [0.35, 0.46, 0.12, 0, 0.05],
          [0.59, 0.48, 0.085, 0, 0.11],
          [0.85, 0.28, 0.06, 0, 0.1],
          [1, 0, 0.001, 0, 0.05],
        ],
        6,
      ),
    )
    this.mesh(g, m, p, s, r, shade)
  }
}
