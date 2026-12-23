import { setBackground } from '../src/core/edit'
import { nextSetting } from './cast'
import { Box3, Vector3, Matrix4, Euler, Quaternion } from 'three'
import { actors, air, type Brief } from '../src/core/director'
import {
  type Actor,
  type Camera,
  type Kind,
  type Motion,
  type Pose,
  type Project,
  type SetName,
  type Shot,
  cam,
  clamp,
  poses,
  project,
  ratioValue,
  shot,
} from '../src/core/types'
import { compile } from '../src/graphics/scene'
import { DEG, stride } from '../src/graphics/builder'

export type Beat = {
  focus: number
  partner?: number
  action: Motion
  lens: string
  text: string
  name?: string
}
export type Plan = {
  title: string
  set: SetName
  score: Project['audio']['score']
  voice: string
  cast: Actor[]
  beats: Beat[]
}
type Dimensions = {
  width: number
  height: number
  depth: number
  center: Vector3
  base: number
  scale: number
  flies: boolean
}
const profile: Kind[] = ['bee', 'bird', 'fish', 'whale', 'dinosaur', 'car', 'plane']
const sizes: Partial<Record<Kind, number>> = {
  bee: 0.83,
  bird: 1.06,
  butterfly: 0.98,
  fish: 1.38,
  apple: 0.58,
  cherries: 0.82,
  coin: 0.86,
  flower: 1.74,
  lantern: 1.26,
  axe: 0.97,
  rock: 0.85,
  moon: 1.53,
  appleTree: 3.68,
  pine: 2.85,
  cottage: 3.1,
  whale: 2.52,
  rocket: 2.34,
  cloud: 1.54,
  balloon: 2.63,
}

// Measure the actual meshes in bind pose, including attachments and the full
// part hierarchy. A small actor keeps its size when the lens moves in on it.
function measure(p: Project, cast: Actor[]): Dimensions[] {
  const scene = compile({ ...p, actors: cast })
  const boxes = new Map(cast.map((a) => [a.id, new Box3()]))
  const world: Matrix4[] = []
  for (const { rest: v, parent } of scene.joints) {
    const local = new Matrix4().compose(
      new Vector3(v[0], v[1], v[2]),
      new Quaternion().setFromEuler(new Euler(v[3] * DEG, v[4] * DEG, v[5] * DEG, 'ZYX')),
      new Vector3(v[6], v[7], v[8]),
    )
    world.push(parent < 0 ? local : local.premultiply(world[parent]))
  }
  const data = scene.vertexData,
    point = new Vector3()
  for (let i = 0; i < data.length; i += stride) {
    const j = data[i + 6] - 1
    boxes.get(scene.joints[j].owner)!.expandByPoint(point.fromArray(data, i).applyMatrix4(world[j]))
  }
  return cast.map((a) => {
    const box = boxes.get(a.id)!,
      center = box.getCenter(new Vector3()),
      size = box.getSize(new Vector3())
    if (box.isEmpty()) throw Error('No renderable geometry for ' + a.name)
    const target = actors.includes(a.kind)
      ? 2.48
      : (sizes[a.kind] ??
        (a.kind === 'custom' && /letter|envelope|glasses|pearl|key\b/i.test(a.name) ? 0.86 : 1.85))
    const sizeHint = /\b(tiny|miniature|little|small)\b/i.test(a.name)
      ? 0.73
      : /\b(giant|enormous|huge)\b/i.test(a.name)
        ? 1.34
        : 1
    const scale = (target * sizeHint) / Math.max(size.x, size.y, size.z * 0.72, 0.1)
    return {
      scale,
      width: size.x * scale,
      height: size.y * scale,
      depth: size.z * scale,
      base: box.min.y * scale,
      center: center.multiplyScalar(scale),
      flies:
        air.includes(a.kind) ||
        a.kind === 'art' ||
        (a.kind === 'custom' && /fly|wing|drone|crane|kite|cloud|air|whale|fish|octopus|jelly/i.test(a.name)),
    }
  })
}
type Position = { a: Actor; d: Dimensions; first: Pose; last: Pose; center: Vector3; delta: Vector3 }
function position(
  a: Actor,
  d: Dimensions,
  x: number,
  side: number,
  flat: boolean,
  motion: Motion,
  pair: boolean,
  index: number,
  second = false,
): Position {
  const forward = profile.includes(a.kind)
  const yaw = /origami|paper crane/i.test(a.name)
    ? side * 51
    : forward
      ? side > 0
        ? -17
        : -163
      : actors.includes(a.kind)
        ? side * (pair ? 26 : 11)
        : flat
          ? 0
          : side * 11
  const h = d.flies ? (pair ? 1.74 : 1.46) + 0.12 * Math.sin(index * 1.25) : 0.023 + d.height / 2
  const center = new Vector3(x, h, second ? -0.08 : 0)
  const offset = d.center.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw * DEG)
  const direction = pair ? side : 1
  const travel =
    motion === 'Walk'
      ? pair
        ? 0.52
        : 1.36
      : motion === 'Float' || d.flies
        ? pair
          ? 0.145
          : 0.44
        : a.kind === 'car'
          ? 0.78
          : 0
  center.x -= direction * travel * 0.56
  const delta = new Vector3(direction * travel, d.flies ? 0.14 * Math.cos(index * 1.36) : 0, 0)
  if (motion === 'Launch') {
    center.y = Math.max(d.height * 0.5 + 0.1, center.y)
    delta.y = 5
  }
  const first = poses(center.x - offset.x, center.y - offset.y, center.z - offset.z, 0, yaw, 0, d.scale)
  const last = [...first] as Pose
  last[0] += delta.x
  if (motion !== 'Launch') last[1] += delta.y
  last[4] += side * (actors.includes(a.kind) ? (pair ? -11 : 5) : forward ? 6 : flat ? 0 : 10)
  return { a, d, first, last, center, delta }
}
function frame(
  focus: Position,
  other: Position | undefined,
  lens: string,
  flat: boolean,
  sign: number,
  aspect: number,
  index: number,
  action: Motion,
): [Camera, Camera] {
  const face = actors.includes(focus.a.kind),
    d = focus.d
  const width = d.width + (other ? other.d.width + 0.23 : 0)
  const both = [focus, ...(other ? [other] : [])]
  const high = Math.max(...both.map((x) => x.center.y + x.d.height / 2)) + (action === 'Jump' ? 0.57 : 0)
  const low = Math.min(...both.map((x) => x.center.y - x.d.height / 2))
  const center = (high + low) / 2 + 0.055 * (high - low)
  const depth = Math.max(...both.map((x) => x.d.depth))
  // A 36° vertical FOV gives a frame height of 2r tan(18°).
  const distance = (w: number, h: number, depth: number) =>
    Math.max((w * 1.12) / aspect, h * 1.26, 0.64) / 0.64984 + (flat ? 0 : depth * 0.32)
  const wide = distance(width, high - low, depth),
    solo = distance(d.width, d.height, d.depth)
  const close = face ? Math.max(3.58, solo * 0.66) : solo * 0.86
  const direction = flat ? 0 : sign
  const group = (t: number, yaw: number, pitch: number, z: number) => {
    const x = other ? 0 : focus.center.x + focus.delta.x * t
    const y = other ? center : center + focus.delta.y * t
    return cam(x, y, 0, yaw * direction, flat ? 0 : pitch, wide * z)
  }
  const detail = (t: number, yaw: number, pitch: number, z: number) =>
    cam(
      focus.center.x + focus.delta.x * t,
      focus.center.y + focus.delta.y * t + (face ? d.height * 0.196 : 0),
      focus.center.z,
      yaw * direction,
      flat ? 0 : pitch,
      close * z,
    )
  if (action === 'Launch') return [detail(0, 6, 6, 1.36), detail(1, -7, -12, 1.48)]
  const tilt = [5, 2, 9, 3, 11, 1][index % 6]
  switch (lens) {
    case 'close':
      return [detail(0, 18, tilt, 1.12), detail(1, 5, 2, 1.01)]
    case 'arc':
      return [group(0, -21, tilt + 4, 1.1), group(1, 23, tilt, 0.991)]
    case 'pull':
      return [detail(0, 13, tilt, 1.08), group(1, 2, tilt + 3, 1.1)]
    case 'push':
      return [group(0, 2, tilt + 2, 1.065), detail(1, 13, 3, 1.12)]
    case 'rise': {
      const a = group(0, 13, -4, 1.062),
        b = group(1, 5, 11, 1.005)
      a[1] -= (high - low) * 0.12
      b[1] += (high - low) * 0.047
      return [a, b]
    }
    default:
      return [group(0, 7, tilt, 1.13), group(1, 11, tilt + 2, 0.998)]
  }
}
export function buildFilm(brief: Brief, plan: Plan): Project {
  if (!plan.beats.length || !plan.cast.length) throw Error('The director returned an empty storyboard.')
  const p = project(plan.title, plan.set, brief.seed)
  p.prompt = brief.prompt
  p.ratio = brief.ratio
  p.fps = brief.fps
  p.look = brief.look
  p.audio.engine = brief.engine
  p.audio.voice = brief.voice === 'auto' ? plan.voice : brief.voice
  p.audio.score = plan.score
  p.shots = []
  const { cast, beats } = plan
  const dims = measure(p, cast)
  p.actors.unshift(...cast)
  const weights = beats.map((b) =>
    Math.max(5, b.text.trim().split(/\s+/).length * 0.78 + b.text.length * 0.044),
  )
  const all = weights.reduce((a, b) => a + b)
  const frames = brief.fps * brief.seconds,
    minimum = Math.ceil(brief.fps * 0.16)
  let at = 0,
    used = 0
  beats.forEach(({ focus, partner, action, lens, text, name }, i) => {
    const flat = brief.medium === '2D' || (brief.medium === 'Mixed' && i % 3 === 1)
    used += weights[i]
    const end =
      i === beats.length - 1
        ? frames
        : clamp(Math.round((used / all) * frames), at + minimum, frames - (beats.length - i - 1) * minimum)
    const seconds = (end - at) / brief.fps
    const pair = partner !== undefined && focus !== partner && action !== 'Launch' && lens !== 'close'
    const side = pair ? (focus < partner! ? 1 : -1) : i % 2 === 0 ? 1 : -1
    const main = position(
      cast[focus],
      dims[focus],
      pair ? -side * (dims[partner!].width + 0.19) * 0.5 : 0,
      side,
      flat,
      action,
      pair,
      i,
    )
    const other = pair
      ? position(
          cast[partner!],
          dims[partner!],
          side * (main.d.width + 0.19) * 0.5,
          -side,
          flat,
          cast[partner!].motion,
          true,
          i,
          true,
        )
      : undefined
    const [from, to] = frame(main, other, lens, flat, side, ratioValue(p.ratio), i, action)
    const hidden = cast.filter((a) => a !== main.a && a !== other?.a).map((a) => a.id)
    const actions: Shot['actions'] = { [main.a.id]: action }
    if (other && actors.includes(other.a.kind))
      actions[other.a.id] = main.d.flies ? 'Look up' : i % 3 === 0 ? 'Nod' : 'Idle'
    const record = ({ a, first, last }: Position) => {
      const track = (p.tracks[a.id] ??= [])
      if (!track.length) a.pose = [...first]
      track.push(
        { time: at / brief.fps, pose: first, ease: 'Smooth' },
        { time: (end - 1) / brief.fps, pose: last, ease: 'Hold' },
      )
    }
    record(main)
    if (other) record(other)
    const s = shot(name || main.a.name, seconds, text, from, to, actions, hidden)
    if (action === 'Explain') s.speaker = main.a.id
    if (action === 'Launch') s.ease = 'Ease in'
    s.mode = flat ? '2D' : '3D'
    p.shots.push(s)
    at = end
  })
  if (p.set === 'Space' || p.set === 'Moon') {
    p.light.tint = '#ffeffa'
    p.light.haze = 0.07
    p.light.ambient = 0.88
  }
  if (p.set === 'Sunset') {
    p.light.tint = '#ffb88d'
    p.light.elevation = 25
  }
  let current = p.set
  for (const [i, s] of p.shots.entries()) {
    current = nextSetting(s.text, current)
    if (current !== p.set) {
      setBackground(p, i, current)
      s.light =
        current === 'Space' || current === 'Moon'
          ? { tint: '#ffeffa', haze: 0.07, ambient: 0.88 }
          : { tint: '#ffebc8', haze: 1, ambient: 1 }
    }
  }
  return p
}
