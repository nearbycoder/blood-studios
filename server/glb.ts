import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Vector3, Matrix3, Matrix4, Quaternion, Euler, Color } from 'three'
import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas'
import { Rig, loadBlood } from '../src/core/engine'
import { type Project, type Soundtrack, total, ratioValue, locate, clamp } from '../src/core/types'
import { amplitudeAt } from '../src/core/sound'
import { compile } from '../src/graphics/scene'
import { artPixels, type Surface } from '../src/graphics/art'
import { cameraFor } from '../src/graphics/render'
import { DEG, stride } from '../src/graphics/builder'
import { installed, atomic, type Update } from './paths'
import { soundtrack } from './audio'
import { outputFile, outputBase } from './export'

type RecordData = Record<string, unknown>
type ChannelPath = 'translation' | 'rotation' | 'scale'
type Node = {
  name: string
  children?: number[]
  mesh?: number
  skin?: number
  camera?: number
  translation?: number[]
  rotation?: number[]
  scale?: number[]
}
const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
class Binary {
  views: RecordData[] = []
  accessors: RecordData[] = []
  blocks: Buffer[] = []
  length = 0
  view(data: ArrayBufferView, target?: number) {
    const offset = this.length
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
    this.blocks.push(bytes, padding)
    this.length += bytes.length + padding.length
    this.views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target })
    return this.views.length - 1
  }
  accessor(
    data: Float32Array | Uint16Array | Uint32Array,
    type: keyof typeof comps,
    target?: number,
    bounds = false,
  ) {
    const size = comps[type],
      count = data.length / size
    const a: RecordData = {
      bufferView: this.view(data, target),
      type,
      count,
      componentType: data instanceof Float32Array ? 5126 : data instanceof Uint32Array ? 5125 : 5123,
    }
    if (bounds) {
      const min = Array(size).fill(Infinity),
        max = Array(size).fill(-Infinity)
      for (let i = 0; i < data.length; i++) {
        min[i % size] = Math.min(min[i % size], data[i])
        max[i % size] = Math.max(max[i % size], data[i])
      }
      a.min = min
      a.max = max
    }
    this.accessors.push(a)
    return this.accessors.length - 1
  }
  encode(gltf: RecordData) {
    const body = Buffer.from(
      JSON.stringify({
        ...gltf,
        accessors: this.accessors,
        bufferViews: this.views,
        buffers: [{ byteLength: this.length }],
      }),
    )
    const padding = Buffer.alloc((4 - (body.length % 4)) % 4, 32)
    const jsonSize = body.length + padding.length
    const header = Buffer.alloc(20),
      bin = Buffer.alloc(8)
    header.write('glTF')
    header.writeUInt32LE(2, 4)
    header.writeUInt32LE(28 + this.length + jsonSize, 8)
    header.writeUInt32LE(jsonSize, 12)
    header.write('JSON', 16)
    bin.writeUInt32LE(this.length)
    bin.write('BIN\0', 4)
    return Buffer.concat([header, body, padding, bin, ...this.blocks])
  }
}

function trs(src: Float32Array, off: number) {
  const q = new Quaternion().setFromEuler(
    new Euler(src[off + 3] * DEG, src[off + 4] * DEG, src[off + 5] * DEG, 'ZYX'),
  )
  return {
    translation: Array.from(src.subarray(off, off + 3)),
    rotation: q.toArray(),
    scale: Array.from(src.subarray(off + 6, off + 9)),
  }
}

// glTF uses an inverse bind matrix for each bone. The studio stores vertices
// in bone space, so we transform them into the common bind space once here.
export async function packGlb(p: Project, update: Update = () => {}, sound?: Soundtrack) {
  await loadBlood(readFileSync('public/engine.wasm'))
  const scene = compile(p),
    bin = new Binary(),
    joints = scene.joints
  const rig = new Rig(joints, p)
  const samples = Math.ceil(total(p) * p.fps) + 1
  if (samples * joints.length > 7500000)
    throw Error('The rig is too large to bake. Reduce the frame rate or shorten the edit.')
  rig.sample(0, 0, true)
  const nodes: Node[] = [{ name: 'Armature' }]
  const inv = new Float32Array(joints.length * 16)
  const bind = joints.map((j, i) => {
    nodes.push({ name: j.id === j.owner ? j.name : j.id, ...trs(rig.local, i * 9) })
    ;(nodes[j.parent + 1].children ??= []).push(i + 1)
    const matrix = new Matrix4().fromArray(rig.world, (i + 1) * 16)
    const inverse = matrix.clone().invert()
    inverse.elements[3] = inverse.elements[7] = inverse.elements[11] = 0
    inverse.elements[15] = 1
    inverse.toArray(inv, i * 16)
    return { matrix, normal: new Matrix3().getNormalMatrix(matrix) }
  })
  const meshNode = nodes.push({ name: p.title, skin: 0, mesh: 0 }) - 1
  const cameraNode = nodes.push({ name: 'Camera', camera: 0 }) - 1
  const skin = {
    name: 'Blood Studios rig',
    joints: joints.map((_, i) => i + 1),
    inverseBindMatrices: bin.accessor(inv, 'MAT4'),
    skeleton: 0,
  }
  const art = await artPixels(
    scene.art,
    () =>
      ({
        ctx: createCanvas(512, 512).getContext('2d'),
        decode: async (src: string) => loadImage(Buffer.from(src.split(',')[1], 'base64')),
      }) as unknown as Surface,
  )
  const images = scene.art.map((a, i) => {
    const canvas = createCanvas(512, 512),
      pixels = new ImageData(512, 512)
    pixels.data.set(art!.subarray(i * 1048576, (i + 1) * 1048576))
    canvas.getContext('2d').putImageData(pixels, 0, 0)
    return { name: a.name, mimeType: 'image/png', bufferView: bin.view(canvas.toBuffer('image/png')) }
  })
  const v = scene.vertexData,
    pixels = scene.materialPixels(p)
  const groups = scene.materials.map(() => [] as number[])
  for (const ix of scene.indexData) groups[v[ix * stride + 7]].push(ix)
  const primitives: RecordData[] = [],
    materials: RecordData[] = []
  const vec = new Vector3()
  for (const [m, indices] of groups.entries()) {
    if (!indices.length) continue
    const remap = new Map<number, number>()
    const mapped = Uint32Array.from(indices, (id) => {
      if (!remap.has(id)) remap.set(id, remap.size)
      return remap.get(id)!
    })
    const n = remap.size,
      positions = new Float32Array(n * 3),
      normals = new Float32Array(n * 3),
      colors = new Float32Array(n * 3)
    const weights = new Float32Array(n * 4),
      bones = new Uint16Array(n * 4)
    const tex = pixels[m * 8 + 7],
      uv = tex < 0 ? undefined : new Float32Array(n * 2)
    remap.forEach((i, id) => {
      const o = id * stride,
        bone = v[o + 6] - 1
      bones[i * 4] = bone
      weights[i * 4] = 1
      vec
        .fromArray(v, o)
        .applyMatrix4(bind[bone].matrix)
        .toArray(positions, i * 3)
      vec
        .fromArray(v, o + 3)
        .applyMatrix3(bind[bone].normal)
        .normalize()
      if (!vec.lengthSq()) vec.set(0, 1, 0)
      vec.toArray(normals, i * 3)
      colors.fill(clamp(v[o + 8]), i * 3, i * 3 + 3)
      if (uv) {
        uv[i * 2] = v[o] + 0.5
        uv[i * 2 + 1] = 0.5 - v[o + 1]
      }
    })
    const attributes = {
      POSITION: bin.accessor(positions, 'VEC3', 34962, true),
      NORMAL: bin.accessor(normals, 'VEC3', 34962),
      COLOR_0: bin.accessor(colors, 'VEC3', 34962),
      JOINTS_0: bin.accessor(bones, 'VEC4', 34962),
      WEIGHTS_0: bin.accessor(weights, 'VEC4', 34962),
      TEXCOORD_0: uv ? bin.accessor(uv, 'VEC2', 34962) : undefined,
    }
    primitives.push({
      attributes,
      indices: bin.accessor(n >= 65535 ? mapped : Uint16Array.from(mapped), 'SCALAR', 34963),
      material: materials.length,
    })
    const base = new Color().fromArray(pixels, m * 8).convertSRGBToLinear()
    const material = scene.materials[m]
    materials.push({
      name: material.owner + '/' + material.name,
      doubleSided: true,
      alphaMode: uv ? 'BLEND' : 'OPAQUE',
      pbrMetallicRoughness: {
        baseColorFactor: [...base.toArray(), 1],
        baseColorTexture: uv ? { index: tex } : undefined,
        metallicFactor: pixels[m * 8 + 3] === 4 ? 0.75 : 0,
        roughnessFactor: clamp(pixels[m * 8 + 4]),
      },
    })
  }
  if (!primitives.length) throw Error('Add a model or drawing to export a rig.')
  update(0.46, 'Baking the camera and joint animation')
  const channels: RecordData[] = [],
    samplers: RecordData[] = []
  const keys = new Map<
    string,
    { node: number; path: ChannelPath; input: number[]; output: number[]; last: number[] }
  >()
  function write(node: number, path: ChannelPath, t: number, frame: number, a: number[]) {
    const key = node + '-' + path
    if (frame === 0) {
      nodes[node][path] = a
      keys.set(key, { node, path, input: [0], output: [...a], last: a })
      return
    }
    const k = keys.get(key)!
    if (path === 'rotation' && a.reduce((n, x, i) => n + x * k.last[i], 0) < 0) a = a.map((x) => -x)
    if (a.every((x, i) => Math.abs(x - k.last[i]) < 1e-6)) return
    const prev = (frame - 1) / p.fps
    if (k.input.at(-1)! < prev) {
      k.input.push(prev)
      k.output.push(...k.last)
    }
    k.input.push(t)
    k.output.push(...a)
    k.last = a
  }
  const aspect = ratioValue(p.ratio)
  for (let frame = 0; frame < samples; frame++) {
    const t = Math.min(total(p), frame / p.fps)
    const c = rig.sample(t, amplitudeAt(sound, t))
    const camera = cameraFor(c, aspect, locate(p, t).shot.mode === '2D')
    write(cameraNode, 'translation', t, frame, camera.position.toArray())
    write(cameraNode, 'rotation', t, frame, camera.quaternion.toArray())
    for (let i = 0; i < joints.length; i++) {
      const tr = trs(rig.local, i * 9)
      write(i + 1, 'translation', t, frame, tr.translation)
      write(i + 1, 'rotation', t, frame, tr.rotation)
      write(i + 1, 'scale', t, frame, tr.scale)
    }
    if (frame % 120 === 0)
      update(0.46 + (0.49 * frame) / samples, 'Baking frame ' + frame + ' of ' + (samples - 1))
  }
  for (const { node, path, input, output, last } of keys.values()) {
    if (input.length === 1) continue
    if (input.at(-1)! < total(p) - 1e-5) {
      input.push(total(p))
      output.push(...last)
    }
    channels.push({ sampler: samplers.length, target: { node, path } })
    samplers.push({
      input: bin.accessor(Float32Array.from(input), 'SCALAR', undefined, true),
      output: bin.accessor(Float32Array.from(output), path === 'rotation' ? 'VEC4' : 'VEC3'),
      interpolation: 'LINEAR',
    })
  }
  const gltf = {
    asset: { version: '2.0', generator: 'Blood Studios' },
    scene: 0,
    scenes: [{ name: p.title, nodes: [0, meshNode, cameraNode] }],
    nodes,
    meshes: [{ name: p.title, primitives }],
    skins: [skin],
    materials,
    images: images.length ? images : undefined,
    textures: images.length ? images.map((_, source) => ({ source })) : undefined,
    cameras: [
      {
        type: 'perspective',
        perspective: { aspectRatio: aspect, yfov: p.shots[0].from[6] * DEG, znear: 0.05, zfar: 120 },
      },
    ],
    animations: channels.length ? [{ name: p.title, samplers, channels }] : undefined,
  }
  return bin.encode(gltf)
}
export async function glb(p: Project, stamp: string, update: Update) {
  const { id, dir } = outputBase(p, stamp),
    name = id.slice(0, -stamp.length - 1) + '.glb'
  const status = installed()
  const audio =
    p.shots.some((s) => s.speaker) && (p.audio.engine === 'silent' || status.neutts || status.kokoro)
      ? soundtrack(p, (v, t) => update(v * 0.18, t))
      : undefined
  update(0.2, 'Binding meshes and embedding artwork')
  const bytes = await packGlb(p, update, audio)
  atomic(join(dir, name), bytes)
  return { files: [outputFile(id, name)] }
}
