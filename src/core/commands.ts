import { z } from 'zod'
import {
  type Project,
  type Actor,
  type Pose,
  poses,
  cam,
  shot,
  actor,
  project,
  easings,
  looks,
  motions,
  sets,
  textures,
  scores,
  total,
  retime,
} from './types'
import {
  actorSchema,
  art,
  pose,
  camera,
  id,
  part,
  parseProject,
  voice,
  color,
  ratio,
  fps,
  seed,
  engine,
} from './validate'
import { createAsset } from './director'
import {
  frameKey,
  arrange,
  changeSeconds,
  putKey,
  removeKey,
  removeActor,
  cloneActor,
  canAttach,
} from './edit'

const target = z.string().min(1).max(90)
const route = z.string().max(256)
const poseFields = {
  position: z.tuple([z.number(), z.number(), z.number()]).optional(),
  rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
  scale: z.union([z.number(), z.tuple([z.number(), z.number(), z.number()])]).optional(),
}
const subject = z
  .object({
    kind: actorSchema.shape.kind,
    id: id.optional(),
    name: z.string().optional(),
    motion: z.enum(motions).optional(),
    speed: z.number().optional(),
    intensity: z.number().optional(),
    parent: target.optional(),
    parts: z.array(part).optional(),
    art: art.optional(),
    pose: pose.optional(),
    ...poseFields,
    description: z.string().max(700).optional(),
    finishes: actorSchema.shape.finishes.optional(),
    joints: actorSchema.shape.joints.optional(),
    variant: z.string().max(64).optional(),
  })
  .strict()
const scene = z
  .object({
    id: id.optional(),
    name: z.string().optional(),
    seconds: z.number().min(0.15).max(180).optional(),
    mode: z.enum(['3D', '2D']).optional(),
    text: z.string().max(1000).optional(),
    voice: voice.optional(),
    speaker: id.optional(),
    visible: z.array(id).optional(),
    hidden: z.array(id).optional(),
    actions: z.record(id, z.enum(motions)).optional(),
    from: camera.optional(),
    to: camera.optional(),
    ease: z.enum(easings).optional(),
  })
  .strict()
const frame = z.object({ target, time: z.number().min(0), pose, ease: z.enum(easings).optional() })
export const blueprint = z
  .object({
    title: z.string().max(100),
    set: z.enum(sets).optional(),
    look: z.enum(looks).optional(),
    ratio: ratio.optional(),
    fps: fps.optional(),
    seed: seed.optional(),
    voice: voice.optional(),
    engine: engine.optional(),
    music: z.enum(scores).optional(),
    captions: z.boolean().optional(),
    cast: z.array(subject).max(89),
    scenes: z.array(scene).min(1).max(100),
    keys: z.array(frame).max(20000).optional(),
  })
  .strict()
export const operation = z.discriminatedUnion('op', [
  z.object({ op: z.literal('set'), path: route, value: z.unknown() }),
  z.object({ op: z.literal('merge'), path: route, value: z.record(z.string(), z.unknown()) }),
  z.object({ op: z.literal('insert'), path: route, value: z.unknown() }),
  z.object({ op: z.literal('remove'), path: route }),
  z.object({
    op: z.literal('add_actor'),
    actor: subject,
    onlyIn: z.array(z.number().int().positive()).optional(),
  }),
  z.object({ op: z.literal('delete_actor'), id }),
  z.object({ op: z.literal('duplicate_actor'), id }),
  z.object({ op: z.literal('add_scene'), scene, after: z.number().int().min(0).optional() }),
  z.object({ op: z.literal('delete_scene'), scene: z.number().int().positive() }),
  z.object({
    op: z.literal('move_scene'),
    scene: z.number().int().positive(),
    to: z.number().int().positive(),
  }),
  z.object({
    op: z.literal('duration'),
    scene: z.number().int().positive().optional(),
    seconds: z.number().min(0.15).max(600),
  }),
  z.object({ op: z.literal('key'), ...frame.shape }),
  z.object({ op: z.literal('delete_key'), target, time: z.number() }),
  z.object({ op: z.literal('attach'), id, parent: target.nullable(), pose: pose.optional() }),
  z.object({
    op: z.literal('finish'),
    id,
    slot: target,
    color,
    texture: z.enum(textures).optional(),
    roughness: z.number().optional(),
    detail: z.number().optional(),
  }),
  z.object({
    op: z.literal('motion'),
    id,
    scene: z.number().int().positive().optional(),
    motion: z.enum(motions),
  }),
  z.object({
    op: z.literal('visibility'),
    id,
    scene: z.number().int().positive().optional(),
    visible: z.boolean(),
  }),
  z.object({ op: z.literal('pose'), target, pose }),
])
export type Operation = z.infer<typeof operation>
export const operations = z.array(operation).min(1).max(5000)
export type Blueprint = z.infer<typeof blueprint>
export function instantiate(input: z.infer<typeof subject>): Actor {
  const { kind, position, rotation, scale, pose, ...other } = input
  const a =
    kind === 'custom' || kind === 'art' || kind === 'world'
      ? actor(kind, undefined, poses(), kind === 'custom' ? 'Idle' : 'Still')
      : createAsset(kind, input.description ?? '')
  const t = pose ? ([...pose] as Pose) : poses()
  if (position) t.splice(0, 3, ...position)
  if (rotation) t.splice(3, 3, ...rotation)
  if (scale !== undefined) t.splice(6, 3, ...(typeof scale === 'number' ? [scale, scale, scale] : scale))
  return { ...a, ...other, pose: t }
}
function createShot(p: Project, input: z.infer<typeof scene>, index: number) {
  const { visible, hidden, from, to, seconds, name, text, ...rest } = input
  const exclude = visible
    ? p.actors.filter((a) => a.kind !== 'world' && !visible.includes(a.id)).map((a) => a.id)
    : (hidden ?? [])
  const start = from ?? cam(0, 1.34, 0, 0, 5, 7.9)
  return {
    ...shot(name ?? 'Scene ' + index, seconds ?? 6, text ?? '', start, to ?? [...start], {}, exclude),
    ...rest,
  }
}
export function fromBlueprint(data: Blueprint) {
  const p = project(data.title, data.set ?? 'Studio', data.seed ?? 41)
  p.look = data.look ?? p.look
  p.ratio = data.ratio ?? p.ratio
  p.fps = data.fps ?? p.fps
  p.audio.voice = data.voice ?? 'auto'
  p.audio.engine = data.engine ?? 'auto'
  p.audio.score = data.music ?? 'None'
  p.captions.enabled = data.captions ?? true
  p.actors.unshift(...data.cast.map(instantiate))
  p.shots = data.scenes.map((s, i) => createShot(p, s, i + 1))
  for (const k of data.keys ?? []) putKey(p, k.target, k.time, k.pose, k.ease)
  return parseProject(p)
}
type Container = Record<string, unknown> | unknown[]
const unsafe = new Set(['__proto__', 'constructor', 'prototype'])
function pieces(path: string) {
  if (path === '') return []
  if (!path.startsWith('/')) throw Error('Use a JSON pointer beginning with /.')
  const names = path
    .slice(1)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'))
  if (names.some((x) => unsafe.has(x)) || names.length > 30) throw Error('Invalid property path.')
  return names
}
function locateKey(obj: Container, name: string, insert = false) {
  if (!Array.isArray(obj)) return name
  const n =
    name[0] === '@'
      ? obj.findIndex((x: any) => x?.id === name.slice(1))
      : name === '-' && insert
        ? obj.length
        : /^(0|[1-9][0-9]*)$/.test(name)
          ? Number(name)
          : -1
  if (!Number.isSafeInteger(n) || n < 0 || n >= obj.length + Number(insert))
    throw Error('Array entry not found: ' + name)
  return String(n)
}
function asContainer(v: unknown): Container {
  if (typeof v !== 'object' || v === null) throw Error('Path does not name an object or a list.')
  return v as Container
}
function traverse(p: Project, keys: string[]): unknown {
  let node: unknown = p
  for (const name of keys) {
    const current = asContainer(node),
      key = locateKey(current, name)
    if (!Object.hasOwn(current, key)) throw Error('Unknown property ' + key)
    node = (current as Record<string, unknown>)[key]
  }
  return node
}
export function readPath(p: Project, path: string) {
  return traverse(p, pieces(path))
}
export function applyOps(source: Project, ops: Operation[]) {
  const p = structuredClone(source)
  const get = (id: string) => {
    const a = p.actors.find((a) => a.id === id)
    if (!a) throw Error('No object named ' + id)
    return a
  }
  const at = (i: number) => {
    if (!p.shots[i - 1]) throw Error('Missing scene ' + i + '. Scene numbers start at 1.')
    return p.shots[i - 1]
  }
  for (const op of ops) {
    switch (op.op) {
      case 'set':
      case 'insert':
      case 'merge':
      case 'remove': {
        const keys = pieces(op.path)
        if (keys[0] === 'id' || keys[0] === 'version')
          throw Error('The project ID and file version are fixed.')
        if (op.op === 'merge') {
          const item = asContainer(traverse(p, keys))
          if (Array.isArray(item) || Object.keys(op.value).some((x) => unsafe.has(x)))
            throw Error('Merge needs safe, named fields.')
          Object.assign(item, op.value)
          break
        }
        const name = keys.pop()
        if (!name) throw Error('Pass a specific field or list index.')
        const item = asContainer(traverse(p, keys))
        const key = locateKey(item, name, op.op === 'insert')
        if (op.op === 'insert') {
          if (!Array.isArray(item)) throw Error('Insert needs a list index or - to append.')
          item.splice(+key, 0, op.value)
        } else if (op.op === 'remove') {
          if (!Object.hasOwn(item, key)) throw Error('Unknown property ' + key)
          if (Array.isArray(item)) item.splice(+key, 1)
          else delete item[key]
        } else (item as Record<string, unknown>)[key] = op.value
        break
      }
      case 'add_actor': {
        const a = instantiate(op.actor)
        p.actors.push(a)
        if (op.onlyIn) {
          for (const n of op.onlyIn) at(n)
          for (const [i, s] of p.shots.entries()) if (!op.onlyIn.includes(i + 1)) s.hidden.push(a.id)
        }
        break
      }
      case 'delete_actor': {
        const a = get(op.id)
        if (a.locked || a.kind === 'world') throw Error('Unlock the object or use a different target.')
        removeActor(p, op.id)
        break
      }
      case 'duplicate_actor':
        if (!cloneActor(p, op.id)) throw Error('Cannot duplicate this object.')
        break
      case 'add_scene': {
        const index = op.after ?? p.shots.length
        if (index > p.shots.length) throw Error('Invalid insertion point.')
        const shots = [...p.shots]
        shots.splice(index, 0, createShot(p, op.scene, index + 1))
        arrange(p, shots)
        break
      }
      case 'delete_scene':
      case 'move_scene': {
        const s = at(op.scene)
        const order = p.shots.filter((x) => x !== s)
        if (op.op === 'move_scene') {
          at(op.to)
          order.splice(op.to - 1, 0, s)
        }
        if (!order.length) throw Error('Keep at least one scene.')
        arrange(p, order)
        break
      }
      case 'duration': {
        if (op.scene !== undefined) {
          at(op.scene)
          changeSeconds(p, op.scene - 1, op.seconds)
        } else retime(p, op.seconds)
        break
      }
      case 'key': {
        get(op.target.split('/')[0])
        if (op.time > total(p) + 1e-6) throw Error('Key is past the end of the film.')
        putKey(p, op.target, op.time, op.pose, op.ease)
        if (op.ease) frameKey(p, op.target, op.time)!.ease = op.ease
        break
      }
      case 'delete_key':
        removeKey(p, op.target, op.time)
        break
      case 'attach': {
        const a = get(op.id)
        if (op.parent && !canAttach(p, op.id, op.parent))
          throw Error('Attachment would create a cycle or use a missing object.')
        a.parent = op.parent ?? undefined
        if (op.pose) {
          a.pose = op.pose
          delete p.tracks[a.id]
        }
        break
      }
      case 'pose': {
        const [id, bone] = op.target.split('/')
        const a = get(id)
        if (bone) a.joints[bone] = op.pose
        else a.pose = op.pose
        break
      }
      case 'finish':
        get(op.id).finishes[op.slot] = {
          color: op.color,
          texture: op.texture ?? 'Smooth',
          roughness: op.roughness ?? 0.65,
          detail: op.detail ?? 1,
        }
        break
      case 'motion': {
        const a = get(op.id)
        if (op.scene) at(op.scene).actions[a.id] = op.motion
        else a.motion = op.motion
        break
      }
      case 'visibility': {
        const a = get(op.id)
        if (!op.scene) a.hidden = !op.visible
        else {
          const s = at(op.scene)
          s.hidden = s.hidden.filter((x) => x !== a.id)
          if (!op.visible) s.hidden.push(a.id)
        }
        break
      }
    }
  }
  if (p.id !== source.id || p.version !== source.version)
    throw Error('The project ID and file version are fixed.')
  const valid = parseProject(p)
  for (const op of ops)
    if (op.op === 'set' || op.op === 'merge') {
      const value = readPath(valid, op.path)
      if (op.op === 'merge' && Object.keys(op.value).some((k) => !Object.hasOwn(value as object, k)))
        throw Error('Unknown field in merge.')
    }
  return valid
}
