import { useSyncExternalStore } from 'react'
import { Matrix4, Vector3, Quaternion, Euler } from 'three'
import { orchard } from '../core/sample'
import {
  type Project,
  type Actor,
  type Shot,
  type Soundtrack,
  type Pose,
  uid,
  cam,
  shotStart,
  total,
  snap,
  clamp,
  locate,
  poses,
  shot,
  project,
} from '../core/types'
import { type Brief, defaultBrief, physicalHeight } from '../core/director'
import {
  frameKey,
  putKey,
  removeKey,
  changeTransform,
  changeSeconds,
  arrange,
  splitShot,
  cloneActor,
  removeActor,
  canAttach,
  poseAt,
} from '../core/edit'
import { amplitudeAt, audioKey, groups, type Cue } from '../core/sound'
import { parseProject } from '../core/validate'
import { Rig, loadBlood } from '../core/engine'
import { compile, geometryKey } from '../graphics/scene'
import { type Builder, DEG } from '../graphics/builder'
import { json, run, type Status, type Job, type Result } from './jobs'
import { save, restore, download } from './storage'

export type Tool =
  | 'Select'
  | 'Move'
  | 'Rotate'
  | 'Scale'
  | 'Rig'
  | 'Pan'
  | 'Orbit'
  | 'Pen'
  | 'Ellipse'
  | 'Rectangle'
  | 'Triangle'
export type Inspector =
  'Object' | 'Rig' | 'Material' | 'Camera' | 'Lights' | 'Sound' | 'Captions' | 'Scene' | 'Output' | 'Viewport'
export type Panel = 'Scene' | 'Assets'
export type Popup =
  | 'Projects'
  | 'New'
  | 'Generate'
  | 'Asset'
  | 'Export'
  | 'Settings'
  | 'Shortcuts'
  | 'Task'
  | 'Files'
  | 'History'
  | 'Add'
  | 'About'
  | 'Agents'
  | 'Review'
export type Workspace = 'Timeline' | 'Script'
export type Update = (p: Project) => void
export type Draft = { actor: Actor; shot: Shot; project: Project }
export type Size = 540 | 720 | 1080
const isExample = (p: Project) => p.actors.some((a) => a.id === 'silas') && p.shots[0].id === 's1'
const previewCamera = (p: Project) =>
  isExample(p) ? cam(0.03, 1.425, 0, 5, 4, 5.52, 36) : cam(0, 1.35, 0, 7, 5, 5.42)
const notify = (f: () => void) => f()

class Session {
  p = orchard()
  quick = true
  ready = false
  board = true
  revisionPrompt = ''
  prompting: 'New short' | 'Edit scene' = 'New short'
  agentCount = 0
  liveEnabled = localStorage.getItem('studio-live') !== 'off'
  liveId = ''
  onlyScene = false
  status?: Status
  scene?: Builder
  rig?: Rig
  geometry = ''
  selected = 'silas'
  inspector: Inspector = 'Object'
  panel: Panel = 'Scene'
  tool: Tool = 'Select'
  workspace: Workspace = 'Timeline'
  popup?: Popup
  mobile?: 'scene' | 'properties' | 'timeline'
  material = ''
  playback = false
  recording = false
  loop = false
  muted = false
  speed = 1
  time = 0
  zoom = 1
  width = 1080
  fileSize: Size = 1080
  encoder: 'auto' | 'vaapi' | 'x264' = 'auto'
  camera = previewCamera(this.p)
  cameraView = false
  maximize = false
  guides = false
  showRig = false
  grid = false
  display = 0
  quality = true
  resolution = 1.25
  linked = true
  onlyHere = false
  color = '#f55638'
  penWidth = 0.042
  autoKey = false
  snapGrid = false
  brief: Brief = { ...defaultBrief }
  promptTarget: 'Short' | 'Object' = 'Short'
  objectPrompt = ''
  model = false
  job?: Job
  task?: AbortController
  result?: Result
  jobError = ''
  saved: 'saved' | 'saving' | 'error' = 'saved'
  notice = ''
  sound?: Soundtrack
  soundError = ''
  recordingStep = ''
  cues: Cue[] = []
  frames: string[] = this.p.shots.map((_, i) => '/frames/' + i + '.jpg')
  past: Project[] = []
  future: Project[] = []
  copied?: Pose
  private events = new Set<() => void>()
  private ticks = new Set<() => void>()
  private revision = 0
  private lastMerge = ''
  private lastEdit = 0
  private noticeTimer?: number
  private saveTimer?: number
  private filmTimer?: number
  private audioTimer?: number
  private soundJob?: AbortController
  private filmJob?: AbortController
  private soundKey = ''
  private filmKey = ''
  private player = new Audio()
  private animation = 0
  private baseTime = 0
  private started = 0
  get duration() {
    return total(this.p)
  }
  get current() {
    return locate(this.p, this.time)
  }
  get id() {
    return this.selected.split('/')[0]
  }
  get actor() {
    return this.p.actors.find((a) => a.id === this.id)
  }
  get joint() {
    return this.rig?.joints.find((j) => j.id === this.selected)
  }
  get pose() {
    return this.actor ? poseAt(this.rig, this.selected, this.time, this.actor) : poses()
  }
  get key() {
    return frameKey(this.p, this.selected, this.time)
  }
  get amplitude() {
    return amplitudeAt(this.sound, this.time)
  }
  get flat() {
    return this.current.shot.mode === '2D'
  }
  get drawing() {
    return ['Pen', 'Rectangle', 'Ellipse', 'Triangle'].includes(this.tool)
  }
  get voice() {
    return this.p.audio.engine === 'auto'
      ? this.status?.neutts
        ? 'neutts'
        : this.status?.kokoro
          ? 'kokoro'
          : 'silent'
      : this.p.audio.engine
  }

  subscribe = (listener: () => void) => {
    this.events.add(listener)
    return () => {
      this.events.delete(listener)
    }
  }
  onClock = (listener: () => void) => {
    this.ticks.add(listener)
    return () => {
      this.ticks.delete(listener)
    }
  }
  version = () => this.revision
  now = () => this.time
  redraw = () => {
    this.revision++
    this.events.forEach(notify)
  }
  set = (partial: Partial<Session>) => {
    Object.assign(this, partial)
    this.redraw()
  }
  toast = (message: string, ms = 3400) => {
    clearTimeout(this.noticeTimer)
    this.set({ notice: message })
    this.noticeTimer = window.setTimeout(() => this.set({ notice: '' }), ms)
  }
  switchWorkspace = (board: boolean) => {
    this.play(false)
    this.set({
      board,
      mobile: undefined,
      showRig: false,
      tool: 'Select',
      cameraView: false,
      display: 0,
      maximize: false,
      grid: false,
      guides: false,
    })
  }
  inspect = (id?: string, pane?: Inspector) => {
    this.switchWorkspace(false)
    if (id) this.select(id, pane)
    else if (pane) this.set({ inspector: pane })
    if (innerWidth < 950) this.set({ mobile: 'properties' })
  }
  init = async () => {
    if (this.ready) return
    const [p, status] = await Promise.all([
      restore().catch(() => undefined),
      json<Status>('/api/status').catch(() => undefined),
      loadBlood(),
    ])
    this.status = status
    if (p) {
      this.p = p
      this.selected = p.actors.find((a) => a.kind !== 'world')?.id ?? p.actors[0].id
      this.camera = previewCamera(p)
      this.frames = []
    }
    if (!p) this.brief.medium = '3D'
    this.ready = true
    this.refresh(true)
    addEventListener('pagehide', () => {
      if (this.saved === 'saving') void save(this.p)
    })
  }
  private refresh(initial = false) {
    const key = geometryKey(this.p)
    if (key !== this.geometry) {
      this.scene = compile(this.p)
      this.geometry = key
      this.rig = undefined
    }
    if (!this.scene!.lookup.has(this.selected)) this.selected = this.p.actors[0].id
    if (!this.rig) this.rig = new Rig(this.scene!.joints, this.p)
    else this.rig.update(this.p)
    this.time = clamp(this.time, 0, this.duration)
    this.rig!.sample(this.time, this.amplitude)
    const audio = audioKey(this.p)
    if (audio !== this.soundKey) {
      this.soundKey = audio
      this.queueSound(initial ? 40 : 640)
    }
    const visual = JSON.stringify([
      this.p.light,
      this.p.set,
      this.p.look,
      this.geometry,
      this.p.tracks,
      this.p.actors.map((a) => [a.hidden, a.pose, a.joints, a.finishes, a.motion, a.intensity, a.speed]),
      this.p.shots.map((s) => [
        s.id,
        s.mode,
        s.look,
        s.light,
        s.finishes,
        s.seconds,
        s.from,
        s.to,
        s.actions,
        s.hidden,
      ]),
    ])
    if (visual !== this.filmKey) {
      this.filmKey = visual
      if (!(initial && this.frames.length)) this.queueFrames()
    }
    this.redraw()
    this.ticks.forEach(notify)
  }
  private queueFrames() {
    clearTimeout(this.filmTimer)
    this.filmJob?.abort()
    this.filmTimer = window.setTimeout(async () => {
      const token = (this.filmJob = new AbortController())
      try {
        const { frames } = await run({ kind: 'frames', project: this.p }, token.signal)
        if (frames && !token.signal.aborted) this.set({ frames })
      } catch (e) {
        if (!token.signal.aborted) console.warn('Shot thumbnails unavailable', e)
      }
    }, 880)
  }
  queueSound = (delay = 20) => {
    this.soundJob?.abort()
    clearTimeout(this.audioTimer)
    this.player.pause()
    this.sound = undefined
    this.cues = []
    this.recording = true
    this.soundError = ''
    this.recordingStep = 'Preparing audio'
    this.audioTimer = window.setTimeout(async () => {
      const token = (this.soundJob = new AbortController())
      try {
        const { audio } = await run({ kind: 'audio', project: this.p }, token.signal, (j) => {
          if (!token.signal.aborted && this.recordingStep !== j.step) this.set({ recordingStep: j.step })
        })
        if (!audio || token.signal.aborted) return
        this.sound = audio
        this.cues = groups(audio.words)
        this.player.src = audio.url
        this.player.preload = 'auto'
        if (this.playback) this.syncPlayer()
      } catch (e) {
        if (!token.signal.aborted) this.soundError = (e as Error).message
      } finally {
        if (!token.signal.aborted) this.set({ recording: false })
      }
    }, delay)
    this.redraw()
  }
  save = async () => {
    clearTimeout(this.saveTimer)
    const p = this.p
    try {
      await save(p)
      if (p === this.p) this.set({ saved: 'saved' })
    } catch {
      this.set({ saved: 'error' })
      this.toast('Local save failed. Download a project copy from the File menu.', 6000)
    }
  }
  private autosave() {
    clearTimeout(this.saveTimer)
    this.saved = 'saving'
    this.saveTimer = window.setTimeout(this.save, 300)
  }
  edit = (fn: Update, merge = '') => {
    if (this.playback) this.play(false)
    const before = this.p
    const next = structuredClone(before)
    try {
      fn(next)
      if (next.actors.length > 90 || next.actors.filter((a) => a.kind === 'art').length > 48)
        throw Error('This scene is full. Remove an object or image layer first.')
      if (next.shots.length > 100 || total(next) > 600.0001)
        throw Error('Projects can have up to 100 shots and ten minutes of footage.')
      this.p = next
      this.refresh()
    } catch (e) {
      this.p = before
      this.refresh()
      this.toast((e as Error).message)
      return false
    }
    const now = performance.now()
    if (!merge || merge !== this.lastMerge || now - this.lastEdit > 800) {
      this.past.push(before)
      if (this.past.length > 64) this.past.shift()
    }
    this.lastEdit = now
    this.lastMerge = merge
    this.future = []
    this.autosave()
    this.redraw()
    return true
  }
  modify = (fn: (d: Draft) => void, merge = '') => {
    const id = this.id,
      index = this.current.index
    return this.edit(
      (p) => fn({ actor: p.actors.find((a) => a.id === id)!, shot: p.shots[index], project: p }),
      merge,
    )
  }
  undo = (forward = false) => {
    const entry = (forward ? this.future : this.past).pop()
    if (!entry) return
    this.play(false)
    ;(forward ? this.past : this.future).push(this.p)
    this.lastMerge = ''
    this.p = entry
    this.autosave()
    this.refresh()
  }
  open = (value: Project) => {
    const p = parseProject(value)
    this.play(false)
    if (this.saved === 'saving') void this.save()
    const previous = this.p
    const prevTime = this.time
    this.time = 0
    this.p = p
    this.filmKey = ''
    this.frames =
      isExample(p) && p.shots.length === 15
        ? p.shots.map((_, i) => '/frames/' + i + '.jpg')
        : p.shots.length === 4 && p.shots.every((s, i) => s.id === 'mail-' + (i + 1))
          ? p.shots.map((_, i) => '/frames/mail-' + i + '.jpg')
          : []
    this.selected =
      p.actors.find((a) => a.kind !== 'world' && !a.hidden && !p.shots[0].hidden.includes(a.id))?.id ??
      p.actors[0].id
    try {
      this.refresh()
    } catch (e) {
      this.p = previous
      this.time = prevTime
      this.refresh()
      throw e
    }
    this.past = []
    this.future = []
    this.lastMerge = ''
    this.autosave()
    this.set({
      camera: previewCamera(p),
      panel: 'Scene',
      inspector: 'Object',
      material: '',
      workspace: 'Timeline',
      cameraView: false,
      tool: 'Select',
      showRig: false,
      zoom: 1,
      display: 0,
      grid: false,
      mobile: undefined,
      popup: undefined,
    })
  }
  file = () => download(this.p)
  blank = (flat = false) => {
    const p = project('Untitled project', 'Studio')
    p.shots[0].mode = flat ? '2D' : '3D'
    p.audio.score = 'None'
    this.open(p)
    this.set({ panel: 'Assets', inspector: 'Scene' })
  }
  modal = (popup?: Popup) => {
    if (popup) this.play(false)
    this.set({ popup, mobile: undefined })
  }
  select = (id: string, inspector?: Inspector) => {
    const joint = id.includes('/')
    if (this.id !== id.split('/')[0]) this.material = ''
    this.selected = id
    this.inspector =
      inspector ??
      (joint
        ? 'Rig'
        : this.actor?.kind === 'world'
          ? 'Scene'
          : this.inspector === 'Material'
            ? 'Material'
            : 'Object')
    if (joint) this.showRig = true
    else if (this.inspector !== 'Rig' && this.tool !== 'Rig') this.showRig = false
    this.redraw()
  }
  setTool = (tool: Tool) => {
    this.play(false)
    if (tool === 'Rig') {
      this.inspector = 'Rig'
      this.showRig = true
    } else if (this.tool === 'Rig') this.showRig = false
    if (['Pen', 'Rectangle', 'Triangle', 'Ellipse'].includes(tool)) {
      this.cameraView = false
      this.showRig = false
    }
    this.set({ tool })
  }
  add = (a: Actor, onlyHere = this.onlyHere) => {
    const index = this.current.index
    const did = this.edit((p) => {
      p.actors.splice(
        Math.max(
          0,
          p.actors.findIndex((x) => x.kind === 'world'),
        ),
        0,
        a,
      )
      if (onlyHere) for (const [i, s] of p.shots.entries()) if (index !== i) s.hidden.push(a.id)
    })
    if (!did) return
    this.select(a.id, 'Object')
    this.set({ popup: undefined, mobile: undefined, tool: 'Select' })
  }
  remove = () => {
    const actor = this.actor
    if (!actor || actor.locked || actor.kind === 'world') return
    this.edit((p) => removeActor(p, actor.id))
    this.select(this.p.actors[0].id)
  }
  duplicate = () => {
    if (!this.actor || this.actor.kind === 'world') return
    let id: string | undefined
    if (
      this.edit((p) => {
        id = cloneActor(p, this.id)
      }) &&
      id
    )
      this.select(id, 'Object')
  }
  attach = (parent: string, keep = true) => {
    if (!this.rig || this.actor?.locked || !canAttach(this.p, this.id, parent)) return
    const m = new Matrix4().fromArray(this.rig.world, ((this.scene!.lookup.get(this.id) ?? -1) + 1) * 16)
    const target = new Matrix4().fromArray(this.rig.world, ((this.scene!.lookup.get(parent) ?? -1) + 1) * 16)
    const pos = new Vector3(),
      q = new Quaternion(),
      size = new Vector3()
    m.premultiply(target.invert()).decompose(pos, q, size)
    const e = new Euler().setFromQuaternion(q, 'ZYX')
    const pose = poses(...pos.toArray(), e.x / DEG, e.y / DEG, e.z / DEG, ...size.toArray())
    this.modify(({ actor, project }) => {
      actor.parent = parent || undefined
      actor.pose = keep && pose.every(Number.isFinite) && size.x > 0.0001 ? pose : poses()
      delete project.tracks[actor.id]
    })
    this.select(this.id, 'Rig')
  }
  transform = (v: Pose, group = '') => {
    if (!this.actor || this.actor.locked) return
    const id = this.selected,
      t = this.time,
      old = this.pose
    if (v.some((x) => !Number.isFinite(x))) return
    v = v.map((x, i) => (i < 6 ? clamp(x, -10000, 10000) : clamp(x, 0.001, 500))) as Pose
    this.edit((p) => {
      if (this.autoKey && !p.tracks[id] && t > 0.5 / p.fps) putKey(p, id, 0, old)
      changeTransform(p, id, t, v, this.autoKey)
    }, group)
  }
  toggleKey = (alwaysAdd = false) => {
    if (!this.actor || this.actor.locked) return
    const id = this.selected,
      t = this.time,
      pose = this.pose
    this.edit((p) => (this.key && !alwaysAdd ? removeKey(p, id, t) : putKey(p, id, t, pose)))
  }
  jumpKey = (direction: number) => {
    const track = this.p.tracks[this.selected] ?? []
    const k =
      direction < 0
        ? track.findLast((k) => k.time < this.time - 0.01)
        : track.find((k) => k.time > this.time + 0.01)
    if (k) this.seek(k.time)
  }
  frame = () => {
    const a = this.actor
    if (!a || a.kind === 'world' || !this.rig) return this.resetCamera()
    const point = this.rig.position(this.scene!.lookup.get(this.selected) ?? 0)
    const height = a.art?.height ?? physicalHeight(a.kind)
    if (!a.art && !this.selected.includes('/')) point[1] += height * this.pose[7] * 0.5
    this.set({
      cameraView: false,
      camera: cam(
        ...point,
        this.camera[3],
        this.camera[4],
        this.selected.includes('/') ? 1.98 : clamp(height * this.pose[7] * 2.08, 1.2, 61),
      ),
    })
  }
  resetCamera = () => this.set({ cameraView: false, camera: previewCamera(this.p), display: 0 })
  currentCamera = () => this.rig?.sample(this.time, this.amplitude) ?? this.current.shot.from
  recordCamera = (which: 'from' | 'to' | 'both') => {
    const value = this.cameraView ? this.currentCamera() : this.camera
    this.modify(({ shot }) => {
      if (which !== 'to') shot.from = [...value]
      if (which !== 'from') shot.to = [...value]
    })
    this.toast(
      which === 'both'
        ? 'Camera held for this shot'
        : 'Camera ' + (which === 'from' ? 'start' : 'end') + ' saved',
    )
  }
  toggleView = () => {
    this.play(false)
    this.set({ cameraView: !this.cameraView, display: 0 })
  }
  resizeShot = (seconds: number, index = this.current.index) => {
    if (!Number.isFinite(seconds)) return
    const start = shotStart(this.p, index)
    this.edit((p) => changeSeconds(p, index, seconds), 'length' + index)
    if (this.time > start + this.p.shots[index].seconds - 0.02)
      this.seek(start + this.p.shots[index].seconds - 1 / this.p.fps)
  }
  cut = () => {
    const c = this.currentCamera()
    if (this.current.elapsed < 0.15 || this.current.shot.seconds - this.current.elapsed < 0.15) {
      this.toast('Move the playhead inside a shot to split it.')
      return
    }
    this.edit((p) => {
      splitShot(p, this.time, c)
    })
  }
  shotEdit = (action: 'add' | 'delete' | 'duplicate' | 'left' | 'right', i = this.current.index) => {
    let target = i
    const did = this.edit((p) => {
      const s = p.shots[i],
        order = [...p.shots]
      if (action === 'delete') {
        if (p.shots.length === 1) throw Error('Keep at least one shot in your film.')
        order.splice(i, 1)
        target = Math.min(i, order.length - 1)
      } else if (action === 'add' || action === 'duplicate') {
        const next =
          action === 'duplicate'
            ? structuredClone(s)
            : shot('New shot', 5, '', [...s.to], [...s.to], {}, [...s.hidden])
        next.id = uid()
        next.mode = s.mode
        if (action === 'duplicate') next.name = s.name.slice(0, 94) + ' copy'
        order.splice(i + 1, 0, next)
        target = i + 1
        arrange(p, order, action === 'duplicate' ? { source: s.id, id: next.id } : undefined)
        return
      } else {
        target = clamp(i + (action === 'left' ? -1 : 1), 0, p.shots.length - 1)
        order.splice(i, 1)
        order.splice(target, 0, s)
      }
      arrange(p, order)
    })
    if (did) this.jump(target)
  }
  jump = (index: number) => {
    this.seek(shotStart(this.p, clamp(index, 0, this.p.shots.length - 1)))
  }
  private syncPlayer() {
    if (!this.sound) return
    this.player.playbackRate = this.speed
    this.player.muted = this.muted
    this.player.currentTime = this.time
    if (this.playback)
      void this.player.play().catch((e) => {
        if (e.name !== 'AbortError') this.toast('Audio playback unavailable.')
      })
  }
  private tick = (time: number) => {
    const prev = this.current.index
    this.time = clamp(time, 0, this.duration)
    this.rig?.sample(this.time, this.amplitude)
    if (this.current.index !== prev) this.redraw()
    this.ticks.forEach(notify)
  }
  seek = (time: number, stop = true) => {
    if (stop && this.playback) this.play(false)
    this.tick(snap(time, this.p.fps))
    if (this.playback) {
      this.started = performance.now()
      this.baseTime = this.time
      this.syncPlayer()
    }
  }
  private advance = () => {
    if (!this.playback) return
    const real = this.sound && !this.player.paused && this.player.readyState >= 2
    const t = real
      ? this.player.currentTime
      : this.baseTime + ((performance.now() - this.started) / 1000) * this.speed
    if (t >= this.duration - 0.004) {
      if (this.loop) {
        this.seek(0, false)
      } else {
        this.play(false)
        this.tick(this.duration)
        return
      }
    } else if (Math.floor(this.time * this.p.fps) !== Math.floor(t * this.p.fps))
      this.tick(Math.floor(t * this.p.fps) / this.p.fps)
    this.animation = requestAnimationFrame(this.advance)
  }
  play = (play = !this.playback) => {
    cancelAnimationFrame(this.animation)
    this.player.pause()
    this.playback = play
    if (play) {
      if (this.time >= this.duration - 0.002) this.time = 0
      if (!this.board) this.cameraView = true
      this.display = 0
      this.tool = 'Select'
      this.showRig = false
      this.started = performance.now()
      this.baseTime = this.time
      this.syncPlayer()
      this.animation = requestAnimationFrame(this.advance)
    }
    this.redraw()
  }
  rate = (v: number) => {
    this.speed = v
    this.seek(this.time, false)
    this.redraw()
  }
  mute = () => {
    this.player.muted = !this.muted
    this.set({ muted: !this.muted })
  }
  cancel = () => {
    this.task?.abort()
    this.set({ task: undefined, popup: undefined, job: undefined })
  }
  runTask = async (kind: 'generate' | 'produce' | 'render' | 'glb' | 'asset' | 'revise') => {
    if (this.task) return
    this.play(false)
    const token = (this.task = new AbortController())
    const options = { size: this.fileSize, encoder: this.encoder }
    const input =
      kind === 'revise'
        ? { kind, project: this.p, index: this.current.index, prompt: this.revisionPrompt }
        : kind === 'generate' || kind === 'produce'
          ? { kind, brief: this.brief, options }
          : kind === 'asset'
            ? { kind, prompt: this.objectPrompt, model: this.model, seed: this.brief.seed }
            : { kind, project: this.p, options }
    this.set({ job: undefined, jobError: '', result: undefined, popup: 'Task' })
    try {
      const result = await run(input, token.signal, (job) => this.set({ job }))
      if (token.signal.aborted) return
      this.result = result
      if (result.actor) this.add(result.actor)
      if (result.project) {
        if (kind === 'revise') {
          const revised = parseProject(result.project)
          this.edit((p) => Object.assign(p, revised))
          this.set({ revisionPrompt: '', popup: undefined })
          this.toast(result.notes?.join(' ') || 'Scene updated')
          return
        }
        this.open(result.project)
        this.set({ board: true, prompting: 'Edit scene' })
        this.toast(
          'Draft ready in ' + result.elapsed?.toFixed(1) + 's. Review the script before publishing.',
          5800,
        )
      }
      if (result.files) this.set({ popup: 'Files' })
    } catch (e) {
      if (!token.signal.aborted) this.set({ jobError: (e as Error).message, popup: 'Task' })
    } finally {
      if (token === this.task) this.set({ task: undefined, job: undefined })
    }
  }
}
export const studio = new Session()
export function useStudio() {
  useSyncExternalStore(studio.subscribe, studio.version)
  return studio
}
export function useTime() {
  return useSyncExternalStore(studio.onClock, studio.now)
}
