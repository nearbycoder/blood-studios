import {
  sets,
  type SetName,
  actor,
  poses,
  type Actor,
  type Key,
  type Project,
  type Pose,
  type Shot,
  type Camera,
  shotStart,
  locate,
  clamp,
  snap,
  total,
  uid,
} from './types'
import type { Rig } from './engine'

export function frameKey(p: Project, id: string, time: number) {
  return p.tracks[id]?.find((k) => Math.abs(k.time - time) < 0.5 / p.fps)
}
export function putKey(p: Project, id: string, t: number, pose: Pose, ease: Key['ease'] = 'Smooth') {
  const time = clamp(snap(t, p.fps), 0, total(p))
  const existing = frameKey(p, id, time)
  if (existing) {
    existing.pose = pose
    return
  }
  const track = (p.tracks[id] ??= [])
  track.push({ time, pose, ease })
  track.sort((a, b) => a.time - b.time)
}
export function removeKey(p: Project, id: string, t: number) {
  if (!p.tracks[id]) return
  p.tracks[id] = p.tracks[id].filter((k) => Math.abs(t - k.time) >= 0.5 / p.fps)
  if (!p.tracks[id].length) delete p.tracks[id]
}
export function changeTransform(p: Project, id: string, time: number, pose: Pose, animated: boolean) {
  const [owner, bone] = id.split('/')
  const actor = p.actors.find((a) => a.id === owner)
  if (!actor || actor.locked) return
  if (animated || p.tracks[id]?.length) {
    if (!p.tracks[id]?.length && time > 0.5 / p.fps) {
      const rest = bone ? actor.joints[bone] : actor.pose
      if (rest) putKey(p, id, 0, [...rest])
    }
    putKey(p, id, time, pose)
  } else if (bone) actor.joints[bone] = pose
  else actor.pose = pose
}
export function canAttach(p: Project, child: string, parent: string) {
  let candidate = parent
  const seen = new Set<string>([child])
  while (candidate) {
    const id = candidate.split('/')[0]
    if (seen.has(id)) return false
    seen.add(id)
    const actor = p.actors.find((a) => a.id === id)
    if (!actor) return false
    candidate = actor.parent ?? ''
  }
  return true
}
export function removeActor(p: Project, id: string) {
  const a = p.actors.find((x) => x.id === id)
  if (!a || a.locked || a.kind === 'world') return
  p.actors = p.actors.filter((x) => x.id !== id)
  for (const x of p.actors) if (x.parent?.split('/')[0] === id) delete x.parent
  for (const key of Object.keys(p.tracks)) if (key.split('/')[0] === id) delete p.tracks[key]
  for (const s of p.shots) {
    if (s.finishes) delete s.finishes[id]
    delete s.actions[id]
    s.hidden = s.hidden.filter((k) => k !== id)
    if (s.speaker === id) delete s.speaker
  }
}
export function cloneActor(p: Project, id: string) {
  const orig = p.actors.find((a) => a.id === id)
  if (!orig || orig.kind === 'world') return
  const a = structuredClone(orig)
  a.id = uid()
  a.name = orig.name.slice(0, 90) + ' copy'
  a.pose[0] += 0.42
  a.locked = false
  p.actors.splice(p.actors.indexOf(orig) + 1, 0, a)
  for (const [key, track] of Object.entries(p.tracks)) {
    if (key.split('/')[0] !== id) continue
    const copy = structuredClone(track)
    if (key === id) for (const k of copy) k.pose[0] += 0.42
    p.tracks[a.id + key.slice(id.length)] = copy
  }
  for (const s of p.shots) {
    if (s.actions[id]) s.actions[a.id] = s.actions[id]
    if (s.hidden.includes(id)) s.hidden.push(a.id)
  }
  return a.id
}
export function changeSeconds(p: Project, index: number, seconds: number) {
  const shot = p.shots[index],
    start = shotStart(p, index),
    before = shot.seconds
  const after = clamp(
    snap(seconds, p.fps),
    Math.ceil(p.fps * 0.15) / p.fps,
    Math.min(180, 600 - total(p) + before),
  )
  const end = start + before
  for (const [id, track] of Object.entries(p.tracks)) {
    for (const k of track) {
      if (k.time < start - 1e-6) continue
      const t = k.time < end - 1e-6 ? start + ((k.time - start) * after) / before : k.time + after - before
      k.time = snap(t, p.fps)
    }
    p.tracks[id] = track.filter((k, i) => i === track.length - 1 || track[i + 1].time > k.time)
  }
  shot.seconds = after
}
export function splitShot(p: Project, time: number, camera: Camera) {
  const { index, shot, elapsed, u } = locate(p, time)
  if (elapsed < 0.15 || shot.seconds - elapsed < 0.15 || p.shots.length === 100) return false
  const second = structuredClone(shot)
  second.id = uid()
  second.name = shot.name.slice(0, 94) + ' II'
  second.from = [...camera]
  shot.to = [...camera]
  second.seconds = shot.seconds - elapsed
  shot.seconds = elapsed
  const words = shot.text.trim().split(/\s+/),
    cut = Math.round(words.length * u)
  shot.text = words.slice(0, cut).join(' ')
  second.text = words.slice(cut).join(' ')
  p.shots.splice(index + 1, 0, second)
  return true
}

// Preserve global key times relative to their owning shots, including a
// terminal key at the end of the last shot. Copies inherit their poses.
export function arrange(p: Project, order: Shot[], copy?: { source: string; id: string }) {
  const old = p.shots
  const offsets = old.map((s, i) => ({ s, start: shotStart(p, i) }))
  p.shots = order
  for (const [id, keys] of Object.entries(p.tracks)) {
    const result: Key[] = []
    for (let i = 0; i < order.length; i++) {
      const s = order[i]
      const owner = copy?.id === s.id ? copy.source : s.id
      const item = offsets.find((o) => o.s.id === owner)
      if (!item) continue
      const start = shotStart(p, i)
      for (const k of keys) {
        const dt = k.time - item.start
        const final = item.s === old.at(-1) && Math.abs(dt - item.s.seconds) < 1e-5
        if (dt < -0.00001 || (dt > item.s.seconds - 0.00001 && !final)) continue
        const delta = final && i < order.length - 1 ? Math.max(0, item.s.seconds - 1 / p.fps) : dt
        const key = { ...structuredClone(k), time: clamp(snap(start + delta, p.fps), 0, total(p)) }
        if (result.length && Math.abs(result.at(-1)!.time - key.time) < 0.5 / p.fps) result.pop()
        result.push(key)
      }
    }
    if (result.length) p.tracks[id] = result
    else delete p.tracks[id]
  }
}

export function poseAt(rig: Rig | undefined, id: string, t: number, actor: Actor): Pose {
  const n = rig?.joints.findIndex((j) => j.id === id) ?? -1
  return n < 0 ? [...actor.pose] : rig!.keyPose(n, t)
}

export function activeSet(p: Project, s: Shot) {
  const layer = p.actors.find((a) => a.kind === 'world' && !a.hidden && !s.hidden.includes(a.id))
  return layer?.variant && sets.some((name) => name === layer.variant) ? (layer.variant as SetName) : p.set
}
export function setBackground(p: Project, index: number, set: SetName) {
  const selected = p.shots[index]
  let layer = p.actors.find((a) => a.kind === 'world' && (a.variant ?? p.set) === set)
  if (!layer) {
    layer = actor('world', set, poses(), 'Idle')
    layer.variant = set
    p.actors.push(layer)
    for (const shot of p.shots) if (shot !== selected) shot.hidden.push(layer.id)
  }
  const worlds = p.actors.filter((a) => a.kind === 'world')
  selected.hidden = [
    ...selected.hidden.filter((id) => !worlds.some((a) => a.id === id)),
    ...worlds.filter((a) => a !== layer).map((a) => a.id),
  ]
}
