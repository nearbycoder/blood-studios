import { nightMail } from '../src/core/night-mail'
import { recentExports } from './history'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  type Project,
  type Actor,
  shotStart,
  total,
  sets,
  library,
  looks,
  scores,
  motions,
  textures,
  easings,
  shapes,
  project as blank,
  locate,
  ratioValue,
  clamp,
} from '../src/core/types'
import { parseBrief, parseProject, projectData, briefSchema, exportSchema, seed } from '../src/core/validate'
import { captionSize, voices, groups, cueAt, drawCaption, amplitudeAt } from '../src/core/sound'
import { defaultBrief } from '../src/core/director'
import { blueprint, fromBlueprint, operations, applyOps, readPath } from '../src/core/commands'
import { liveControls } from '../src/core/live'
import { orchard } from '../src/core/sample'
import { Rig, loadBlood } from '../src/core/engine'
import { checked } from './check'
import { listProjects, snapshot, readProject, writeProject } from './projects'
import { editors, live } from './live'
import { installed, outputs, atomic } from './paths'
import { jobState, cancelJob, submit } from './agent-jobs'
import { execute } from './worker'

const server = new McpServer(
  { name: 'blood-studios', version: '0.1.0' },
  {
    instructions:
      'Use studio_catalog for available assets, controls and formats. Start a short with studio_generate or studio_storyboard. Read and edit a saved ID, or pass id "live" for the open editor. Inspect frames and script before rendering. Durations are seconds and scene numbers start at 1.',
  },
)
const id = z.string().min(1).max(80).describe('Shared project ID or "live" to control the open project.')
const editor = z
  .string()
  .max(36)
  .optional()
  .describe('Only needed when multiple editor tabs are open. Get the ID from studio_projects.')
const rev = z.string().max(40).optional().describe('Saved revision to read. Defaults to the latest.')
const expected = z.string().max(40).describe('Revision from the last read. Conflicting updates are rejected.')
const read = { id, editor, revision: rev }
const wait = z
  .boolean()
  .optional()
  .describe('Default true. False returns an asynchronous job ID for studio_job.')
const desc = (err: unknown) =>
  err instanceof z.ZodError
    ? err.issues
        .slice(0, 4)
        .map((x) => x.path.join('/') + ' ' + x.message)
        .join(' | ')
    : (err as Error).message
function tool<T extends z.ZodRawShape>(
  name: string,
  description: string,
  inputSchema: T,
  fn: (args: z.output<z.ZodObject<T>>, signal: AbortSignal) => unknown,
  readOnly = false,
) {
  const schema = z.object(inputSchema).strict()
  const callback = async (input: unknown, extra: { signal: AbortSignal }): Promise<CallToolResult> => {
    try {
      const result = await fn(schema.parse(input), extra.signal)
      if (result instanceof Picture) return result.content()
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    } catch (err) {
      return { isError: true, content: [{ type: 'text', text: desc(err) }] }
    }
  }
  server.registerTool(
    name,
    {
      description,
      inputSchema: schema,
      annotations: { readOnlyHint: readOnly, openWorldHint: false, destructiveHint: false },
    },
    callback,
  )
}
class Picture {
  constructor(
    public png: string,
    public info: unknown,
  ) {}
  content(): CallToolResult {
    return {
      content: [
        { type: 'text', text: JSON.stringify(this.info) },
        { type: 'image', mimeType: 'image/png', data: this.png },
      ],
    }
  }
}
type Target = { id: string; editor?: string; revision?: string }
type Loaded = { fileSize?: number; encoder?: string; project: Project; revision: string; latest?: string }
async function get(target: Target): Promise<Loaded> {
  if (target.id === 'live') return live<Loaded>({ action: 'read' }, target.editor)
  return readProject(target.id, target.revision)
}
async function publish(p: Project, editor?: string) {
  const saved = snapshot(checked(p).project, 'agent')
  const current =
    editor === undefined
      ? undefined
      : await live({ action: 'open', project: readProject(saved.id).project }, editor || undefined)
  return { project: saved, editor: current }
}
async function update(p: Project, source: Target, revision: string) {
  checked(p)
  if (source.id === 'live') return live({ action: 'replace', project: p, revision }, source.editor)
  return writeProject(p, 'agent', revision)
}
const summary = (p: Project) => ({
  id: p.id,
  title: p.title,
  ratio: p.ratio,
  seconds: total(p),
  fps: p.fps,
  look: p.look,
  set: p.set,
  audio: p.audio,
  captions: p.captions,
  light: p.light,
  cast: p.actors.map((a) => ({
    id: a.id,
    kind: a.kind,
    name: a.name,
    parent: a.parent,
    motion: a.motion,
    hidden: a.hidden,
  })),
  shots: p.shots.map((s, i) => ({
    number: i + 1,
    id: s.id,
    start: shotStart(p, i),
    name: s.name,
    seconds: s.seconds,
    mode: s.mode ?? '3D',
    text: s.text,
    actions: s.actions,
    voice: s.voice,
    speaker: s.speaker,
    visible: p.actors.filter((a) => !a.hidden && !s.hidden.includes(a.id)).map((a) => a.id),
  })),
  tracks: Object.entries(p.tracks).map(([id, keys]) => ({ id, keys: keys.length })),
})
tool(
  'studio_catalog',
  'Inspect models, assets, supported motions and voices, formats, or request the complete JSON schema for any project field.',
  {
    schema: z.enum(['project', 'blueprint', 'operations', 'controls', 'brief']).optional(),
  },
  ({ schema }) => {
    if (schema)
      return z.toJSONSchema(
        { project: projectData, blueprint, operations, controls: liveControls, brief: briefSchema }[schema],
        { target: 'draft-7', unrepresentable: 'any' },
      )
    return {
      installed: installed(),
      assets: library,
      sets,
      looks,
      shapes,
      motions,
      textures,
      easings,
      scores,
      voices,
      pose: '[x,y,z,rx,ry,rz,sx,sy,sz]. Local transforms in meters and degrees, Y up, positive Z toward the camera. Scale defaults to 1.',
      camera: '[focusX,focusY,focusZ,yaw,pitch,distance,verticalFov,roll]. Angles in degrees.',
      scenes:
        'Numbers start at 1. JSON arrays use zero-based indices, or @id selectors. For a slash in a bone ID inside a pointer use ~1.',
    }
  },
  true,
)
tool(
  'studio_projects',
  'List saved projects and live editor tabs. A local studio window is optional.',
  {},
  async () => ({ projects: listProjects(), editors: await editors() }),
  true,
)
tool(
  'studio_read',
  'Read the script and cast, a field using a JSON pointer, or the full project for editing. Returns its revision.',
  {
    ...read,
    path: z
      .string()
      .max(256)
      .optional()
      .describe(
        'Example /actors/@silas or /shots/0. Empty string reads the full project. Omit for a concise summary.',
      ),
  },
  async (a) => {
    const { project: p, revision, latest } = await get(a)
    return { revision, latest, project: a.path === undefined ? summary(p) : readPath(p, a.path) }
  },
  true,
)
tool(
  'studio_create',
  'Start a blank 2D or 3D project, copy the built-in example, or import a portable JSON project. A new shared project ID is returned.',
  {
    template: z.enum(['2D', '3D', 'orchard', 'night-mail']).optional(),
    title: z.string().max(100).optional(),
    set: z.enum(sets).optional(),
    project: z.record(z.string(), z.unknown()).optional(),
    open: z.boolean().optional(),
    editor,
  },
  async (a) => {
    const p = a.project
      ? parseProject(a.project)
      : a.template === 'night-mail'
        ? nightMail()
        : a.template === 'orchard'
          ? orchard()
          : blank(a.title ?? 'Untitled', a.set ?? 'Studio')
    if (!a.project && a.template !== 'orchard' && a.template !== 'night-mail')
      p.shots[0].mode = a.template ?? '3D'
    if (a.title) p.title = a.title
    return publish(p, a.open ? (a.editor ?? '') : undefined)
  },
)
tool(
  'studio_storyboard',
  'Create an editable film directly from your own cast, timed scenes, original 2D layers, and keys. Use unique cast IDs. No model inference required. Missing positions use the world origin.',
  {
    blueprint,
    open: z.boolean().optional(),
    editor,
  },
  (a) => publish(fromBlueprint(a.blueprint), a.open ? (a.editor ?? '') : undefined),
)
tool(
  'studio_generate',
  'Turn a prompt into a full editable film. Script mode keeps the supplied narration. Set exportVideo to also produce a finished MP4. Jobs can run while the editor is closed.',
  {
    prompt: briefSchema.shape.prompt,
    seconds: briefSchema.shape.seconds.optional(),
    medium: briefSchema.shape.medium.optional(),
    look: briefSchema.shape.look.optional(),
    format: briefSchema.shape.format.optional(),
    voice: briefSchema.shape.voice.optional(),
    engine: briefSchema.shape.engine.optional(),
    ratio: briefSchema.shape.ratio.optional(),
    fps: briefSchema.shape.fps.optional(),
    seed: seed.optional(),
    exportVideo: z.boolean().optional(),
    options: exportSchema.optional(),
    wait,
  },
  async (a, signal) => {
    const brief = parseBrief({ ...defaultBrief, ...a })
    return submit(
      { kind: a.exportVideo ? 'produce' : 'generate', brief, options: a.options ?? { size: 1080 } },
      a.wait,
      signal,
    )
  },
)
tool(
  'studio_edit',
  'Atomically edit any project field, actor, artwork, material, custom part, joint curve, camera, light, sound or caption. Use set or merge with /shots/0, /actors/@actorId, /audio etc. Named scene numbers start at 1. Read the revision first.',
  {
    id,
    editor,
    revision: expected,
    operations,
  },
  async (a) => {
    const current = await get({ id: a.id, editor: a.editor })
    if (current.revision !== a.revision) throw Error('Project changed. Read its latest revision first.')
    const next = applyOps(current.project, a.operations)
    return update(next, a, a.revision)
  },
)
tool(
  'studio_rig',
  'Inspect actual bones, attachment points, custom parts, surface slots, and sampled local and world poses at a specific time.',
  {
    ...read,
    actor: z.string().optional().describe('Actor ID. Omit for the full rig.'),
    time: z.number().min(0).optional(),
  },
  async (a) => {
    const { project: p, revision } = await get(a)
    await loadBlood(readFileSync('public/engine.wasm'))
    const { scene } = checked(p),
      rig = new Rig(scene.joints, p),
      time = a.time ?? 0
    const camera = rig.sample(time)
    if (a.actor && !scene.lookup.has(a.actor)) throw Error('Unknown actor ID.')
    return {
      revision,
      camera,
      time,
      bones: scene.joints.flatMap((j, i) =>
        a.actor && j.owner !== a.actor
          ? []
          : [
              {
                id: j.id,
                parent: scene.joints[j.parent]?.id,
                rest: j.rest,
                keyed: rig.keyPose(i, time),
                animated: Array.from(rig.local.slice(i * 9, i * 9 + 9), (v) => +v.toFixed(5)),
                world: rig.position(i).map((x) => +x.toFixed(5)),
              },
            ],
      ),
      materials: scene.materials
        .filter((m) => !a.actor || a.actor === m.owner)
        .map((m) =>
          scene.finishFor(
            m,
            p.actors.find((x) => x.id === m.owner),
            locate(p, time).shot,
          ),
        ),
    }
  },
  true,
)
tool(
  'studio_asset',
  'Add a requested rigged model to an existing project. Prefer catalog models. Set custom to design geometry from parts. Omit scene to add to all scenes.',
  {
    id,
    editor,
    revision: expected,
    prompt: z.string().min(1).max(800),
    custom: z.boolean().optional(),
    scene: z.number().int().positive().optional(),
    position: z.tuple([z.number(), z.number(), z.number()]).optional(),
  },
  async (a) => {
    const { project: p, revision } = await get({ id: a.id, editor: a.editor })
    if (revision !== a.revision) throw Error('Read the latest revision before adding a model.')
    const { actor } = (await execute(
      { kind: 'asset', model: !!a.custom, prompt: a.prompt, seed: p.seed },
      '',
      () => {},
    )) as { actor: Actor }
    if (a.position) actor.pose.splice(0, 3, ...a.position)
    p.actors.push(actor)
    if (a.scene) {
      if (!p.shots[a.scene - 1]) throw Error('Unknown scene.')
      p.shots.forEach((s, i) => {
        if (i !== a.scene! - 1) s.hidden.push(actor.id)
      })
    }
    return { project: await update(p, a, revision), actor }
  },
)
tool(
  'studio_revise',
  'Change one scene with a natural language direction. Use studio_edit for exact values or multi-scene changes.',
  {
    id,
    editor,
    revision: expected,
    scene: z.number().int().positive(),
    prompt: z.string().trim().min(1).max(850),
  },
  async (a) => {
    const { project, revision } = await get({ id: a.id, editor: a.editor })
    if (revision !== a.revision) throw Error('Read the current revision before directing a change.')
    const result = (await execute(
      { kind: 'revise', project, index: a.scene - 1, prompt: a.prompt },
      '',
      () => {},
    )) as { project: Project; notes: string[] }
    return { project: await update(result.project, a, revision), changes: result.notes }
  },
)
tool(
  'studio_preview',
  'Return an actual rendered PNG from the project camera at a time or the middle of a scene. Optionally synthesize the soundtrack to include lip sync and exact timed captions.',
  {
    ...read,
    time: z.number().min(0).optional(),
    scene: z.number().int().positive().optional(),
    width: z.number().int().min(128).max(1080).optional(),
    sound: z.boolean().optional(),
  },
  async (a) => {
    const { project: p, revision } = await get(a)
    const index = (a.scene ?? 1) - 1
    if (!p.shots[index]) throw Error('Scene number is outside this project.')
    const t = clamp(a.time ?? shotStart(p, index) + p.shots[index].seconds * 0.5, 0, total(p))
    const width = a.width ?? 432,
      height = Math.round(width / ratioValue(p.ratio))
    const { startStage } = await import('./offline')
    const sound = a.sound ? (await import('./audio')).soundtrack(p) : undefined
    const stage = await startStage(p, width, height)
    try {
      const canvas = stage.still(t, undefined, undefined, false, amplitudeAt(sound, t))
      const { cue, active } = cueAt(groups(sound?.words ?? []), t)
      if (cue && p.captions.enabled) {
        const [w, h] = captionSize(width, height)
        const ctx = canvas.getContext('2d')
        ctx.translate((width - w) / 2, height * p.captions.position - h * 0.5)
        drawCaption(ctx as unknown as CanvasRenderingContext2D, cue, active, p, w, h, 'DejaVu Sans')
      }
      return new Picture(canvas.toBuffer('image/png').toString('base64'), {
        revision,
        time: t,
        scene: locate(p, t).index + 1,
        width,
        height,
      })
    } finally {
      stage.close()
    }
  },
  true,
)
tool(
  'studio_export',
  'Render MP4 with sound, captions, project and performance report, animated Blender GLB, WAV with word timings, or portable JSON. Returns local file paths. Use wait=false for long jobs.',
  {
    ...read,
    format: z.enum(['mp4', 'glb', 'audio', 'json']),
    size: exportSchema.shape.size.optional(),
    encoder: exportSchema.shape.encoder,
    cold: z.boolean().optional(),
    wait,
  },
  async (a, signal) => {
    const { project, fileSize, encoder } = await get(a)
    if (a.format === 'json') {
      const dest = join(outputs, 'project-' + randomUUID().slice(0, 12) + '.blood.json')
      atomic(dest, JSON.stringify(project, null, 2))
      return { path: dest, bytes: statSync(dest).size }
    }
    return submit(
      {
        kind: a.format === 'mp4' ? 'render' : a.format,
        project,
        options: { size: a.size ?? fileSize ?? 1080, encoder: a.encoder ?? encoder ?? 'auto', cold: a.cold },
      },
      a.wait,
      signal,
    )
  },
)
tool(
  'studio_job',
  'Check a queued agent job to get progress, performance and local output paths, or request cancellation.',
  {
    job: z.string().uuid(),
    cancel: z.boolean().optional(),
  },
  (a) => (a.cancel ? cancelJob(a.job) : jobState(a.job)),
)
tool(
  'studio_live',
  'Operate the open studio. Draft a prompt, open a dialog, choose Storyboard or Advanced, select a joint, seek, play, record cameras, change settings, undo, save, capture the stage, or show a completed MP4 with its download button.',
  {
    editor,
    action: z.enum(['state', 'controls', 'undo', 'redo', 'save', 'frame', 'open', 'snapshot', 'watch']),
    exportName: z
      .string()
      .regex(/^[a-z0-9][-a-z0-9]{0,119}$/)
      .optional()
      .describe(
        'For watch, use exportName from studio_exports or a finished job. Default is the latest video for this project.',
      ),
    controls: liveControls.optional(),
    projectId: z.string().optional(),
    revision: rev,
  },
  async (a) => {
    switch (a.action) {
      case 'watch':
        return live({ action: a.action, exportName: a.exportName }, a.editor)
      case 'controls':
        return live({ action: a.action, controls: a.controls ?? {} }, a.editor)
      case 'frame': {
        const { data, ...info } = await live<{ data: string }>({ action: 'frame' }, a.editor)
        return new Picture(data, info)
      }
      case 'open': {
        if (!a.projectId) throw Error('Pass a projectId from studio_projects.')
        const { project } = readProject(a.projectId, a.revision)
        return live({ action: 'open', project }, a.editor)
      }
      case 'snapshot':
        return snapshot((await get({ id: 'live', editor: a.editor })).project, 'agent')
      default:
        return live({ action: a.action }, a.editor)
    }
  },
)
tool(
  'studio_copy',
  'Branch from any revision of a saved project, or make an independent snapshot of the current editor.',
  {
    ...read,
    title: z.string().max(100).optional(),
  },
  async (a) => {
    const { project } = await get(a)
    if (a.title) project.title = a.title
    return snapshot(project, 'agent')
  },
)
tool(
  'studio_exports',
  'List recent video and rig exports with local paths and launcher-relative watch and download links.',
  { projectId: z.string().max(80).optional(), limit: z.number().int().min(1).max(200).optional() },
  ({ projectId, limit }) => {
    return recentExports()
      .filter((entry) => !projectId || entry.projectId === projectId)
      .slice(0, limit ?? 24)
      .map((item) => ({
        exportName: item.name,
        updated: item.time,
        title: item.title,
        id: item.projectId,
        report: item.report,
        watch: item.report ? '/watch/' + item.name : undefined,
        download: '/download/' + item.name,
        files: item.files.map((f) => join(outputs, item.name, f.filename)),
      }))
  },
  true,
)
await server.connect(
  new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 16 * 1024 * 1024 }),
)
