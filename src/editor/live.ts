import { studio as e } from './session'
import { applyOps } from '../core/commands'
import { liveRequest, type LiveOptions, type LiveRequest } from '../core/live'
import { type Project, type ExportEntry } from '../core/types'
import { json } from './jobs'

let last: Project | undefined
let revision = ''
function state() {
  if (last !== e.p) {
    last = e.p
    revision = crypto.randomUUID().slice(0, 16)
  }
  const { shot, index } = e.current
  return {
    revision,
    id: e.p.id,
    title: e.p.title,
    scenes: e.p.shots.length,
    scene: index + 1,
    shot: shot.name,
    duration: e.duration,
    mode: e.board ? 'Storyboard' : 'Advanced',
    brief: e.brief,
    prompting: e.prompting,
    promptTarget: e.promptTarget,
    revisionPrompt: e.revisionPrompt,
    objectPrompt: e.objectPrompt,
    onlyScene: e.onlyScene,
    model: e.model,
    pane: e.inspector,
    panel: e.panel,
    workspace: e.workspace,
    tool: e.tool,
    selected: e.selected,
    material: e.material,
    time: e.time,
    camera: e.camera,
    cameraView: e.cameraView,
    playback: e.playback,
    muted: e.muted,
    loop: e.loop,
    speed: e.speed,
    zoom: e.zoom,
    resolution: e.resolution,
    display: e.display,
    maximize: e.maximize,
    grid: e.grid,
    guides: e.guides,
    quick: e.quick,
    quality: e.quality,
    autoKey: e.autoKey,
    linked: e.linked,
    showRig: e.showRig,
    snapGrid: e.snapGrid,
    onlyHere: e.onlyHere,
    color: e.color,
    penWidth: e.penWidth,
    fileSize: e.fileSize,
    encoder: e.encoder,
    modal: e.popup,
    audio: e.recording ? e.recordingStep : e.soundError || 'ready',
    unsaved: e.saved !== 'saved',
  }
}
function controls(input: LiveOptions) {
  const {
    mode,
    brief,
    modal,
    pane,
    panel,
    workspace,
    tool,
    selected,
    time,
    scene,
    speed,
    playback,
    muted,
    frameSelection,
    recordCamera,
    ...direct
  } = input
  if (selected && !e.scene!.lookup.has(selected))
    throw Error('Unknown selection. Read the rig to get exact IDs.')
  if (scene && scene > e.p.shots.length) throw Error('No such scene.')
  if (mode) e.switchWorkspace(mode === 'Storyboard')
  if (scene) e.jump(scene - 1)
  if (time !== undefined) e.seek(time)
  if (selected) e.select(selected, pane)
  if (tool) e.setTool(tool)
  if (pane) e.inspector = pane
  if (panel) e.panel = panel
  if (workspace) e.workspace = workspace
  if (muted !== undefined && muted !== e.muted) e.mute()
  if (speed !== undefined) e.rate(speed)
  e.set(brief ? { ...direct, brief: { ...e.brief, ...brief } } : direct)
  if (modal !== undefined) e.modal(modal ?? undefined)
  if (frameSelection) e.frame()
  if (recordCamera) e.recordCamera(recordCamera)
  if (playback !== undefined) e.play(playback)
}
async function execute(req: LiveRequest) {
  if (req.action === 'read') return { ...state(), project: e.p }
  if (req.action === 'state') return state()
  if (req.action === 'frame') {
    await new Promise((r) => setTimeout(r, 90))
    const stage = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Animation viewport"]')
    const overlay = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Interactive stage"]')
    if (!stage || !overlay) throw Error('No current viewport.')
    const dest = document.createElement('canvas')
    const scale = Math.min(1, 1280 / Math.max(stage.width, stage.height))
    dest.width = Math.round(stage.width * scale)
    dest.height = Math.round(stage.height * scale)
    const ctx = dest.getContext('2d')!
    ctx.drawImage(stage, 0, 0, dest.width, dest.height)
    ctx.drawImage(overlay, 0, 0, dest.width, dest.height)
    return { data: dest.toDataURL('image/png').split(',')[1], ...state() }
  }
  if (e.task) throw Error('The editor is running a job. Wait for it to finish before changing the project.')
  if (req.action === 'watch') {
    const entry = req.exportName
      ? await json<ExportEntry>('/api/exports/' + encodeURIComponent(req.exportName))
      : (await json<ExportEntry[]>('/api/exports?project=' + encodeURIComponent(e.p.id))).find(
          (item) => item.report,
        )
    if (!entry?.report) throw Error('No matching video. Use studio_exports to choose a finished MP4.')
    e.play(false)
    e.set({ result: entry, popup: 'Files', mobile: undefined })
    return {
      ...state(),
      exportName: entry.name,
      watch: '/watch/' + entry.name,
      download: '/download/' + entry.name,
    }
  }
  if (req.action === 'save') {
    await e.save()
    return state()
  }
  if (req.action === 'controls') {
    controls(req.controls)
    return state()
  }
  if (req.action === 'undo' || req.action === 'redo') {
    e.undo(req.action === 'redo')
    return state()
  }
  if (req.action === 'open') {
    await e.save()
    e.open(req.project)
  } else {
    if (req.revision !== state().revision)
      throw Error('The open project has changed. Read its current revision first.')
    const project = req.action === 'apply' ? applyOps(e.p, req.operations) : req.project
    if (project.id !== e.p.id) throw Error('Use open to switch projects.')
    if (
      !e.edit((p) => {
        for (const k of Object.keys(p) as (keyof Project)[]) delete p[k]
        Object.assign(p, project)
      })
    )
      throw Error(e.notice)
  }
  e.toast('Agent updated ' + e.p.title)
  return state()
}
export function connectLive() {
  if (!e.liveEnabled) return
  const stream = new EventSource('/api/live/stream')
  let editor = ''
  let queue = Promise.resolve()
  stream.onmessage = (msg) => {
    const data = JSON.parse(msg.data)
    if (data.editor) {
      editor = data.editor
      e.set({ liveId: editor })
      return
    }
    queue = queue
      .then(async () => {
        let reply: unknown
        try {
          reply = { editor, result: await execute(liveRequest.parse(data.command)) }
        } catch (err) {
          reply = { editor, error: (err as Error).message }
        }
        await fetch('/api/live/reply/' + data.id, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reply),
        })
      })
      .catch(() => {})
  }
  stream.onerror = () => {
    if (e.liveId) e.set({ liveId: '' })
  }
  return () => {
    stream.close()
    e.liveId = ''
  }
}
