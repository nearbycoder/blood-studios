import { nightMail } from '../core/night-mail'
import { ExportOptions } from './Output'
import { useEffect, useState } from 'react'
import {
  Check,
  ChevronRight,
  Sparkles,
  FileJson2,
  Clapperboard,
  FileUp,
  Play,
  Settings2,
  Download,
  Film,
  Box,
  Layers2,
  FolderOpen,
  FolderPlus,
  Plus,
  Upload,
  AudioLines,
  Workflow,
  Info,
  Keyboard,
  Copy,
  PlusCircle,
  History,
  CircleAlert,
  Share2,
  ExternalLink,
  CheckCircle2,
  WandSparkles,
  Captions,
  type LucideIcon,
} from 'lucide-react'
import {
  type Project,
  type ExportEntry,
  type Kind,
  total,
  library,
  uid,
  looks,
  timecode,
} from '../core/types'
import { type Brief } from '../core/director'
import { orchard } from '../core/sample'
import { studio, useStudio } from './session'
import {
  Field,
  Button,
  Select,
  VoiceSelect,
  Spinner,
  TextName,
  Toggle,
  Dialog,
  Notice,
  Scrub,
} from './controls'
import { addArt, addModel, drawingTools } from './Library'
import { AudioOptions, ViewOptions, Captions as CaptionOptions, SceneOptions } from './Inspector'
import { openFile } from './Header'
import { recents, type Saved } from './storage'
import { json } from './jobs'

const units = (bytes: number) =>
  bytes < 1024
    ? bytes + ' B'
    : bytes < 1048576
      ? (bytes / 1024).toFixed(1) + ' KB'
      : (bytes / 1048576).toFixed(1) + ' MB'
const duration = (p: Project) => timecode(total(p), p.fps, false)
function Generator() {
  const e = useStudio(),
    b = e.brief
  const change = (patch: Partial<Brief>) => e.set({ brief: { ...e.brief, ...patch } })
  const ready = !!b.prompt.trim() && !!(e.status?.writer || b.format === 'Script')
  return (
    <Dialog title="Generate a short" icon={Sparkles} className="wide-dialog">
      <div className="dialog-body">
        <div className="input-head">
          <b>{b.format === 'Script' ? 'Narration script' : 'Prompt'}</b>
          <small>{b.prompt.length} / 4200</small>
        </div>
        <textarea
          className="area prompt-input"
          aria-label="Short prompt"
          value={b.prompt}
          maxLength={4200}
          autoFocus
          placeholder={
            b.format === 'Script'
              ? 'Paste the words you want spoken, with a new line for each scene.'
              : 'Describe the story, characters, and style of your animation…'
          }
          onChange={(ev) => change({ prompt: ev.target.value })}
        />
        <div className="form-grid">
          <Field label="Format">
            <Select
              label="Story format"
              value={b.format}
              change={(format) => change({ format })}
              items={['Auto', 'Story', 'Explainer', 'Script'] as const}
            />
          </Field>
          <Field label="Duration">
            <Scrub
              label="Seconds to generate"
              value={b.seconds}
              min={5}
              max={180}
              step={1}
              digits={0}
              suffix="s"
              change={(v) => change({ seconds: Math.round(v) })}
            />
          </Field>
          <Field label="Medium">
            <Select
              label="Scene medium"
              value={b.medium}
              change={(medium) => change({ medium })}
              items={['3D', '2D', 'Mixed'] as const}
            />
          </Field>
          <Field label="Style">
            <Select label="Art style" value={b.look} change={(look) => change({ look })} items={looks} />
          </Field>
          <Field label="Aspect">
            <Select
              label="Aspect ratio"
              value={b.ratio}
              change={(ratio) => change({ ratio })}
              items={['9:16', '16:9', '1:1', '4:5'] as const}
            />
          </Field>
          <Field label="Frame rate">
            <Select
              label="Generator frame rate"
              value={b.fps}
              change={(fps) => change({ fps })}
              items={[12, 24, 25, 30, 60]}
            />
          </Field>
          <Field label="Speech">
            <Select
              label="Narration model"
              value={b.engine}
              change={(engine) => change({ engine, voice: 'auto' })}
            >
              <option value="auto">Auto</option>
              <option disabled={!e.status?.neutts} value="neutts">
                NeuTTS Mini 1
              </option>
              <option disabled={!e.status?.kokoro} value="kokoro">
                Kokoro
              </option>
              <option value="silent">Silent</option>
            </Select>
          </Field>
          <Field label="Seed">
            <Scrub
              label="Generation seed"
              value={b.seed}
              min={0}
              max={4294967295}
              step={1}
              digits={0}
              change={(v) => change({ seed: Math.round(v) })}
            />
          </Field>
        </div>
        <Field label="Narrator">
          <VoiceSelect engine={b.engine} value={b.voice} change={(voice) => change({ voice })} />
        </Field>
        {!e.status?.writer ? (
          <Notice>
            Run <code>bash scripts/setup.sh</code> for prompt writing, or choose Script and supply your
            narration.
          </Notice>
        ) : (
          <Notice>
            {b.format === 'Script'
              ? 'Your words will be kept in order and grouped into shots.'
              : 'The local model drafts the script and plans the shots. Review facts and names before publishing.'}
          </Notice>
        )}
      </div>
      <footer>
        <Button className="ghost" onClick={() => e.modal()}>
          Cancel
        </Button>
        <span className="grow" />
        <Button icon={Upload} disabled={!ready} onClick={() => e.runTask('produce')}>
          Generate & export
        </Button>
        <Button className="primary" icon={Sparkles} disabled={!ready} onClick={() => e.runTask('generate')}>
          Generate short
        </Button>
      </footer>
    </Dialog>
  )
}

function AssetPrompt() {
  const e = useStudio()
  return (
    <Dialog title="Create a model" icon={WandSparkles}>
      <div className="dialog-body">
        <textarea
          autoFocus
          className="area prompt-input"
          aria-label="Model prompt"
          maxLength={800}
          value={e.objectPrompt}
          placeholder="A small blue robot with a metal finish…"
          onChange={(ev) => e.set({ objectPrompt: ev.target.value })}
        />
        <Field label="Custom geometry">
          <Toggle
            label="Build custom geometry"
            disabled={!e.status?.writer}
            checked={e.model}
            change={(model) => e.set({ model })}
          />
        </Field>
        <Field label="This scene only">
          <Toggle
            label="Show only in the current scene"
            checked={e.onlyHere}
            change={(onlyHere) => e.set({ onlyHere })}
          />
        </Field>
        <Notice>
          {e.model
            ? 'The local model will assemble individual, editable parts and joints from primitives. Results vary.'
            : 'Use a matching rig from the library, or build a new model for an unfamiliar object.'}
        </Notice>
      </div>
      <footer>
        <Button className="ghost" onClick={() => e.modal()}>
          Cancel
        </Button>
        <span className="grow" />
        <Button
          className="primary"
          icon={Sparkles}
          disabled={!e.objectPrompt.trim()}
          onClick={() => e.runTask('asset')}
        >
          Add model
        </Button>
      </footer>
    </Dialog>
  )
}
function AddObject() {
  const e = useStudio()
  const [search, filter] = useState('')
  const assets = (Object.entries(library) as [Kind, string][]).filter(
    ([id, name]) =>
      !['world', 'custom', 'art'].includes(id) &&
      (name + ' ' + id).toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <Dialog title="Add to scene" icon={PlusCircle} className="wide-dialog">
      <div className="dialog-body">
        <div className="row">
          <input
            className="simple-input grow"
            type="search"
            aria-label="Search models"
            placeholder="Find a character or prop"
            value={search}
            onChange={(ev) => filter(ev.target.value)}
          />
          <Button
            icon={Sparkles}
            onClick={() => {
              e.set({ objectPrompt: search })
              e.modal('Asset')
            }}
          >
            Create with AI
          </Button>
        </div>
        <div className="add-art">
          {drawingTools.map(([tool, Icon]) => (
            <button
              key={tool}
              onClick={() => {
                if (e.board && tool !== 'Image') e.switchWorkspace(false)
                addArt(tool)
              }}
            >
              <Icon size={17} />
              {tool}
            </button>
          ))}
        </div>
        <div className="asset-grid modal-grid scroll">
          {assets.map(([kind, name]) => (
            <button className="tile" key={kind} onClick={() => addModel(kind)}>
              <img src={'/library/' + kind + '.webp'} alt="" />
              <span>{name}</span>
            </button>
          ))}
          {!assets.length && <p className="empty">Use Create with AI to design a new model.</p>}
        </div>
      </div>
      <footer>
        <Toggle label="Only in this scene" checked={e.onlyHere} change={(onlyHere) => e.set({ onlyHere })} />
        <span>Only this scene</span>
        <div className="grow" />
        <Button onClick={() => e.modal()}>Done</Button>
      </footer>
    </Dialog>
  )
}
function NewProject() {
  const e = useStudio()
  const start = (flat: boolean) => {
    e.blank(flat)
    e.switchWorkspace(false)
  }
  return (
    <Dialog title="New project" icon={FolderPlus}>
      <div className="dialog-body">
        <button className="large-item" onClick={() => e.modal('Generate')}>
          <Sparkles className="accent" />
          <span>
            <b>Start with a prompt</b>
            <small>Generate narration, scenes, and animation</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button className="large-item" onClick={() => start(false)}>
          <Box />
          <span>
            <b>Blank 3D scene</b>
            <small>Build a scene with models and rigs</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button className="large-item" onClick={() => start(true)}>
          <Layers2 />
          <span>
            <b>Blank 2D scene</b>
            <small>Draw, import images, or animate type</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button
          className="large-item"
          onClick={() => {
            e.open({ ...nightMail(), id: uid() })
            e.switchWorkspace(true)
          }}
        >
          <img src="/frames/mail-1.jpg" alt="" />
          <span>
            <b>Night Mail</b>
            <small>2D vector animation · 23s</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button className="large-item" onClick={() => e.open({ ...orchard(), id: uid() })}>
          <img src="/frames/0.jpg" alt="" />
          <span>
            <b>The Apple Tree</b>
            <small>3D orchard and illustrated history · 1m 30s</small>
          </span>
          <ChevronRight size={16} />
        </button>
      </div>
    </Dialog>
  )
}
export function Dialogs() {
  const e = useStudio()
  switch (e.popup) {
    case 'Task':
      return <TaskProgress />
    case 'Export':
      return <ExportDialog />
    case 'Files':
      return <Files />
    case 'History':
      return <HistoryDialog />
    case 'Projects':
      return <Projects />
    case 'Settings':
      return <SettingsDialog />
    case 'Agents':
      return <Agents />
    case 'About':
    case 'Shortcuts':
      return <Help />
    case 'Generate':
      return <Generator />
    case 'New':
      return <NewProject />
    case 'Asset':
      return <AssetPrompt />
    case 'Add':
      return <AddObject />
    default:
      return null
  }
}
function TaskProgress() {
  const e = useStudio(),
    j = e.job
  const [now, tick] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => tick(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  const error = !!e.jobError
  const step = j?.step ?? 'Preparing your project'
  const progress = j?.progress ?? 0.01
  return (
    <Dialog
      title={
        error
          ? 'Couldn’t finish'
          : j?.kind === 'render'
            ? 'Exporting video'
            : j?.kind === 'glb'
              ? 'Exporting rig'
              : 'AI Director'
      }
      icon={error ? CircleAlert : j?.kind === 'render' ? Film : Sparkles}
      locked={!error}
    >
      <div className="dialog-body">
        {error ? (
          <Notice error>{e.jobError}</Notice>
        ) : (
          <>
            <div className="job-step">
              <Spinner />
              <b>{step}</b>
              <span>{Math.round(progress * 100)}%</span>
            </div>
            <div className="meter">
              <div style={{ width: progress * 100 + '%' }} />
            </div>
            <div className="job-summary">
              <small>Running locally</small>
              <small className="mono">{Math.max(0, (now - (j?.start ?? now)) / 1000).toFixed(1)}s</small>
            </div>
          </>
        )}
      </div>
      <footer>
        <span className="grow" />
        <Button onClick={e.cancel}>{error ? 'Close' : 'Cancel job'}</Button>
      </footer>
    </Dialog>
  )
}
function ExportDialog() {
  const e = useStudio(),
    p = e.p
  const [kind, set] = useState<'render' | 'glb' | 'file'>('render')
  return (
    <Dialog title="Export" icon={Upload}>
      <div className="dialog-body">
        <div className="project-preview">
          {e.frames[e.current.index] && <img src={e.frames[e.current.index]} alt="" />}
          <div>
            <b>{p.title}</b>
            <small>
              {p.shots.length} scenes · {duration(p)} · {p.fps} fps
            </small>
          </div>
        </div>
        <div className="segmented wide export-kinds">
          <button aria-pressed={kind === 'render'} onClick={() => set('render')}>
            <Film size={15} />
            Video
          </button>
          <button aria-pressed={kind === 'glb'} onClick={() => set('glb')}>
            <Box size={15} />
            3D rig
          </button>
          <button aria-pressed={kind === 'file'} onClick={() => set('file')}>
            <FileJson2 size={15} />
            Project
          </button>
        </div>
        {kind === 'render' ? (
          <>
            <ExportOptions />
            {e.voice === 'silent' && p.audio.engine === 'auto' && p.shots.some((s) => s.text.trim()) && (
              <Notice>
                No voice model is installed. The video will have no spoken narration. Run{' '}
                <code>bash scripts/setup.sh</code> to add speech.
              </Notice>
            )}
            <Notice>
              Includes an H.264 MP4 with AAC audio, a WAV mix, SRT captions, the project, and a timing report.
            </Notice>
          </>
        ) : kind === 'glb' ? (
          <Notice>
            Export a GLB for Blender with a skinned mesh, bones, camera animation, colors, and embedded
            artwork. Procedural shading and post effects stay in Blood Studios.
          </Notice>
        ) : (
          <Notice>
            A portable .blood.json file with the script, artwork, settings, and editable animation. Voice
            models stay on this machine.
          </Notice>
        )}
      </div>
      <footer>
        <Button className="ghost" icon={History} onClick={() => e.modal('History')}>
          History
        </Button>
        <span className="grow" />
        <Button
          icon={kind === 'file' ? Download : Upload}
          className="primary"
          onClick={() => {
            if (kind === 'file') {
              e.file()
              e.modal()
            } else e.runTask(kind)
          }}
        >
          {kind === 'render' ? 'Export MP4' : kind === 'glb' ? 'Export GLB' : 'Download project'}
        </Button>
      </footer>
    </Dialog>
  )
}
function Files() {
  const e = useStudio(),
    r = e.result,
    files = r?.files ?? [],
    report = r?.report
  const video = files.find((f) => f.filename.endsWith('.mp4'))
  return (
    <Dialog title={video ? 'Video ready' : 'Rig ready'} icon={CheckCircle2} className="files-dialog">
      <div className="dialog-body files-body">
        {video && (
          <video
            key={video.url}
            aria-label={report?.title || video.filename}
            src={video.url}
            controls
            preload="metadata"
            playsInline
          />
        )}
        <div className="file-list">
          {report && (
            <>
              <h3>
                {report.width} × {report.height} · {report.fps} fps
              </h3>
              <small>
                {report.frames.toLocaleString()} frames · {report.seconds.toFixed(1)} seconds
              </small>
              <div className="report-grid">
                <span>Total time</span>
                <b>{report.elapsed.toFixed(2)}s</b>
                {!!report.planning && (
                  <>
                    <span>Planning</span>
                    <b>{report.planning.toFixed(2)}s</b>
                  </>
                )}
                <span>Sound</span>
                <b>{report.audio.toFixed(2)}s</b>
                <span>Rendering</span>
                <b>{report.render.toFixed(2)}s</b>
              </div>
            </>
          )}
          {files.map((f) => {
            const ext = f.filename.split('.').at(-1)
            const [title, Glyph] = ((
              {
                glb: ['3D rig', Box],
                mp4: ['Video', Film],
                wav: ['Soundtrack', AudioLines],
                srt: ['Captions', Captions],
                json: [f.filename === 'report.json' ? 'Performance report' : 'Project', FileJson2],
              } as Record<string, [string, LucideIcon]>
            )[ext!] ?? [f.filename, Download]) as [string, LucideIcon]
            return (
              <a key={f.url} className="download-item" href={f.url} title={f.filename} download={f.filename}>
                <Glyph size={16} />
                {title}
                <small>{units(f.size)}</small>
                <Download size={15} />
              </a>
            )
          })}
          {report?.notes?.length ? <Notice>{report.notes.join(' ')}</Notice> : null}
        </div>
      </div>
      <footer>
        <Button className="ghost" icon={History} onClick={() => e.modal('History')}>
          History
        </Button>
        <span className="grow" />
        {video && (
          <a
            className="button ghost"
            title="Open video player in a new tab"
            aria-label="Open video player"
            href={'/watch/' + video.url.split('/')[2]}
            target="_blank"
            rel="noopener"
          >
            <ExternalLink size={16} />
          </a>
        )}
        <Button onClick={() => e.modal()}>Done</Button>
        {files[0] && (
          <a
            className="button primary"
            href={'/download/' + (video ?? files[0]).url.split('/')[2]}
            download={(video ?? files[0]).filename}
          >
            <Download size={15} />
            Download {video ? 'MP4' : 'GLB'}
          </a>
        )}
      </footer>
    </Dialog>
  )
}
function HistoryDialog() {
  const e = useStudio()
  const [rows, set] = useState<ExportEntry[]>()
  useEffect(() => {
    json<ExportEntry[]>('/api/exports')
      .then(set)
      .catch(() => set([]))
  }, [])
  return (
    <Dialog title="Export history" icon={History} className="wide-dialog">
      <div className="dialog-body">
        {!rows ? (
          <Spinner />
        ) : !rows.length ? (
          <div className="empty">Your completed videos and rigs will appear here.</div>
        ) : (
          rows.map((item) => (
            <div className="export-history-item" key={item.name}>
              <button className="large-item" onClick={() => e.set({ result: item, popup: 'Files' })}>
                {item.report ? <Play size={17} /> : <Box size={17} />}
                <span>
                  <b>{item.title}</b>
                  <small>
                    {new Date(item.time).toLocaleString()} ·{' '}
                    {item.report ? (
                      <>
                        {timecode(item.report.seconds, item.report.fps, false)} · {item.report.width} ×{' '}
                        {item.report.height}
                      </>
                    ) : (
                      '3D rig · GLB'
                    )}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
              {item.files.slice(0, 1).map((f) => (
                <a
                  key={f.url}
                  className="button"
                  title={'Download ' + f.filename}
                  href={f.url}
                  download={f.filename}
                >
                  <Download size={15} />
                  {units(f.size)}
                </a>
              ))}
            </div>
          ))
        )}
      </div>
    </Dialog>
  )
}
type Shared = {
  id: string
  title: string
  updated: number
  seconds: number
  revision: string
  scenes: number
  author?: string
}
async function loadAgent(id: string) {
  try {
    const { project } = await json<{ project: Project }>('/api/projects/' + id)
    studio.open(project)
    studio.toast('Opened the shared project')
  } catch (err) {
    studio.toast((err as Error).message)
  }
}
function SharedList() {
  const [shared, set] = useState<Shared[]>()
  useEffect(() => {
    json<Shared[]>('/api/projects')
      .then(set)
      .catch(() => set([]))
  }, [])
  return (
    <>
      {!shared ? (
        <Spinner />
      ) : shared.length ? (
        shared.map((item) => (
          <button className="large-item" key={item.id} onClick={() => loadAgent(item.id)}>
            <Workflow size={20} />
            <span>
              <b>{item.title}</b>
              <small>
                {item.scenes} scenes · {new Date(item.updated).toLocaleString()}
              </small>
            </span>
            <ChevronRight size={15} />
          </button>
        ))
      ) : (
        <p className="empty">Projects created by agents will appear here.</p>
      )}
    </>
  )
}
function Projects() {
  const e = useStudio()
  const [rows, set] = useState<Saved[]>()
  const [shared, show] = useState(false)
  useEffect(() => {
    recents()
      .then(set)
      .catch(() => set([]))
  }, [])
  const list = [{ p: e.p, updated: Date.now() }, ...(rows ?? []).filter((row) => row.p.id !== e.p.id)]
  return (
    <Dialog title="Projects" icon={FolderOpen}>
      <div className="dialog-body">
        <Field label="Current title">
          <TextName
            label="Current title"
            value={e.p.title}
            change={(title) => e.edit((p) => (p.title = title))}
          />
        </Field>
        <div className="segmented wide export-kinds">
          <button aria-pressed={!shared} onClick={() => show(false)}>
            This browser
          </button>
          <button aria-pressed={shared} onClick={() => show(true)}>
            <Workflow size={15} />
            Shared with agents
          </button>
        </div>
        {shared ? (
          <SharedList />
        ) : (
          list.map(({ p, updated }, i) => (
            <button
              className="large-item"
              key={p.id}
              onClick={() => {
                if (i) e.open(p)
                else e.modal()
              }}
            >
              <Clapperboard size={21} />
              <span>
                <b>{p.title}</b>
                <small>
                  {duration(p)} · {p.shots.length} scenes ·{' '}
                  {i === 0 ? 'Current project' : new Date(updated).toLocaleDateString()}
                </small>
              </span>
              {i === 0 ? <Check size={15} /> : <ChevronRight size={14} />}
            </button>
          ))
        )}
      </div>
      <footer>
        <Button icon={FileUp} onClick={openFile}>
          Open file
        </Button>
        <span className="grow" />
        <Button
          icon={Copy}
          onClick={() =>
            e.open({ ...structuredClone(e.p), id: uid(), title: e.p.title.slice(0, 90) + ' copy' })
          }
        >
          Make a copy
        </Button>
        <Button className="primary" icon={Plus} onClick={() => e.modal('New')}>
          New
        </Button>
      </footer>
    </Dialog>
  )
}
function SettingsDialog() {
  const e = useStudio()
  const [section, tab] = useState('Project')
  return (
    <Dialog title="Studio settings" icon={Settings2}>
      <div className="dialog-body">
        <div className="segmented wide export-kinds">
          {['Project', 'Viewport', 'Audio', 'Captions'].map((name) => (
            <button key={name} aria-pressed={section === name} onClick={() => tab(name)}>
              {name}
            </button>
          ))}
        </div>
        {section === 'Project' ? (
          <>
            <Field label="Title">
              <TextName
                label="Project name"
                value={e.p.title}
                change={(title) => e.edit((p) => (p.title = title))}
              />
            </Field>
            <ExportOptions />
            <SceneOptions />
          </>
        ) : section === 'Viewport' ? (
          <ViewOptions />
        ) : section === 'Audio' ? (
          <AudioOptions />
        ) : (
          <CaptionOptions />
        )}
      </div>
      <footer>
        <Button icon={Keyboard} className="ghost" onClick={() => e.modal('Shortcuts')}>
          Shortcuts
        </Button>
        <span className="grow" />
        <Button className="primary" onClick={() => e.modal()}>
          Done
        </Button>
      </footer>
    </Dialog>
  )
}
function Agents() {
  const e = useStudio()
  const [tab, show] = useState('Connect')
  const [config, set] = useState<string>()
  const [message, alert] = useState('')
  useEffect(() => {
    json<{ config: unknown }>('/api/agents')
      .then(({ config }) => set(JSON.stringify(config, null, 2)))
      .catch(() => alert('Unable to read the local agent settings.'))
  }, [])
  async function share() {
    try {
      const item = await json<Shared>('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: e.p }),
      })
      show('Projects')
      alert('Saved a snapshot for agents. Project ID ' + item.id)
    } catch (err) {
      alert((err as Error).message)
    }
  }
  return (
    <Dialog title="Agents" icon={Workflow} className="wide-dialog">
      <div className="dialog-body">
        <div className="segmented wide export-kinds">
          {['Connect', 'Projects', 'Models'].map((key) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                show(key)
                alert('')
              }}
            >
              {key}
            </button>
          ))}
        </div>
        {tab === 'Connect' ? (
          <>
            <Field label="Live editor">
              <div className="row">
                <small>{e.liveEnabled ? e.liveId || 'Connecting…' : 'Disabled'}</small>
                <span className="grow" />
                <Toggle
                  label="Allow agent control"
                  checked={e.liveEnabled}
                  change={(liveEnabled) => {
                    localStorage.setItem('studio-live', liveEnabled ? 'on' : 'off')
                    e.set({ liveEnabled, liveId: '' })
                  }}
                />
              </div>
            </Field>
            <p>
              Connect an MCP client to this studio to plan a film, inspect the rig, revise scenes, preview
              frames, and render locally.
            </p>
            <div className="input-head">
              <b>MCP configuration</b>
              <Button
                icon={Copy}
                disabled={!config}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(config!)
                    alert('Configuration copied')
                  } catch {
                    alert('Select the configuration below and copy it.')
                  }
                }}
              >
                Copy
              </Button>
            </div>
            <pre className="config">{config ?? 'Reading configuration…'}</pre>
            <small>
              Local agents can read and edit the open project while Live editor is on. Turn it off to limit
              access to shared snapshots and agent-created projects.
            </small>
          </>
        ) : tab === 'Projects' ? (
          <SharedList />
        ) : (
          <>
            {(
              [
                ['writer', 'Local writer · Qwen'],
                ['neutts', 'NeuTTS Mini 1'],
                ['kokoro', 'Kokoro'],
                ['blood', 'Blood animation engine'],
              ] as const
            ).map(([id, name]) => (
              <div className="model-status" key={name}>
                <span>{name}</span>
                <b className={e.status?.[id] ? 'installed' : ''}>
                  {e.status?.[id] ? 'Ready' : 'Not installed'}
                </b>
              </div>
            ))}
            <Notice>
              Run <code>bash scripts/setup.sh</code> for the local writer and Kokoro. Add{' '}
              <code>--neutts</code> after accepting the model terms on Hugging Face.
            </Notice>
          </>
        )}
        {message && <Notice>{message}</Notice>}
      </div>
      <footer>
        <Button
          icon={ExternalLink}
          className="ghost"
          onClick={() =>
            window.open(
              'https://github.com/nearbycoder/blood-studios#agent-workflows',
              '_blank',
              'noopener,noreferrer',
            )
          }
        >
          Guide
        </Button>
        <span className="grow" />
        <Button icon={Share2} onClick={share}>
          Share local snapshot
        </Button>
        <Button className="primary" onClick={() => e.modal()}>
          Done
        </Button>
      </footer>
    </Dialog>
  )
}
function Help() {
  const e = useStudio()
  if (e.popup === 'About')
    return (
      <Dialog title="Blood Studios" icon={Info}>
        <div className="dialog-body">
          <p>Local animation studio · {e.status?.version}</p>
          <p>
            The motion engine is written in{' '}
            <a href="https://blood-lang.org/" target="_blank" rel="noreferrer">
              Blood
            </a>
            . Voice models are installed separately. Source code and setup instructions are on{' '}
            <a href="https://github.com/nearbycoder/blood-studios" target="_blank" rel="noreferrer">
              GitHub
            </a>
            .
          </p>
          <Notice>
            Silas Bell is a fictional orchard keeper. The Apple Tree explores the cherry tree legend described
            by{' '}
            <a
              href="https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/cherry-tree-myth"
              target="_blank"
              rel="noreferrer"
            >
              Mount Vernon
            </a>
            .
          </Notice>
        </div>
      </Dialog>
    )
  const keys = [
    ['Play or pause', 'Space'],
    ['One frame', '← →'],
    ['Previous or next scene', '↑ ↓'],
    ['Mute', 'M'],
    ['Camera view', 'C'],
    ['Select, move, rotate, scale', 'V G R S'],
    ['Rig, pen, pan, orbit', 'B P H O'],
    ['Frame selected object', 'F'],
    ['Insert a keyframe', 'I'],
    ['Jump between keys', 'Shift ← →'],
    ['Split shot', 'K'],
    ['Add an object', 'Shift A'],
    ['Duplicate object', 'Ctrl D'],
    ['Undo or redo', 'Ctrl Z / Ctrl Shift Z'],
    ['Open or save', 'Ctrl O / Ctrl S'],
    ['Export', 'Ctrl Enter'],
    ['Leave tool or full screen', 'Esc'],
  ]
  return (
    <Dialog title="Keyboard shortcuts" icon={Keyboard}>
      <div className="dialog-body">
        <div className="shortcut-list">
          {keys.map(([name, key]) => (
            <div key={name}>
              <span>{name}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
        </div>
        <Notice>
          In Advanced, drag on the stage to orbit, Shift-drag to pan, and scroll to zoom. Drag number fields
          to adjust values. Use Shift with the eye icon to hide an object in every shot.
        </Notice>
      </div>
    </Dialog>
  )
}
