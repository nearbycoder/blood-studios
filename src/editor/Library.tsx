import { useId, useState } from 'react'
import {
  Star,
  Box,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  Layers3,
  Boxes,
  Eye,
  EyeOff,
  LockKeyhole,
  LockKeyholeOpen,
  UserRound,
  TreeDeciduous,
  Apple,
  Axe,
  Fence,
  House,
  Mountain,
  Sun,
  Camera,
  Bone,
  ImagePlus,
  Type,
  PenTool,
  Square,
  Circle,
  Triangle,
  WandSparkles,
  Sparkles,
  ArrowUp,
  Timer,
  Folder,
  X,
  BookOpen,
  Clock4,
  Layers2,
  type LucideIcon,
} from 'lucide-react'
import { type Actor, type Kind, type Project, type Art, library } from '../core/types'
import { actors, createAsset } from '../core/director'
import { newLayer } from '../graphics/art'
import { studio as ed, useStudio } from './session'
import { Button, Divider, Icon, Select, Toggle } from './controls'

export const characterKinds: Kind[] = [...actors, 'bee', 'butterfly', 'bird', 'whale', 'fish', 'dinosaur']
const nature: Kind[] = [
  'appleTree',
  'pine',
  'flower',
  'rock',
  'mushroom',
  'cactus',
  'cloud',
  'apple',
  'cherries',
]
const space: Kind[] = ['rocket', 'satellite', 'planet', 'earth', 'moon', 'sun', 'star', 'comet', 'atom']
const shapes: Kind[] = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'pyramid']
const buildings: Kind[] = ['cottage', 'fence', 'bench', 'windmill', 'tower']
const groups = {
  Characters: characterKinds,
  Nature: nature,
  Props: [
    'axe',
    'basket',
    'book',
    'scroll',
    'clock',
    'chest',
    'lightbulb',
    'lantern',
    'gear',
    'coin',
    'crystal',
  ] as Kind[],
  Scenery: buildings,
  Space: space,
  Vehicles: ['boat', 'car', 'balloon', 'plane'] as Kind[],
  Shapes: shapes,
}
export const category = (a: Actor) =>
  a.art
    ? '2D layer'
    : characterKinds.includes(a.kind)
      ? 'Character'
      : a.kind === 'world'
        ? 'Environment'
        : a.kind === 'custom'
          ? 'Custom model'
          : buildings.includes(a.kind)
            ? 'Scenery'
            : nature.includes(a.kind)
              ? 'Nature'
              : 'Prop'
const kindIcons: Partial<Record<Kind, [LucideIcon, string]>> = {
  axe: [Axe, '#eab081'],
  appleTree: [TreeDeciduous, '#80c688'],
  pine: [TreeDeciduous, '#80c688'],
  apple: [Apple, '#ee8988'],
  fence: [Fence, '#d5a772'],
  cottage: [House, '#e8b16e'],
  book: [BookOpen, '#dab682'],
  world: [Mountain, '#75bed2'],
  clock: [Clock4, '#f1bd79'],
  art: [Layers2, '#c995f7'],
}
export function KindIcon({ kind, size = 15 }: { kind: Kind; size?: number }) {
  const [Glyph, color] =
    kindIcons[kind] ?? (characterKinds.includes(kind) ? [UserRound, '#c29bff'] : [Box, '#86b7ff'])
  return <Glyph size={size} color={color} />
}
function VectorThumbnail({ art }: { art: Art }) {
  const prefix = useId()
  const [width, height] = art.viewBox ?? [100, 100]
  return (
    <svg
      aria-hidden="true"
      width="88%"
      height="88%"
      viewBox={`0 0 ${width} ${height}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art.paths?.map((path, i) => {
        const gradient = prefix + '-' + i
        const fill = path.fill || (path.stroke ? 'none' : art.color)
        return (
          <g key={i}>
            {path.end && (
              <defs>
                <linearGradient id={gradient} x1={0} y1={0} x2={0} y2={height} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor={fill} />
                  <stop offset="1" stopColor={path.end} />
                </linearGradient>
              </defs>
            )}
            <path
              d={path.d}
              fill={path.end && fill !== 'none' ? 'url(#' + gradient + ')' : fill}
              stroke={path.stroke}
              strokeWidth={path.line ?? 1}
            />
          </g>
        )
      })}
    </svg>
  )
}
export function Avatar({ actor: a }: { actor: Actor }) {
  return (
    <div className={'avatar ' + a.kind}>
      {!['world', 'art', 'custom'].includes(a.kind) ? (
        <img src={'/library/' + (a.kind === 'keeper' ? 'silas' : a.kind) + '.webp'} alt="" />
      ) : a.art?.png ? (
        <img alt="" src={a.art.png} />
      ) : a.art?.tool === 'Vector' ? (
        <VectorThumbnail art={a.art} />
      ) : (
        <KindIcon kind={a.kind} size={22} />
      )}
    </div>
  )
}
function visible(p: Project, index: number, id: string) {
  return !p.shots[index].hidden.includes(id)
}
function ObjectRow({ a, level = 0 }: { a: Actor; level?: number }) {
  const e = useStudio()
  const [open, toggle] = useState(false)
  const active = e.id === a.id && ['Object', 'Rig', 'Material', 'Scene'].includes(e.inspector)
  const bones = e.scene?.joints.filter((j) => j.owner === a.id && j.id !== a.id) ?? []
  const children = e.p.actors.filter((c) => c.parent?.split('/')[0] === a.id)
  const index = e.current.index
  const inShot = visible(e.p, index, a.id)
  const edit = (fn: (a: Actor) => void) => e.edit((p) => fn(p.actors.find((x) => x.id === a.id)!))
  const toggleEye = (global = false) => {
    e.edit((p) => {
      const s = p.shots[index]
      const entry = p.actors.find((x) => x.id === a.id)!
      if (global) entry.hidden = !entry.hidden
      else if (entry.hidden) entry.hidden = false
      else if (inShot) s.hidden.push(a.id)
      else s.hidden = s.hidden.filter((id) => id !== a.id)
    })
  }
  return (
    <>
      <div
        className={
          'tree-row ' +
          (active && !e.selected.includes('/') ? 'active ' : '') +
          (a.hidden || !inShot ? 'dim' : '')
        }
        style={{ paddingLeft: 6 + level * 14 }}
        onClick={() => e.select(a.id)}
        onDoubleClick={e.frame}
      >
        {bones.length ? (
          <Icon
            className="small caret"
            icon={open ? ChevronDown : ChevronRight}
            label={(open ? 'Collapse ' : 'Expand ') + a.name + ' rig'}
            size={13}
            onClick={(ev) => {
              ev.stopPropagation()
              toggle(!open)
            }}
          />
        ) : (
          <span className="spacer" />
        )}
        <KindIcon kind={a.kind} />
        <span className="object-name">{a.name}</span>
        <Icon
          className={'small locker ' + (a.locked ? 'locked' : '')}
          icon={a.locked ? LockKeyhole : LockKeyholeOpen}
          size={13}
          label={(a.locked ? 'Unlock ' : 'Lock ') + a.name}
          onClick={(ev) => {
            ev.stopPropagation()
            edit((a) => (a.locked = !a.locked))
          }}
        />
        <Icon
          className="small eye"
          icon={a.hidden || !inShot ? EyeOff : Eye}
          size={14}
          label={(a.hidden || !inShot ? 'Show ' : 'Hide ') + a.name + ' in this shot · Shift for all shots'}
          onClick={(ev) => {
            ev.stopPropagation()
            toggleEye(ev.shiftKey)
          }}
        />
      </div>
      {open && (
        <div className="branch">
          {bones.map((j) => (
            <button
              key={j.id}
              className={'bone-row ' + (e.selected === j.id ? 'active' : '')}
              onClick={() => e.select(j.id, 'Rig')}
            >
              <Bone size={13} />
              {j.name}
            </button>
          ))}
        </div>
      )}
      {children.map((c) => (
        <ObjectRow key={c.id} a={c} level={level + 1} />
      ))}
    </>
  )
}
function Outliner() {
  const e = useStudio()
  const [filter, search] = useState('')
  const [other, show] = useState(false)
  const [open, toggle] = useState(true)
  const { index, shot } = e.current
  const items = e.p.actors.filter(
    (a) => (!a.parent || filter) && a.name.toLowerCase().includes(filter.toLowerCase()),
  )
  const live = items.filter((a) => visible(e.p, index, a.id))
  const hidden = items.filter((a) => !visible(e.p, index, a.id))
  return (
    <>
      <div className="search-row">
        <label className="search">
          <Search size={14} />
          <input
            type="search"
            placeholder="Search scene"
            aria-label="Search scene"
            value={filter}
            onChange={(ev) => search(ev.target.value)}
          />
        </label>
        <Icon label="Add object" className="outlined" icon={Plus} onClick={() => e.modal('Add')} />
      </div>
      <div className="outliner scroll">
        <div className="tree-head">
          <button onClick={() => toggle(!open)}>
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <Folder size={15} />
            <span>Scene collection</span>
          </button>
          <span className="count">{e.p.actors.length - shot.hidden.length + 2}</span>
        </div>
        {open && (
          <>
            {live.map((a) => (
              <ObjectRow key={a.id} a={a} />
            ))}
            {!filter && (
              <>
                <button
                  className={'tree-row camera-row ' + (e.inspector === 'Camera' ? 'active' : '')}
                  onClick={() => e.set({ inspector: 'Camera', showRig: false })}
                  onDoubleClick={() => e.set({ cameraView: true })}
                >
                  <Camera size={15} color="#80adf4" />
                  Camera
                </button>
                <button
                  className={'tree-row camera-row ' + (e.inspector === 'Lights' ? 'active' : '')}
                  onClick={() => e.set({ inspector: 'Lights', showRig: false })}
                >
                  <Sun size={15} color="#f0ca6b" />
                  Lighting
                </button>
              </>
            )}
            {hidden.length > 0 && (
              <>
                <div className="tree-head other">
                  <button onClick={() => show(!other)}>
                    {other || filter ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <Layers3 size={14} />
                    Other shots
                  </button>
                  <span className="count">{hidden.length}</span>
                </div>
                {(other || filter) && hidden.map((a) => <ObjectRow key={a.id} a={a} />)}
              </>
            )}
            {!items.length && <div className="empty">No matching objects</div>}
          </>
        )}
      </div>
    </>
  )
}
export function importArt() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/png,image/jpeg,image/webp'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      if (file.size > 16000000) throw Error('Choose an image under 16 MB.')
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const factor = Math.min(1, 896 / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * factor))
      canvas.height = Math.max(1, Math.round(image.height * factor))
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.close()
      const a = newLayer('Image', '#ffffff', [0, 1.35, 1.32], 1.65, (1.65 * canvas.height) / canvas.width)
      a.art!.png = canvas.toDataURL('image/png')
      a.name = file.name.replace(/\.[^.]+$/, '').slice(0, 95) || 'Image'
      ed.add(a, true)
    } catch (e) {
      ed.toast((e as Error).message)
    }
  }
  input.click()
}
export const drawingTools: [Art['tool'], LucideIcon][] = [
  ['Pen', PenTool],
  ['Rectangle', Square],
  ['Ellipse', Circle],
  ['Triangle', Triangle],
  ['Vector', Star],
  ['Text', Type],
  ['Image', ImagePlus],
]
export function addArt(tool: Art['tool']) {
  if (tool === 'Image') {
    importArt()
    return
  }
  if (tool === 'Vector') {
    const a = newLayer('Vector', ed.color, [0, 1.35, 1.32])
    a.art!.paths = [{ d: 'M50 3 L64 34 98 38 73 61 79 96 50 79 21 96 27 61 2 38 36 34 Z' }]
    a.name = 'Star'
    ed.add(a, true)
    ed.select(a.id, 'Object')
    return
  }
  if (tool === 'Text') {
    const a = newLayer('Text', '#fff4ce', [0, 1.985, 1.48], 1.25, 0.47)
    a.art!.text = 'Text'
    ed.add(a, true)
    ed.select(a.id, 'Object')
    ed.toast('Change the text in the inspector.')
  } else {
    ed.modal()
    ed.setTool(tool)
    ed.toast('Drag on the stage to draw a new layer.')
  }
}
export function addModel(k: Kind) {
  const a = createAsset(k, '')
  a.pose[2] = 0.55
  if (!ed.flat && a.kind === 'keeper') a.pose[4] = 14
  if (ed.p.actors.some((x) => x.kind === k))
    a.name += ' ' + (1 + ed.p.actors.filter((x) => x.kind === k).length)
  ed.add(a)
}
function Library() {
  const e = useStudio()
  const [filter, search] = useState('')
  const [group, filterBy] = useState('All assets')
  return (
    <div className="library">
      <div className="search-row">
        <label className="search">
          <Search size={14} />
          <input
            type="search"
            placeholder="Find assets"
            aria-label="Find assets"
            value={filter}
            onChange={(ev) => search(ev.target.value)}
          />
        </label>
        <Icon icon={ImagePlus} className="outlined" label="Import image" onClick={importArt} />
      </div>
      <div className="library-toolbar">
        <Select
          label="Asset category"
          items={['All assets', ...Object.keys(groups)]}
          value={group}
          change={filterBy}
        />
        <button className="text-action" onClick={() => e.modal('Asset')}>
          <Sparkles size={14} />
          Create
        </button>
      </div>
      <div className="scroll grow asset-scroll">
        {!filter && group === 'All assets' && (
          <>
            <h4>2D layers</h4>
            <div className="drawing-row">
              {drawingTools.map(([tool, Glyph]) => (
                <Icon
                  key={tool}
                  icon={Glyph}
                  label={'Add ' + tool.toLowerCase()}
                  onClick={() => addArt(tool)}
                />
              ))}
            </div>
          </>
        )}
        {Object.entries(groups)
          .filter(([name]) => group === name || group === 'All assets')
          .map(([name, items]) => {
            const list = items.filter((k) =>
              (k + ' ' + library[k]).toLowerCase().includes(filter.toLowerCase()),
            )
            return list.length ? (
              <div key={name}>
                <h4>{name}</h4>
                <div className="asset-grid">
                  {list.map((k) => (
                    <button className="tile" key={k} title={'Add ' + library[k]} onClick={() => addModel(k)}>
                      <img loading="lazy" src={'/library/' + k + '.webp'} alt="" />
                      <span>{library[k]}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null
          })}
        <Button
          className="wide"
          icon={WandSparkles}
          onClick={() => {
            e.set({ objectPrompt: filter })
            e.modal('Asset')
          }}
        >
          Model from prompt
        </Button>
      </div>
      <footer className="visibility">
        <Toggle label="Only this shot" checked={e.onlyHere} change={(onlyHere) => e.set({ onlyHere })} />
        Only this shot
      </footer>
    </div>
  )
}
function Composer() {
  const e = useStudio()
  const short = e.promptTarget === 'Short'
  const value = short ? e.brief.prompt : e.objectPrompt
  const open = () => e.modal(short ? 'Generate' : 'Asset')
  return (
    <div className="composer">
      <div className="composer-head">
        <Sparkles size={15} className="accent" fill="currentColor" />
        <b>Director</b>
        <span className="grow" />
        <Select
          className="bare"
          label="Prompt target"
          value={e.promptTarget}
          change={(promptTarget) => e.set({ promptTarget })}
        >
          <option value="Short">New short</option>
          <option value="Object">Add object</option>
        </Select>
      </div>
      <div className="prompt-box">
        <textarea
          aria-label="Director prompt"
          placeholder={short ? 'Describe the animation you want to create…' : 'Describe a character or prop…'}
          value={value}
          maxLength={short ? 4200 : 800}
          onChange={(ev) =>
            short
              ? e.set({ brief: { ...e.brief, prompt: ev.target.value } })
              : e.set({ objectPrompt: ev.target.value })
          }
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' && !ev.shiftKey) {
              ev.preventDefault()
              open()
            }
          }}
        />
        <div className="row">
          {short ? (
            <>
              <Select
                className="bare"
                icon={Timer}
                label="Short duration"
                value={e.brief.seconds}
                change={(seconds) => e.set({ brief: { ...e.brief, seconds } })}
              >
                {[...new Set([15, 30, 60, 90, 120, 180, e.brief.seconds])].map((n) => (
                  <option value={n} key={n}>
                    {n}s
                  </option>
                ))}
              </Select>
              <Divider />
              <Select
                className="bare"
                label="Animation mode"
                value={e.brief.medium}
                items={['3D', '2D', 'Mixed'] as const}
                change={(medium) => e.set({ brief: { ...e.brief, medium } })}
              />
            </>
          ) : (
            <span className="muted">Rigged model</span>
          )}
          <span className="grow" />
          <Icon
            icon={ArrowUp}
            label={short ? 'Create short from prompt' : 'Create object from prompt'}
            className="primary send"
            size={18}
            onClick={open}
          />
        </div>
      </div>
    </div>
  )
}
export function LeftPanel() {
  const e = useStudio()
  return (
    <aside className={'sidebar left-panel ' + (e.mobile === 'scene' ? 'shown' : '')}>
      <div className="tabs main-tabs">
        <button className={e.panel === 'Scene' ? 'current' : ''} onClick={() => e.set({ panel: 'Scene' })}>
          <Layers3 size={15} />
          Scene
        </button>
        <button className={e.panel === 'Assets' ? 'current' : ''} onClick={() => e.set({ panel: 'Assets' })}>
          <Boxes size={15} />
          Assets
        </button>
        <span className="grow" />
        <Icon icon={X} label="Close scene" className="mobile" onClick={() => e.set({ mobile: undefined })} />
      </div>
      {e.panel === 'Scene' ? (
        <>
          <Outliner />
          <Composer />
        </>
      ) : (
        <Library />
      )}
    </aside>
  )
}
