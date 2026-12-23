import { useState, useEffect, useRef, type CSSProperties } from 'react'
import { useStudio, useTime } from './session'
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Box,
  Camera,
  Captions,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock3,
  Copy,
  Ellipsis,
  Frame,
  GalleryHorizontalEnd,
  Layers2,
  LayoutGrid,
  Maximize,
  Minimize,
  MoveLeft,
  MoveRight,
  Pause,
  Play,
  Plus,
  Settings2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  WandSparkles,
} from 'lucide-react'
import { pad } from '../core/types'
import { Icon, Button, Divider, Select, Menu, MenuItem, Scrub, VoiceSelect, TextName } from './controls'
import { Avatar } from './Library'
import { chooseVoice, voices } from '../core/sound'
import { arrange } from '../core/edit'
import { type Brief } from '../core/director'

const clock = (t: number) => pad(Math.floor((t + 1e-5) / 60)) + ':' + pad(Math.floor(t + 1e-5) % 60)
const secondsLabel = (v: number) => +v.toFixed(1) + 's'
function Progress() {
  const e = useStudio(),
    time = useTime()
  return (
    <>
      <input
        type="range"
        aria-label="Video playhead"
        className="progress-bar"
        style={{ '--filled': (time / e.duration) * 100 + '%' } as CSSProperties}
        value={time}
        min={0}
        max={e.duration}
        step={1 / e.p.fps}
        onChange={(ev) => e.seek(+ev.target.value)}
      />
      <span className="stage-time">
        {clock(time)} <span>/</span> {clock(e.duration)}
      </span>
    </>
  )
}
export function PreviewChrome() {
  const e = useStudio()
  const { index, shot } = e.current
  return (
    <>
      <div className="preview-header">
        <button
          className="preview-tag"
          onClick={() => e.set({ inspector: 'Camera', board: false })}
          title="Edit shot camera"
        >
          <span className="live-dot" />
          {'Scene ' + pad(index + 1)} <i /> {shot.name}
        </button>
        <div className="grow" />
        <button
          className={'preview-tag ratio ' + (e.cameraView ? 'enabled' : '')}
          onClick={e.toggleView}
          title="Toggle full scene and export framing"
        >
          <Frame size={15} />
          {e.cameraView ? 'Full scene' : e.p.ratio + ' preview'}
        </button>
      </div>
      <div className="preview-player">
        <div className="transport">
          <button aria-label={e.playback ? 'Pause' : 'Play'} className="big-play" onClick={() => e.play()}>
            {e.playback ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <Icon icon={SkipBack} size={17} label="Previous scene" onClick={() => e.jump(index - 1)} />
          <Icon icon={SkipForward} size={17} label="Next scene" onClick={() => e.jump(index + 1)} />
          <Progress />
          <span className="grow" />
          <Icon
            icon={e.muted ? VolumeX : Volume2}
            label={e.muted ? 'Unmute' : 'Mute'}
            size={18}
            onClick={e.mute}
          />
          <Icon
            icon={Captions}
            label="Toggle captions"
            active={e.p.captions.enabled}
            size={20}
            onClick={() => {
              e.edit((p) => (p.captions.enabled = !p.captions.enabled))
              if (!e.playback && e.p.captions.enabled) e.set({ cameraView: true })
            }}
          />
          <button
            className="speed-switch"
            title="Playback speed"
            onClick={() =>
              e.rate(({ 1: 1.25, 1.25: 1.5, 1.5: 2, 2: 0.5 } as Record<number, number>)[e.speed] ?? 1)
            }
          >
            {e.speed}×
          </button>
          <Icon
            icon={e.maximize ? Minimize : Maximize}
            label={e.maximize ? 'Restore layout' : 'Full screen preview'}
            size={17}
            onClick={() => e.set({ maximize: !e.maximize })}
          />
        </div>
      </div>
    </>
  )
}
export function ShotMenu({ index, above = false }: { index: number; above?: boolean }) {
  const e = useStudio()
  return (
    <Menu align="right" above={above} button={<Icon icon={Ellipsis} label="Scene options" />}>
      {(close) => {
        const action = (fn: () => void) => () => {
          close()
          fn()
        }
        return (
          <>
            <MenuItem icon={Camera} onClick={action(() => e.inspect(undefined, 'Camera'))}>
              Edit camera
            </MenuItem>
            <MenuItem icon={Plus} onClick={action(() => e.shotEdit('add', index))}>
              Insert scene
            </MenuItem>
            <MenuItem icon={Copy} onClick={action(() => e.shotEdit('duplicate', index))}>
              Duplicate scene
            </MenuItem>
            <MenuItem icon={MoveLeft} disabled={index <= 0} onClick={action(() => e.shotEdit('left', index))}>
              Move left
            </MenuItem>
            <MenuItem
              icon={MoveRight}
              disabled={index >= e.p.shots.length - 1}
              onClick={action(() => e.shotEdit('right', index))}
            >
              Move right
            </MenuItem>
            <hr />
            <MenuItem
              icon={Trash2}
              danger
              disabled={e.p.shots.length < 2}
              onClick={action(() => e.shotEdit('delete', index))}
            >
              Delete scene
            </MenuItem>
          </>
        )
      }}
    </Menu>
  )
}
export function SceneCards() {
  const e = useStudio(),
    ref = useRef<HTMLDivElement>(null)
  const current = e.current.index
  const [grid, toggle] = useState(false)
  const [target, set] = useState(-1)
  const [scroll, limits] = useState([false, true])
  useEffect(() => {
    const el = ref.current!
    const button = el.children[current] as HTMLElement
    if (!grid && button) {
      const left = button.offsetLeft,
        right = left + button.clientWidth
      if (left - 3 < el.scrollLeft || right + 3 > el.scrollLeft + el.clientWidth)
        el.scrollTo({ left: Math.max(0, left - el.clientWidth * 0.25), behavior: 'smooth' })
    }
  }, [current, grid])
  useEffect(() => {
    const el = ref.current!
    const update = () => limits([el.scrollLeft > 0, el.scrollLeft < el.scrollWidth - el.clientWidth - 2])
    const wheel = (ev: WheelEvent) => {
      if (grid || Math.abs(ev.deltaY) < Math.abs(ev.deltaX)) return
      ev.preventDefault()
      el.scrollLeft += ev.deltaY
    }
    const r = new ResizeObserver(update)
    r.observe(el)
    update()
    el.addEventListener('scroll', update)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      r.disconnect()
      el.removeEventListener('scroll', update)
      el.removeEventListener('wheel', wheel)
    }
  }, [grid, e.p.shots.length])
  const move = (direction: number) =>
    ref.current!.scrollBy({ left: direction * (ref.current!.clientWidth * 0.72), behavior: 'smooth' })
  return (
    <section className={'scene-deck ' + (grid ? 'as-grid' : '')}>
      <div className="deck-title">
        <h2>Scenes</h2>
        <span className="deck-count">{e.p.shots.length}</span>
        <button className="add-scene" onClick={() => e.shotEdit('add')}>
          <Plus size={14} />
          Add scene
        </button>
        <div className="grow" />
        <Icon
          icon={grid ? GalleryHorizontalEnd : LayoutGrid}
          size={16}
          label={grid ? 'Show filmstrip' : 'View all scenes'}
          active={grid}
          onClick={() => toggle(!grid)}
        />
        {!grid && (
          <>
            <Divider />
            <Icon
              icon={ChevronLeft}
              size={17}
              label="Scroll scenes left"
              disabled={!scroll[0]}
              onClick={() => move(-1)}
            />
            <Icon
              icon={ChevronRight}
              size={17}
              label="Scroll scenes right"
              disabled={!scroll[1]}
              onClick={() => move(1)}
            />
          </>
        )}
      </div>
      <div className="cards" ref={ref}>
        {e.p.shots.map((s, i) => (
          <button
            key={s.id}
            className={'scene-card ' + (current === i ? 'active ' : '') + (target === i ? 'drop' : '')}
            onClick={() => {
              e.jump(i)
              if (grid) toggle(false)
            }}
            draggable
            aria-label={'Scene ' + (i + 1) + ' ' + s.name}
            aria-current={i === current}
            onDragStart={(ev) => {
              ev.dataTransfer.effectAllowed = 'move'
              ev.dataTransfer.setData('application/x-blood-shot', s.id)
            }}
            onDragOver={(ev) => {
              ev.preventDefault()
              if (target !== i) set(i)
            }}
            onDragEnd={() => set(-1)}
            onDrop={(ev) => {
              ev.preventDefault()
              set(-1)
              const source = ev.dataTransfer.getData('application/x-blood-shot')
              if (source === s.id || !e.p.shots.some((x) => x.id === source)) return
              e.edit((p) => {
                const a = p.shots.find((s) => s.id === source)!
                const order = p.shots.filter((s) => s !== a)
                order.splice(i, 0, a)
                arrange(p, order)
              })
              e.jump(i)
            }}
          >
            <div className="card-frame">
              {e.frames[i] ? <img src={e.frames[i]} alt="" /> : <Clapperboard size={22} />}
              <span className="card-number">{pad(i + 1)}</span>
              <span className="card-duration">{secondsLabel(s.seconds)}</span>
            </div>
            <div className="card-title">
              <span>{s.name}</span>
              {s.mode === '2D' && <small>2D</small>}
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}
const ideas = [
  'A tiny robot and a honeybee grow the first sunflower on the Moon.',
  'Explain how the Moon stays in orbit around Earth.',
  'A curious cat follows a glowing butterfly through a moonlit forest.',
  'A lost astronaut follows a comet home.',
]
function Prompt() {
  const e = useStudio()
  const create = e.prompting === 'New short'
  const b = e.brief
  const set = (patch: Partial<Brief>) => e.set({ brief: { ...b, ...patch } })
  const prompt = create ? b.prompt : e.revisionPrompt
  const type = (prompt: string) => (create ? set({ prompt }) : e.set({ revisionPrompt: prompt }))
  const send = () => {
    if (!prompt.trim()) {
      if (create) e.modal('Generate')
      else {
        e.toast('Describe what should change in this scene.')
        document.getElementById('director-prompt')?.focus()
      }
    } else void e.runTask(create ? 'generate' : 'revise')
  }
  const [example, suggest] = useState(0)
  return (
    <div className="board-prompt">
      <div className="director-title">
        <div className="spark-mark">
          <Sparkles size={18} />
        </div>
        <h2>AI Director</h2>
        <div className="grow" />
        <button
          className="status-link"
          title="Inspect local models and agent access"
          onClick={() => e.modal('Agents')}
        >
          <i className={e.status?.writer ? 'online' : ''} />
          {e.status?.writer ? 'Local' : 'Setup'}
        </button>
      </div>
      <div className="prompt-switch">
        {(['New short', 'Edit scene'] as const).map((x) => (
          <button key={x} aria-pressed={x === e.prompting} onClick={() => e.set({ prompting: x })}>
            {x}
          </button>
        ))}
      </div>
      <div className="board-composer">
        <textarea
          id="director-prompt"
          aria-label="Director prompt"
          placeholder={
            create ? 'Describe the short you want to create…' : 'What should change in this scene?'
          }
          maxLength={create ? 4200 : 850}
          value={prompt}
          onChange={(ev) => type(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) {
              ev.preventDefault()
              send()
            }
          }}
        />
        <div className="composer-tools">
          {create ? (
            <>
              <Select
                icon={b.medium === '2D' ? Layers2 : Box}
                label="Short medium"
                value={b.medium}
                items={['3D', '2D', 'Mixed'] as const}
                change={(medium) => set({ medium })}
              />
              <Select
                icon={Timer}
                label="Short length"
                value={b.seconds}
                change={(seconds) => set({ seconds })}
              >
                {[...new Set([15, 30, 60, 90, 120, 180, b.seconds])].map((s) => (
                  <option value={s} key={s}>
                    {s}s
                  </option>
                ))}
              </Select>
              <Select
                label="Short ratio"
                value={b.ratio}
                items={['9:16', '16:9', '4:5', '1:1'] as const}
                change={(ratio) => set({ ratio })}
              />
              <span className="grow" />
              <Icon
                icon={SlidersHorizontal}
                label="Generation settings"
                onClick={() => e.modal('Generate')}
              />
            </>
          ) : (
            <>
              <span className="scene-scope">
                <Clapperboard size={14} />
                Scene {pad(e.current.index + 1)}
              </span>
              <div className="grow" />
              <button
                className="link-btn"
                onClick={() => type('Make it a 2D scene with a slow camera push and warmer lighting.')}
              >
                Try an edit <WandSparkles size={12} />
              </button>
            </>
          )}
        </div>
      </div>
      <Button className="primary generate-wide" icon={Sparkles} onClick={send}>
        {create ? 'Generate short' : 'Update scene'}
        <span aria-hidden="true" className="shortcut">
          Ctrl ↵
        </span>
      </Button>
      {create && !prompt && (
        <button
          className="inspire"
          onClick={() => {
            type(ideas[example % ideas.length])
            suggest(example + 1)
          }}
        >
          <WandSparkles size={13} />
          Try a sample prompt
        </button>
      )}
    </div>
  )
}

function DirectorCast() {
  const e = useStudio(),
    s = e.current.shot
  const list = e.p.actors.filter((a) => !s.hidden.includes(a.id) && !a.hidden && a.kind !== 'world')
  return (
    <div className="cast-section">
      <div className="row">
        <h3>Cast & props</h3>
        <span className="grow" />
        <Icon
          icon={Plus}
          label="Add a character or prop"
          onClick={() => {
            e.set({ onlyHere: true })
            e.modal('Add')
          }}
        />
      </div>
      <div className="cast-avatars">
        {list.slice(0, 5).map((a) => (
          <button key={a.id} title={'Edit ' + a.name} onClick={() => e.inspect(a.id, 'Object')}>
            <Avatar actor={a} />
            <span>
              {a.id === 'silas'
                ? 'Silas'
                : a.kind === 'fence'
                  ? 'Fence'
                  : a.kind === 'apple'
                    ? 'Apple'
                    : a.kind === 'appleTree'
                      ? 'Tree'
                      : a.name}
            </span>
          </button>
        ))}
        {list.length > 5 && (
          <button title="All objects" onClick={() => e.switchWorkspace(false)}>
            <div className="avatar">+{list.length - 5}</div>
            <span>More</span>
          </button>
        )}
        {!list.length && (
          <button className="add-model" onClick={() => e.modal('Add')}>
            <Plus size={16} />
            Add an object
          </button>
        )}
      </div>
    </div>
  )
}
function SceneDetails() {
  const e = useStudio(),
    { index, shot: s } = e.current
  const voice = chooseVoice(e.p, e.voice, s.voice)
  const [name, desc] = voices[voice]
  const [open, show] = useState(false)
  const playLine = () => {
    if (e.playback) {
      e.play(false)
      return
    }
    e.jump(index)
    e.play()
    const id = s.id
    const unsubscribe = e.onClock(() => {
      if (!e.playback) {
        unsubscribe()
        return
      }
      if (e.current.shot.id !== id) {
        unsubscribe()
        e.play(false)
        e.jump(index)
      }
    })
  }
  return (
    <section className="scene-details">
      <div className="details-top row">
        <span className="detail-number">Scene {pad(index + 1)}</span>
        <span className="grow" />
        <Icon
          icon={ChevronLeft}
          label="Previous details"
          size={16}
          disabled={!index}
          onClick={() => e.jump(index - 1)}
        />
        <Icon
          icon={ChevronRight}
          label="Next details"
          size={16}
          disabled={index === e.p.shots.length - 1}
          onClick={() => e.jump(index + 1)}
        />
        <Divider />
        <ShotMenu index={index} />
      </div>
      <div className="detail-title">
        <TextName label="Scene name" value={s.name} change={(v) => e.modify(({ shot }) => (shot.name = v))} />
        <Clock3 size={13} />
        <Scrub
          label="Scene duration"
          value={s.seconds}
          min={0.2}
          max={180}
          step={0.1}
          digits={1}
          suffix="s"
          change={(v) => e.resizeShot(v)}
        />
      </div>
      <div className="narration-label">
        <h3>Narration</h3>
        <span className="grow" />
        <button
          className="link-btn"
          onClick={() => {
            e.switchWorkspace(false)
            e.set({ workspace: 'Script' })
          }}
        >
          Full script <ArrowUpRight size={13} />
        </button>
      </div>
      <textarea
        aria-label="Scene narration"
        maxLength={1000}
        value={s.text}
        placeholder="Type narration for this scene…"
        onChange={(ev) => e.modify(({ shot }) => (shot.text = ev.target.value), 'voice' + s.id)}
      />
      <div className={'speaker ' + (open ? 'opened' : '')}>
        <button className="voice-selector" aria-label="Change voice" onClick={() => show(!open)}>
          <span className="voice-icon">
            <AudioLines size={19} />
          </span>
          <div>
            <b>{e.voice === 'silent' ? 'No narration' : name}</b>
            <small>{e.voice === 'silent' ? 'Select a voice model' : desc}</small>
          </div>
          <ChevronDown size={15} />
        </button>
        <Icon
          className="voice-play"
          label={e.playback ? 'Stop scene' : 'Play this scene'}
          icon={e.playback ? Pause : Play}
          size={13}
          disabled={e.recording}
          onClick={playLine}
        />
      </div>
      {open && (
        <div className="speaker-controls">
          <VoiceSelect
            engine={e.p.audio.engine}
            label="Scene voice"
            value={s.voice ?? ''}
            inherit
            change={(v) => e.modify(({ shot }) => (shot.voice = v || undefined))}
          />
          <Icon icon={Settings2} label="Audio settings" onClick={() => e.inspect(undefined, 'Sound')} />
        </div>
      )}
      {e.soundError && (
        <button className="voice-error" onClick={() => e.inspect(undefined, 'Sound')}>
          Audio setup required <ArrowRight size={13} />
        </button>
      )}
      <DirectorCast />
    </section>
  )
}
export function DirectorPanel() {
  return (
    <aside className="director-sidebar scroll">
      <Prompt />
      <SceneDetails />
    </aside>
  )
}
