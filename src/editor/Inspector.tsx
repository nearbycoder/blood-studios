import { tracePath } from '../core/paths'
import { ExportOptions } from './Output'
import { SunMedium, MonitorPlay, FileOutput, Captions as CaptionGlyph, PanelTop } from 'lucide-react'
import { useState } from 'react'
import {
  SlidersHorizontal,
  Ellipsis,
  RotateCcw,
  Link,
  Unlink,
  Diamond,
  DiamondPlus,
  DiamondMinus,
  Bone,
  ChevronLeft,
  ChevronRight,
  Box,
  Camera,
  Layers3,
  AudioLines,
  LockKeyhole,
  Unlock,
  Trash2,
  Plus,
  Copy,
  Clipboard,
  ClipboardPaste,
  Focus,
  ArrowLeft,
  Blend,
  X,
  Activity,
  RefreshCw,
  Speech,
  MoveUp,
  MoveDown,
} from 'lucide-react'
import {
  type Project,
  type Finish,
  type Art,
  type VectorPath,
  textures,
  sets,
  motions,
  easings,
  scores,
  looks,
  poses,
  shapes,
  partBehaviors,
} from '../core/types'
import { activeSet, setBackground, frameKey, canAttach } from '../core/edit'
import { Avatar, category } from './Library'
import { useStudio, useTime, type Inspector as Pane } from './session'
import {
  Button,
  Menu,
  MenuItem,
  Icon,
  Select,
  Section,
  Scrub,
  Slider,
  TextName,
  Color,
  Field,
  Toggle,
  Notice,
  VoiceSelect,
  Spinner,
} from './controls'

function Transform() {
  const e = useStudio()
  useTime()
  const a = e.actor!,
    v = e.pose
  const key = e.key
  const isJoint = e.selected !== e.id
  const track = e.p.tracks[e.selected]
  const disabled = a.locked
  const set = (i: number, value: number) => {
    const current = e.pose
    if (i >= 6 && e.linked) {
      const factor = value / current[i]
      for (let k = 6; k < 9; k++) current[k] *= factor
    } else current[i] = value
    e.transform(current, 'number' + e.selected + i)
  }
  const reset = () => e.transform(isJoint ? [...e.joint!.rest] : poses())
  return (
    <Section
      title="Transform"
      className="transform"
      action={
        <>
          <Icon
            className="small"
            size={13}
            icon={e.linked ? Link : Unlink}
            label="Link scale axes"
            active={e.linked}
            onClick={() => e.set({ linked: !e.linked })}
          />
          <Icon
            className="small"
            size={14}
            icon={RotateCcw}
            label="Reset transform"
            disabled={disabled}
            onClick={reset}
          />
        </>
      }
    >
      {['Position', 'Rotation', 'Scale'].map((name, row) => (
        <div key={name} className="transform-row">
          <label>{name}</label>
          <div className="vectors">
            {['X', 'Y', 'Z'].map((axis, col) => {
              const n = row * 3 + col
              return (
                <Scrub
                  disabled={disabled}
                  key={n}
                  axis={axis}
                  value={v[n]}
                  step={row === 1 ? 0.5 : 0.01}
                  min={row === 2 ? 0.001 : -10000}
                  max={row === 2 ? 500 : 10000}
                  digits={row === 1 ? 1 : 2}
                  suffix={row === 1 ? '°' : ''}
                  label={name + ' ' + axis}
                  change={(val) => set(n, val)}
                />
              )
            })}
          </div>
          <Icon
            className={'key-dot small ' + (key ? 'keyed' : track?.length ? 'tracked' : '')}
            disabled={disabled}
            icon={Diamond}
            label={(key ? 'Remove' : 'Insert') + ' transform keyframe (' + name + ')'}
            size={13}
            onClick={() => e.toggleKey()}
          />
        </div>
      ))}
      {(isJoint || e.inspector === 'Rig') && (
        <div className="row key-settings">
          <span className="muted">Interpolation</span>
          <span className="grow" />
          <Select
            label="Interpolation"
            value={key?.ease ?? 'Smooth'}
            items={easings}
            disabled={!key}
            change={(ease) =>
              e.edit((p) => {
                frameKey(p, e.selected, e.time)!.ease = ease
              })
            }
          />
        </div>
      )}
    </Section>
  )
}
function Performance() {
  const e = useStudio(),
    a = e.actor!,
    s = e.current.shot
  const motion = s.actions[a.id] ?? a.motion
  return (
    <Section
      title="Animation"
      action={
        <Icon
          icon={RotateCcw}
          className="small"
          size={14}
          label="Reset motion"
          disabled={a.locked}
          onClick={() =>
            e.modify(({ shot, actor }) => {
              delete shot.actions[a.id]
              actor.speed = 1
              actor.intensity = 1
            })
          }
        />
      }
    >
      <Field label="Motion">
        <Select
          label="Motion for this shot"
          value={motion}
          icon={Activity}
          disabled={a.locked}
          change={(m) => e.modify(({ shot }) => (shot.actions[a.id] = m))}
          items={motions}
        />
      </Field>
      <Field label="Intensity">
        <Slider
          label="Motion intensity"
          min={0}
          max={2}
          disabled={a.locked}
          value={a.intensity}
          change={(intensity) => e.modify(({ actor }) => (actor.intensity = intensity), 'intensity')}
        />
      </Field>
      <Field label="Speed">
        <Slider
          label="Motion speed"
          min={0.1}
          max={3}
          step={0.05}
          suffix="×"
          digits={2}
          disabled={a.locked}
          value={a.speed}
          change={(speed) => e.modify(({ actor }) => (actor.speed = speed), 'speed')}
        />
      </Field>
    </Section>
  )
}
const order = ['Waistcoat', 'Breeches', 'Linen', 'Curls', 'Skin', 'Brass', 'Neckerchief', 'Shoes']
function Materials({ compact = false }: { compact?: boolean }) {
  const e = useStudio(),
    a = e.actor!
  const [here, setHere] = useState(!!e.current.shot.finishes?.[a.id])
  const materials = (e.scene?.materials.filter((m) => m.owner === e.id) ?? []).map((m) =>
    e.scene!.finishFor(m, a, here ? e.current.shot : undefined),
  )
  if (!materials.length) return null
  const sorted =
    a.kind === 'keeper'
      ? [...materials].sort(
          (a, b) =>
            (order.includes(a.name) ? order.indexOf(a.name) : 100) -
            (order.includes(b.name) ? order.indexOf(b.name) : 100),
        )
      : materials
  const selected = sorted.find((m) => m.name === e.material) ?? sorted[0]
  const update = (patch: Partial<Finish>, merge = '') => {
    if (a.locked) return
    const { texture, color, roughness, detail, name } = selected
    e.modify(({ actor, shot }) => {
      const f = { texture, color, roughness, detail, ...patch }
      if (here) {
        shot.finishes ??= {}
        ;(shot.finishes[a.id] ??= {})[name] = f
      } else actor.finishes[name] = f
    }, merge)
  }
  return (
    <Section
      title={compact ? 'Materials' : 'Surface'}
      className="material-selection"
      action={
        compact ? (
          <button className="link-btn" onClick={() => e.set({ inspector: 'Material' })}>
            Edit <ChevronRight size={12} />
          </button>
        ) : (
          <Icon
            label="Reset material"
            className="small"
            disabled={a.locked}
            icon={RotateCcw}
            size={14}
            onClick={() =>
              e.modify(({ actor, shot }) => {
                if (here) delete shot.finishes?.[a.id]?.[selected.name]
                else delete actor.finishes[selected.name]
              })
            }
          />
        )
      }
    >
      <div className={'swatches ' + (compact ? 'compact' : '')}>
        {(compact ? sorted.slice(0, 7) : sorted).map((m) => (
          <button
            key={m.name}
            title={m.name}
            aria-label={'Edit ' + m.name}
            className={selected.name === m.name ? 'chosen' : ''}
            onClick={() => e.set({ material: m.name, inspector: 'Material' })}
            style={{ backgroundColor: m.color }}
          />
        ))}
        {compact && sorted.length > 7 && (
          <button className="more" title="All materials" onClick={() => e.set({ inspector: 'Material' })}>
            +{sorted.length - 7}
          </button>
        )}
      </div>
      {!compact && (
        <>
          <Field label="Only this shot">
            <Toggle label="Material only for this shot" checked={here} change={setHere} />
          </Field>
          <Field label="Slot">
            <Select
              label="Material slot"
              value={selected.name}
              items={sorted.map((m) => m.name)}
              change={(material) => e.set({ material })}
            />
          </Field>
          <Field label="Base color">
            <Color
              label="Base color"
              value={selected.color}
              withText
              change={(color) => update({ color }, 'color')}
            />
          </Field>
          <Field label="Texture">
            <Select
              label="Texture"
              value={selected.texture}
              items={textures}
              disabled={a.locked}
              change={(texture) => update({ texture })}
            />
          </Field>
          <Field label="Roughness">
            <Slider
              label="Roughness"
              disabled={a.locked}
              value={selected.roughness}
              change={(roughness) => update({ roughness }, 'roughness')}
            />
          </Field>
          <Field label="Detail">
            <Slider
              label="Texture detail"
              disabled={a.locked}
              value={selected.detail}
              min={0.1}
              max={8}
              step={0.05}
              suffix="×"
              digits={1}
              change={(detail) => update({ detail }, 'detail')}
            />
          </Field>
        </>
      )}
    </Section>
  )
}
function VectorControls({
  art,
  update,
}: {
  art: Art
  update: (patch: Partial<Art>, merge?: string) => void
}) {
  const e = useStudio()
  const [selection, set] = useState(0)
  const paths = art.paths!,
    index = Math.min(selection, paths.length - 1),
    selected = paths[index]
  function modify(patch: Partial<VectorPath>) {
    update(
      { paths: paths.map((path, i) => (i === index ? { ...path, ...patch } : path)) },
      'path' + index + Object.keys(patch).join(),
    )
  }
  return (
    <>
      <Field label="Path">
        <Select label="Vector path" value={index} change={set}>
          {paths.map((_, i) => (
            <option key={i} value={i}>
              Path {i + 1} of {paths.length}
            </option>
          ))}
        </Select>
      </Field>
      <textarea
        key={index + selected.d}
        className="area mono"
        aria-label="Path commands"
        defaultValue={selected.d}
        title="SVG path data with absolute M, L, Q, C and Z commands"
        disabled={e.actor?.locked}
        onBlur={(ev) => {
          const d = ev.target.value.trim()
          if (d === selected.d) return
          if (!tracePath(d)) {
            e.toast('Use absolute M, L, Q, C and Z commands.')
            ev.target.value = selected.d
            return
          }
          modify({ d })
        }}
      />
      <Field label="Fill">
        <Color
          label="Path fill"
          withText
          value={selected.fill ?? art.color}
          change={(fill) => modify({ fill })}
        />
      </Field>
      <Field label="Gradient">
        <Toggle
          label="Use gradient"
          checked={!!selected.end}
          change={(use) => modify({ end: use ? '#ffc569' : undefined })}
        />
      </Field>
      {selected.end && (
        <Field label="End">
          <Color label="Gradient end" withText value={selected.end} change={(end) => modify({ end })} />
        </Field>
      )}
      <Field label="Outline">
        <Toggle
          label="Use outline"
          checked={!!selected.stroke}
          change={(use) => modify({ stroke: use ? '#17213e' : undefined })}
        />
      </Field>
      {selected.stroke && (
        <>
          <Field label="Stroke">
            <Color
              label="Outline color"
              withText
              value={selected.stroke}
              change={(stroke) => modify({ stroke })}
            />
          </Field>
          <Field label="Width">
            <Scrub
              label="Outline width"
              min={0.1}
              max={500}
              value={selected.line ?? 1}
              change={(line) => modify({ line })}
            />
          </Field>
        </>
      )}
      <div className="row">
        <Button
          icon={Plus}
          disabled={paths.length >= 500 || e.actor?.locked}
          onClick={() => {
            update({ paths: [...paths, { d: 'M10 10 L90 10 90 90 10 90 Z', fill: art.color }] })
            set(paths.length)
          }}
        >
          Add path
        </Button>
        <Button
          icon={Trash2}
          disabled={paths.length < 2 || e.actor?.locked}
          onClick={() => update({ paths: paths.filter((_, i) => i !== index) })}
        >
          Remove
        </Button>
      </div>
    </>
  )
}
function ArtControls() {
  const e = useStudio()
  const a = e.actor!,
    art = a.art!
  const update = (data: Partial<Art>, merge = '') => {
    if (!a.locked) e.modify(({ actor }) => Object.assign(actor.art!, data), merge)
  }
  return (
    <Section title={art.tool + ' layer'}>
      {art.tool === 'Text' && (
        <textarea
          className="area"
          placeholder="Type a label"
          aria-label="Layer text"
          value={art.text ?? ''}
          maxLength={180}
          onChange={(ev) => update({ text: ev.target.value }, 'layer text')}
        />
      )}
      {art.tool === 'Vector' && art.paths?.length ? (
        <VectorControls key={a.id} art={art} update={update} />
      ) : null}
      {art.tool !== 'Image' && art.tool !== 'Vector' && (
        <Field label="Fill">
          <Color
            label="Layer color"
            value={art.color}
            withText
            change={(color) => update({ color }, 'fill')}
          />
        </Field>
      )}
      {art.tool === 'Pen' && (
        <Field label="Stroke">
          <Slider
            label="Line thickness"
            min={0.008}
            max={0.2}
            suffix=""
            step={0.002}
            digits={3}
            value={art.line ?? 0.04}
            change={(line) => update({ line }, 'line')}
          />
        </Field>
      )}
      <Field label="Pivot">
        <div className="row">
          {['X', 'Y'].map((axis, i) => (
            <Scrub
              axis={axis}
              key={axis}
              label={'Pivot ' + axis}
              value={art.pivot[i]}
              change={(v) => {
                const pivot = [...art.pivot] as [number, number]
                pivot[i] = v
                update({ pivot }, axis + 'pivot')
              }}
            />
          ))}
        </div>
      </Field>
      <Field label="Order">
        <div className="row">
          {[-1, 1].map((s, i) => (
            <Button
              key={s}
              icon={i ? MoveUp : MoveDown}
              onClick={() => {
                const pose = e.pose
                pose[2] += 0.09 * s
                e.transform(pose)
              }}
            >
              {i ? 'Front' : 'Back'}
            </Button>
          ))}
        </div>
      </Field>
    </Section>
  )
}
function RigPanel() {
  const e = useStudio()
  useTime()
  const [keep, choose] = useState(true)
  const a = e.actor!,
    joints = e.scene!.joints.filter((j) => j.owner === e.id)
  const part = a.parts?.findIndex((p) => p.name === e.joint?.name) ?? -1
  const k = e.key
  return (
    <>
      <Section
        title="Armature"
        action={
          <Icon
            label="Display bones"
            className="small"
            icon={Bone}
            active={e.showRig}
            onClick={() => e.set({ showRig: !e.showRig })}
          />
        }
      >
        <Field label="Joint">
          <Select label="Selected joint" value={e.selected} change={(id) => e.select(id, 'Rig')}>
            {joints.map((j, i) => (
              <option value={j.id} key={j.id}>
                {i ? j.name : 'Root · ' + a.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="row bone-controls">
          <Icon icon={ChevronLeft} label="Previous joint key" onClick={() => e.jumpKey(-1)} />
          <Button
            className="grow"
            disabled={a.locked}
            icon={k ? DiamondMinus : DiamondPlus}
            onClick={() => e.toggleKey()}
          >
            {k ? 'Remove key' : 'Insert key'}
          </Button>
          <Icon icon={ChevronRight} label="Next joint key" onClick={() => e.jumpKey(1)} />
        </div>
        {part >= 0 && (
          <>
            <Field label="Geometry">
              <Select
                label="Part geometry"
                value={a.parts![part].shape}
                items={shapes}
                disabled={a.locked}
                change={(shape) => e.modify(({ actor }) => (actor.parts![part].shape = shape))}
              />
            </Field>
            <Field label="Behavior">
              <Select
                label="Part behavior"
                value={a.parts![part].behavior}
                items={partBehaviors}
                disabled={a.locked}
                change={(behavior) => e.modify(({ actor }) => (actor.parts![part].behavior = behavior))}
              />
            </Field>
          </>
        )}
      </Section>
      <Transform />
      <Section title="Attachment">
        <Field label="Parent">
          <Select
            label="Attach to joint"
            value={a.parent ?? ''}
            change={(id) => e.attach(id, keep)}
            disabled={a.locked}
          >
            <option value="">World</option>
            {e.p.actors
              .filter((b) => b.kind !== 'world' && canAttach(e.p, a.id, b.id))
              .map((b) => (
                <optgroup key={b.id} label={b.name}>
                  {e
                    .scene!.joints.filter((j) => j.owner === b.id)
                    .map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                </optgroup>
              ))}
          </Select>
        </Field>
        <Field label="Keep offset">
          <Toggle label="Keep world position" checked={keep} change={choose} />
        </Field>
        {e.p.tracks[a.id]?.length > 0 && (
          <small>Reparenting replaces root keys with the current pose. Use Undo to restore them.</small>
        )}
      </Section>
    </>
  )
}
function Visibility() {
  const e = useStudio(),
    a = e.actor!
  return (
    <Section title="Visibility" startOpen={false}>
      <Field label="This shot">
        <Toggle
          label="Visible in this shot"
          checked={!e.current.shot.hidden.includes(a.id)}
          change={(on) =>
            e.modify(({ shot }) => {
              shot.hidden = on ? shot.hidden.filter((id) => id !== a.id) : [...shot.hidden, a.id]
            })
          }
        />
      </Field>
      <Field label="All shots">
        <Toggle
          label="Object enabled"
          checked={!a.hidden}
          change={(on) => e.modify(({ actor }) => (actor.hidden = !on))}
        />
      </Field>
      <Field label="Locked">
        <Toggle
          label="Lock transforms"
          checked={a.locked}
          change={(locked) => e.modify(({ actor }) => (actor.locked = locked))}
        />
      </Field>
    </Section>
  )
}
function ObjectInspector() {
  const e = useStudio(),
    a = e.actor!
  const at = e.scene?.joints.filter((j) => j.owner === a.id).length ?? 1
  const name = e.inspector
  return (
    <>
      <div className="object-summary">
        <Avatar actor={a} />
        <div>
          <TextName
            value={a.name}
            change={(v) => e.modify(({ actor }) => (actor.name = v))}
            label="Object name"
          />
          <small>
            {category(a)}
            {at > 1 ? '  ·  ' + (at - 1) + ' ' + (at === 2 ? 'joint' : 'joints') : ''}
          </small>
        </div>
        <Icon icon={Focus} label="Frame selected object" onClick={e.frame} />
      </div>
      <div className="tabs inspect-tabs">
        {(['Object', 'Rig', 'Material'] as Pane[]).map((id, i) => (
          <button
            key={id}
            className={name === id ? 'current' : ''}
            onClick={() => {
              e.select(id === 'Rig' ? e.selected : e.id, id)
              e.set({ showRig: id === 'Rig', tool: id === 'Rig' ? 'Rig' : 'Select' })
            }}
          >
            {i === 0 ? <Box size={14} /> : i === 1 ? <Bone size={14} /> : <Blend size={14} />}
            {id}
          </button>
        ))}
      </div>
      <div className="scroll props" key={name + e.id}>
        {name === 'Object' && (
          <>
            {a.art && <ArtControls />}
            <Transform />
            <Performance />
            {!a.art && <Materials compact />}
            <Visibility />
          </>
        )}
        {name === 'Rig' && <RigPanel />}
        {name === 'Material' && (a.art ? <ArtControls /> : <Materials />)}
      </div>
    </>
  )
}
function OthersHeader() {
  const e = useStudio()
  return (
    <div className="context-head">
      <Icon icon={ArrowLeft} label="Back to object" onClick={() => e.select(e.id, 'Object')} />
      <b>{e.inspector}</b>
    </div>
  )
}
function Lights() {
  const e = useStudio()
  const [here, setHere] = useState(!!e.current.shot.light)
  const l = here ? { ...e.p.light, ...e.current.shot.light } : e.p.light
  const update = (patch: Partial<Project['light']>, id: string) =>
    e.modify(({ project, shot }) => {
      if (here) shot.light = { ...shot.light, ...patch }
      else Object.assign(project.light, patch)
    }, id)
  return (
    <>
      <Section
        title="Key light"
        action={
          <Icon
            className="small"
            label="Clear scene lighting"
            icon={RotateCcw}
            onClick={() =>
              e.modify(({ shot }) => {
                delete shot.light
              })
            }
          />
        }
      >
        <Field label="Only this shot">
          <Toggle checked={here} change={setHere} label="Lights only for this shot" />
        </Field>
        <Field label="Tint">
          <Color label="Light color" withText value={l.tint} change={(tint) => update({ tint }, 'tint')} />
        </Field>
        <Field label="Azimuth">
          <Slider
            label="Light azimuth"
            value={l.yaw}
            min={-180}
            max={180}
            step={1}
            suffix="°"
            change={(yaw) => update({ yaw }, 'yaw')}
          />
        </Field>
        <Field label="Height">
          <Slider
            label="Light height"
            value={l.elevation}
            min={1}
            max={89}
            step={1}
            suffix="°"
            change={(elevation) => update({ elevation }, 'elevation')}
          />
        </Field>
        <Field label="Intensity">
          <Slider
            label="Light intensity"
            value={l.energy}
            min={0}
            max={2.5}
            change={(energy) => update({ energy }, 'light')}
          />
        </Field>
      </Section>
      <Section title="Environment">
        <Field label="Ambient">
          <Slider
            label="Ambient light"
            value={l.ambient}
            max={2.5}
            change={(ambient) => update({ ambient }, 'ambient')}
          />
        </Field>
        <Field label="Haze">
          <Slider
            label="Atmospheric haze"
            value={l.haze}
            max={2}
            change={(haze) => update({ haze }, 'haze')}
          />
        </Field>
        <Field label="Lens blur">
          <Slider
            label="Depth of field"
            value={l.focus}
            max={2}
            change={(focus) => update({ focus }, 'focus')}
          />
        </Field>
      </Section>
    </>
  )
}
export function SceneOptions() {
  const e = useStudio(),
    p = e.p
  const [here, setHere] = useState(!!e.current.shot.look || activeSet(p, e.current.shot) !== p.set)
  return (
    <Section title="Art direction">
      <Field label="Only this shot">
        <Toggle label="Art direction only for this shot" checked={here} change={setHere} />
      </Field>
      <Field label="Set">
        <Select
          label="Setting"
          value={here ? activeSet(p, e.current.shot) : p.set}
          items={sets}
          change={(v) =>
            e.edit((p) => {
              if (here) return setBackground(p, e.current.index, v)
              p.set = v
              const a = p.actors.find((a) => a.kind === 'world')
              if (a) a.name = v
            })
          }
        />
      </Field>
      <Field label="Style">
        <Select
          label="Visual style"
          value={here ? (e.current.shot.look ?? p.look) : p.look}
          items={looks}
          change={(v) =>
            e.modify(({ shot, project }) => {
              if (here) shot.look = v
              else project.look = v
            })
          }
        />
      </Field>
      <Field label="Seed">
        <Scrub
          label="Scenery seed"
          min={0}
          max={4294967295}
          value={p.seed}
          step={1}
          digits={0}
          change={(v) => e.edit((p) => (p.seed = Math.round(v)), 'seed')}
        />
      </Field>
    </Section>
  )
}
function CameraProperties() {
  const e = useStudio(),
    s = e.current.shot
  const [which, choose] = useState<'from' | 'to'>('from')
  const set = (i: number, v: number) =>
    e.modify(
      ({ shot }) => {
        shot[which] = [...shot[which]]
        shot[which][i] = v
      },
      'cam' + i + which,
    )
  return (
    <>
      <Section title="Shot camera">
        <Field label="Shot">
          <TextName
            label="Shot name"
            value={s.name}
            change={(v) => e.modify(({ shot }) => (shot.name = v))}
          />
        </Field>
        <Field label="Projection">
          <Select
            label="Shot mode"
            value={s.mode ?? '3D'}
            items={['3D', '2D'] as const}
            change={(v) => e.modify(({ shot }) => (shot.mode = v))}
          />
        </Field>
        <Field label="Easing">
          <Select
            label="Camera easing"
            value={s.ease}
            items={easings}
            change={(v) => e.modify(({ shot }) => (shot.ease = v))}
          />
        </Field>
        <Button className="wide" icon={Camera} onClick={e.toggleView}>
          {e.cameraView ? 'Leave camera view' : 'Preview camera'}
        </Button>
      </Section>
      <Section title="Record viewport">
        <div className="row">
          <Button className="grow" onClick={() => e.recordCamera('from')}>
            Set start
          </Button>
          <Button className="grow" onClick={() => e.recordCamera('to')}>
            Set end
          </Button>
        </div>
        <Button className="wide" icon={Focus} onClick={() => e.recordCamera('both')}>
          Hold this view
        </Button>
      </Section>
      <Section title="Lens and framing">
        <div className="segmented wide">
          {(['from', 'to'] as const).map((p, i) => (
            <button
              key={p}
              aria-pressed={which === p}
              onClick={() => {
                choose(p)
                e.set({ cameraView: false, camera: [...s[p]] })
              }}
            >
              {i ? 'End' : 'Start'}
            </button>
          ))}
        </div>
        {['Target X', 'Target Y', 'Target Z', 'Yaw', 'Pitch', 'Distance', 'Field of view', 'Roll'].map(
          (label, i) => (
            <Field label={label} key={i}>
              <Scrub
                label={label}
                value={s[which][i]}
                change={(v) => {
                  set(i, v)
                  e.set({ cameraView: false, camera: [...e.current.shot[which]] })
                }}
                min={i === 5 ? 0.12 : i === 6 ? 8 : i === 4 ? -89 : -10000}
                max={i === 5 ? 200 : i === 6 ? 110 : i === 4 ? 89 : 10000}
                step={i < 3 || i === 5 ? 0.01 : 0.5}
              />
            </Field>
          ),
        )}
      </Section>
    </>
  )
}
export function AudioOptions() {
  const e = useStudio(),
    a = e.p.audio
  const update = (patch: Partial<Project['audio']>, key = '') =>
    e.edit((p) => Object.assign(p.audio, patch), key)
  return (
    <>
      <Section
        title="Narration"
        action={
          e.recording ? (
            <Spinner size={14} />
          ) : (
            <Icon
              label="Rebuild soundtrack"
              className="small"
              icon={RefreshCw}
              onClick={() => e.queueSound()}
            />
          )
        }
      >
        <Field label="Model">
          <Select
            label="Speech model"
            value={a.engine}
            change={(engine) =>
              e.edit((p) => {
                p.audio.engine = engine
                p.audio.voice = 'auto'
              })
            }
          >
            <option value="auto">
              Auto · {e.status?.neutts ? 'NeuTTS' : e.status?.kokoro ? 'Kokoro' : 'No narration'}
            </option>
            <option value="neutts" disabled={!e.status?.neutts}>
              NeuTTS Mini 1
            </option>
            <option value="kokoro" disabled={!e.status?.kokoro}>
              Kokoro
            </option>
            <option value="silent">No narration</option>
          </Select>
        </Field>
        <Field label="Voice">
          <VoiceSelect
            label="Project voice"
            engine={a.engine}
            value={a.voice}
            change={(voice) => update({ voice })}
          />
        </Field>
        <Field label="Pace">
          <Slider
            label="Speech pace"
            min={0.55}
            max={2}
            step={0.05}
            value={a.rate}
            suffix="×"
            digits={2}
            change={(rate) => update({ rate }, 'pace')}
          />
        </Field>
        <Field label="Voice gain">
          <Slider label="Voice volume" max={1.5} value={a.gain} change={(gain) => update({ gain }, 'gain')} />
        </Field>
        <Button
          className="wide"
          icon={Speech}
          onClick={() => e.set({ workspace: 'Script', mobile: undefined })}
        >
          Edit script and speakers
        </Button>
        {e.soundError && <Notice error>{e.soundError}</Notice>}
        {!!e.sound?.notes.length && <Notice>{e.sound.notes.join(' ')}</Notice>}
      </Section>
      <Section title="Music and effects">
        <Field label="Score">
          <Select
            label="Soundtrack score"
            value={a.score}
            items={scores}
            change={(score) => update({ score })}
          />
        </Field>
        <Field label="Music">
          <Slider
            label="Music volume"
            value={a.music}
            max={1.5}
            change={(music) => update({ music }, 'music')}
          />
        </Field>
        <Field label="Effects">
          <Slider
            label="Effects volume"
            value={a.effects}
            max={1.5}
            change={(effects) => update({ effects }, 'effects')}
          />
        </Field>
      </Section>
    </>
  )
}
export function Captions() {
  const e = useStudio(),
    c = e.p.captions
  const update = (patch: Partial<Project['captions']>, key = '') =>
    e.edit((p) => Object.assign(p.captions, patch), key)
  return (
    <Section
      title="Captions"
      action={<Toggle label="Show captions" checked={c.enabled} change={(enabled) => update({ enabled })} />}
    >
      <Field label="Style">
        <Select
          label="Caption style"
          value={c.mode}
          items={['Classic', 'Highlight', 'Clean'] as const}
          change={(mode) => update({ mode })}
        />
      </Field>
      <Field label="Accent">
        <Color
          label="Caption color"
          withText
          value={c.accent}
          change={(accent) => update({ accent }, 'capColor')}
        />
      </Field>
      <Field label="Size">
        <Slider
          label="Caption size"
          min={0.45}
          max={2.1}
          value={c.size}
          change={(size) => update({ size }, 'capSize')}
        />
      </Field>
      <Field label="Position">
        <Slider
          label="Caption vertical position"
          min={0.1}
          max={0.92}
          value={c.position}
          change={(position) => update({ position }, 'capPosition')}
        />
      </Field>
      <Button icon={Camera} className="wide" onClick={() => e.set({ cameraView: true })}>
        Preview in camera
      </Button>
    </Section>
  )
}
function InspectorMenu() {
  const e = useStudio(),
    a = e.actor!
  return (
    <Menu align="right" button={<Icon icon={Ellipsis} label="Object options" />}>
      {(close) => {
        const action = (fn: () => void) => () => {
          close()
          fn()
        }
        return (
          <>
            <MenuItem
              icon={Copy}
              onClick={action(e.duplicate)}
              disabled={a.kind === 'world'}
              shortcut="Ctrl D"
            >
              Duplicate
            </MenuItem>
            <MenuItem
              icon={Clipboard}
              onClick={action(() => {
                e.copied = e.pose
                e.toast('Pose copied')
              })}
            >
              Copy pose
            </MenuItem>
            <MenuItem
              icon={ClipboardPaste}
              onClick={action(() => e.transform(e.copied!))}
              disabled={!e.copied || a.locked}
            >
              Paste pose
            </MenuItem>
            <MenuItem
              icon={a.locked ? Unlock : LockKeyhole}
              onClick={action(() => e.modify(({ actor }) => (actor.locked = !actor.locked)))}
            >
              {a.locked ? 'Unlock' : 'Lock'}
            </MenuItem>
            <hr />
            <MenuItem
              icon={Trash2}
              onClick={action(e.remove)}
              danger
              disabled={a.locked || a.kind === 'world'}
              shortcut="Del"
            >
              Delete
            </MenuItem>
          </>
        )
      }}
    </Menu>
  )
}
export function ViewOptions() {
  const e = useStudio()
  return (
    <Section title="Viewport">
      <Field label="Depth of field">
        <Toggle label="Preview lens effects" checked={e.quality} change={(quality) => e.set({ quality })} />
      </Field>
      <Field label="Detail">
        <Select
          label="Preview resolution"
          value={e.resolution}
          change={(resolution) => e.set({ resolution })}
        >
          <option value={0.67}>Draft</option>
          <option value={1}>Native</option>
          <option value={1.25}>High</option>
          <option value={1.75}>Ultra</option>
        </Select>
      </Field>
      <Field label="Grid">
        <Toggle
          label="Viewport grid"
          checked={e.grid}
          change={(grid) => e.set({ grid, cameraView: false })}
        />
      </Field>
      <Field label="Rig overlay">
        <Toggle
          label="Rig overlay"
          checked={e.showRig}
          change={(showRig) => e.set({ showRig, tool: 'Select' })}
        />
      </Field>
      <Field label="Safe areas">
        <Toggle label="Camera safe areas" checked={e.guides} change={(guides) => e.set({ guides })} />
      </Field>
      <Field label="Snapping">
        <Toggle label="Transform snapping" checked={e.snapGrid} change={(snapGrid) => e.set({ snapGrid })} />
      </Field>
      <Field label="Auto key">
        <Toggle
          label="Automatically key edits"
          checked={e.autoKey}
          change={(autoKey) => e.set({ autoKey })}
        />
      </Field>
    </Section>
  )
}
function DirectControls() {
  const e = useStudio()
  return (
    <div className="control-bank">
      {(
        [
          ['Object', Box],
          ['Scene', Layers3],
          ['Lights', SunMedium],
          ['Camera', Camera],
          ['Sound', AudioLines],
          ['Captions', CaptionGlyph],
          ['Viewport', MonitorPlay],
          ['Output', FileOutput],
        ] as const
      ).map(([id, IconType]) => (
        <Icon
          icon={IconType}
          key={id}
          label={id + ' controls'}
          size={15}
          active={e.inspector === id}
          onClick={() => e.set({ inspector: id })}
        />
      ))}
    </div>
  )
}
export function Inspector() {
  const e = useStudio(),
    a = e.actor
  const special = !['Object', 'Material', 'Rig'].includes(e.inspector)
  return (
    <aside className={'sidebar right-panel ' + (e.mobile === 'properties' ? 'shown' : '')}>
      <div className="bar inspector-title">
        <SlidersHorizontal size={15} />
        <b>Inspector</b>
        <span className="grow" />
        <Icon
          icon={PanelTop}
          label="Toggle quick controls"
          active={e.quick}
          onClick={() => e.set({ quick: !e.quick })}
        />
        {a && !special && <InspectorMenu />}
        <Icon
          icon={X}
          label="Close inspector"
          className="mobile"
          onClick={() => e.set({ mobile: undefined })}
        />
      </div>
      {e.quick && <DirectControls />}
      {!special && a && <ObjectInspector />}
      {special && (
        <>
          <OthersHeader />
          <div className="scroll props" key={e.inspector}>
            {e.inspector === 'Output' ? (
              <Section title="Video">
                <ExportOptions />
                <Button className="primary" icon={FileOutput} onClick={() => e.runTask('render')}>
                  Export MP4
                </Button>
                <Button icon={Bone} onClick={() => e.runTask('glb')}>
                  Export rig
                </Button>
              </Section>
            ) : e.inspector === 'Viewport' ? (
              <ViewOptions />
            ) : e.inspector === 'Camera' ? (
              <CameraProperties />
            ) : e.inspector === 'Lights' ? (
              <Lights />
            ) : e.inspector === 'Sound' ? (
              <AudioOptions />
            ) : e.inspector === 'Captions' ? (
              <Captions />
            ) : (
              <>
                <SceneOptions />
                <Lights />
                {a?.kind === 'world' && (
                  <>
                    <Materials />
                    <Visibility />
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </aside>
  )
}
