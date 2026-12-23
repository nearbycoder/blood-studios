import {
  useEffect,
  useRef,
  useState,
  memo,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
} from 'react'
import {
  Film,
  Clapperboard,
  Camera,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Play,
  Pause,
  Repeat,
  VolumeX,
  Volume2,
  ZoomIn,
  ZoomOut,
  Plus,
  ChevronLeft,
  ChevronRight,
  Diamond,
  DiamondPlus,
  DiamondMinus,
  EyeOff,
  Lock,
  LockOpen,
  Eye,
  Captions,
  Scissors,
  AudioLines,
  Clock3,
  FileText,
  Settings2,
  Maximize2,
  Circle,
} from 'lucide-react'
import { timecode, pad, clamp, total, shotStart, snap } from '../core/types'
import { removeKey, putKey, frameKey } from '../core/edit'
import { useStudio, useTime } from './session'
import { Button, Icon, Select, VoiceSelect, Divider, TextName, Scrub, Spinner } from './controls'
import { ShotMenu } from './Storyboard'
import { KindIcon } from './Library'
const percent = (v: number) => 100 * v + '%'

function Timecode() {
  const e = useStudio(),
    t = useTime()
  return (
    <button className="timecode mono" title="Return to start" onClick={() => e.seek(0)}>
      {timecode(t, e.p.fps)}
      <span>/</span>
      <span>{timecode(e.duration, e.p.fps)}</span>
    </button>
  )
}
function Playback() {
  const e = useStudio(),
    { fps } = e.p
  return (
    <div className="timeline-transport">
      <Icon icon={SkipBack} label="Go to start" size={15} onClick={() => e.seek(0)} />
      <Icon icon={StepBack} label="Previous frame" size={16} onClick={() => e.seek(e.time - 1 / fps)} />
      <Icon
        icon={e.playback ? Pause : Play}
        label={e.playback ? 'Pause' : 'Play'}
        className="play-key"
        size={15}
        onClick={() => e.play()}
      />
      <Icon icon={StepForward} label="Next frame" size={16} onClick={() => e.seek(e.time + 1 / fps)} />
      <Icon icon={SkipForward} label="Go to end" size={15} onClick={() => e.seek(e.duration)} />
      <Icon icon={Repeat} label="Loop" active={e.loop} onClick={() => e.set({ loop: !e.loop })} />
      <Select label="Playback speed" className="bare playback-speed" value={e.speed} change={e.rate}>
        {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((v) => (
          <option key={v} value={v}>
            {v}×
          </option>
        ))}
      </Select>
    </div>
  )
}
function TimelineTools() {
  const e = useStudio()
  return (
    <div className="timeline-top">
      <div className="timeline-left">
        <div className="tabs">
          <button
            className={e.workspace === 'Timeline' ? 'current' : ''}
            onClick={() => e.set({ workspace: 'Timeline' })}
          >
            <Film size={15} />
            Timeline
          </button>
          <button
            className={e.workspace === 'Script' ? 'current' : ''}
            onClick={() => e.set({ workspace: 'Script' })}
          >
            <FileText size={15} />
            Script
          </button>
        </div>
        <Divider />
        <Icon icon={Scissors} label="Split shot (K)" onClick={e.cut} />
        <Icon icon={Plus} label="Insert shot" onClick={() => e.shotEdit('add')} />
        <ShotMenu index={e.current.index} above />
        <Divider />
        <Timecode />
      </div>
      <Playback />
      <div className="timeline-right">
        <Icon
          icon={Captions}
          size={18}
          label="Caption settings"
          active={e.inspector === 'Captions'}
          onClick={() => e.set({ inspector: 'Captions' })}
        />
        <Icon icon={e.muted ? VolumeX : Volume2} label={e.muted ? 'Unmute' : 'Mute'} onClick={e.mute} />
        <Divider />
        <button
          className={'auto-key ' + (e.autoKey ? 'enabled' : '')}
          title="Key edited properties automatically"
          aria-pressed={e.autoKey}
          onClick={() => e.set({ autoKey: !e.autoKey })}
        >
          <Circle size={10} />
          <span>Auto key</span>
        </button>
        <Divider />
        <div className="timeline-zoom">
          <Icon
            icon={ZoomOut}
            label="Zoom timeline out"
            size={15}
            disabled={e.zoom === 1}
            onClick={() => e.set({ zoom: Math.max(1, e.zoom / 1.55) })}
          />
          <input
            type="range"
            aria-label="Timeline zoom"
            min={1}
            max={10}
            step={0.1}
            value={e.zoom}
            onChange={(ev) => e.set({ zoom: +ev.target.value })}
            style={{ '--filled': percent((e.zoom - 1) / 9) } as CSSProperties}
          />
          <Icon
            icon={ZoomIn}
            label="Zoom timeline in"
            size={15}
            onClick={() => e.set({ zoom: Math.min(10, e.zoom * 1.55) })}
          />
          <Icon icon={Maximize2} label="Fit timeline" size={14} onClick={() => e.set({ zoom: 1 })} />
        </div>
      </div>
    </div>
  )
}
function Ruler({ width }: { width: number }) {
  const e = useStudio()
  const sec = e.duration
  const step = [0.25, 0.5, 1, 2, 3, 5, 10, 15, 20, 30, 60, 120].find((k) => (width * k) / sec > 58) ?? 120
  const n = Math.floor(sec / step)
  return (
    <div className="ruler" style={{ '--step': percent(step / sec / 5) } as CSSProperties}>
      {Array.from({ length: n + 1 }, (_, i) => (
        <span key={i} style={{ left: percent((i * step) / sec) }}>
          {step < 1 ? timecode(i * step, e.p.fps) : timecode(i * step, e.p.fps, false)}
        </span>
      ))}
    </div>
  )
}

const Waveform = memo(function Waveform({ width, peaks }: { width: number; peaks: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const paint = () => {
      const w = Math.min(15000, Math.max(width, 1)),
        h = canvas.clientHeight
      if (h < 1) return
      canvas.width = w * 2
      canvas.height = h * 2
      ctx.scale(2, 2)
      ctx.fillStyle = '#66d0bc'
      const bars = Math.max(1, Math.floor(w / 2))
      for (let i = 0; i < bars; i++) {
        const offset = Math.floor((i / bars) * peaks.length),
          end = Math.ceil(((i + 1) / bars) * peaks.length)
        let peak = 0
        for (let j = offset; j < end; j++) peak = Math.max(peak, peaks[j] ?? 0)
        const size = Math.max(1, Math.min(h - 2, peak * h * 0.93))
        ctx.fillRect(i * 2, (h - size) / 2, 1.22, size)
      }
    }
    const observer = new ResizeObserver(paint)
    observer.observe(canvas)
    paint()
    return () => observer.disconnect()
  }, [width, peaks])
  return <canvas className="wave" ref={ref} aria-label="Audio waveform" />
})
function KeyTools() {
  const e = useStudio()
  useTime()
  return (
    <div className="key-tools">
      <Select
        label="Frame rate"
        className="bare"
        value={e.p.fps}
        change={(fps) => e.edit((p) => (p.fps = fps))}
      >
        {[12, 24, 25, 30, 60].map((f) => (
          <option key={f} value={f}>
            {f} fps
          </option>
        ))}
      </Select>
      <span className="grow" />
      <Icon
        icon={ChevronLeft}
        className="small"
        label="Previous keyframe"
        size={14}
        onClick={() => e.jumpKey(-1)}
      />
      <Icon
        icon={e.key ? DiamondMinus : DiamondPlus}
        className={'small ' + (e.key ? 'key-present' : '')}
        size={16}
        label={e.key ? 'Remove keyframe' : 'Insert keyframe'}
        disabled={e.actor?.locked}
        onClick={() => e.toggleKey()}
      />
      <Icon
        icon={ChevronRight}
        label="Next keyframe"
        className="small"
        size={14}
        onClick={() => e.jumpKey(1)}
      />
    </div>
  )
}
function TrackLabels() {
  const e = useStudio(),
    a = e.actor!,
    s = e.current.shot
  return (
    <div className="track-labels tracks">
      <KeyTools />
      <div className="track-label">
        <button title="Shot settings" onClick={() => e.set({ inspector: 'Camera' })}>
          <Clapperboard size={15} color="#d7d7e1" />
          Scenes
        </button>
        <span className="count">{e.p.shots.length}</span>
      </div>
      <div className="track-label">
        <button onClick={() => e.select(e.selected, e.selected.includes('/') ? 'Rig' : 'Object')}>
          <KindIcon kind={a.kind} />
          <span>{e.selected.includes('/') ? e.joint?.name : a.name}</span>
        </button>
        <Icon
          label="Toggle object lock"
          className="small"
          icon={a.locked ? Lock : LockOpen}
          size={12}
          onClick={() => e.modify(({ actor }) => (actor.locked = !actor.locked))}
        />
        <Icon
          label="Toggle object visibility"
          className="small"
          icon={s.hidden.includes(a.id) || a.hidden ? EyeOff : Eye}
          size={14}
          onClick={() => e.modify(({ actor }) => (actor.hidden = !actor.hidden))}
        />
      </div>
      <div className="track-label">
        <button onClick={() => e.set({ inspector: 'Camera' })}>
          <Camera size={15} color="#82adfc" />
          Camera
        </button>
        <Icon
          label="Toggle camera view"
          className="small"
          icon={e.cameraView ? Eye : EyeOff}
          size={14}
          onClick={e.toggleView}
        />
      </div>
      <div className="track-label">
        <button onClick={() => e.set({ inspector: 'Sound' })}>
          <AudioLines size={15} color="#61cdbd" />
          {e.sound?.engine === 'neutts' ? 'NeuTTS' : 'Audio'}
        </button>
        <Icon
          label="Soundtrack options"
          className="small"
          icon={Settings2}
          size={14}
          onClick={() => e.set({ inspector: 'Sound' })}
        />
      </div>
    </div>
  )
}
export function Timeline() {
  const e = useStudio()
  return (
    <section className="timeline">
      <TimelineTools />
      {e.workspace === 'Timeline' ? <Tracks /> : <Script />}
    </section>
  )
}
function TrackCursor() {
  const e = useStudio(),
    time = useTime()
  return (
    <div className="track-cursor" style={{ left: percent(time / e.duration) }}>
      <i />
    </div>
  )
}
function Tracks() {
  const e = useStudio(),
    p = e.p
  const ref = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null)
  const [width, size] = useState(1)
  const [dragging, set] = useState<{ time: number; at: number }>()
  const index = e.current.index
  useEffect(() => {
    const body = content.current!,
      scroller = ref.current!
    const fit = () => {
      size(body.clientWidth)
      const left = (body.clientWidth * e.time) / e.duration
      if (e.zoom <= 1) scroller.scrollLeft = 0
      else if (left < scroller.scrollLeft || left > scroller.scrollLeft + scroller.clientWidth)
        scroller.scrollLeft = left - scroller.clientWidth * 0.35
    }
    const observer = new ResizeObserver(fit)
    observer.observe(body)
    fit()
    const off = e.onClock(() => {
      if (e.playback) fit()
    })
    return () => {
      observer.disconnect()
      off()
    }
  }, [])
  const timing = p.shots.map((s, i) => ({
    s,
    i,
    start: shotStart(p, i),
    width: percent(s.seconds / e.duration),
  }))
  const keys = p.tracks[e.selected] ?? []
  const xy = (x: number) => {
    const box = content.current!.getBoundingClientRect()
    return clamp((x - box.left) / box.width) * e.duration
  }
  const drag = (ev: ReactPointerEvent, what: 'time' | 'key' | 'trim', value = 0) => {
    if (ev.button !== 0) return
    ev.stopPropagation()
    ev.preventDefault()
    const x0 = ev.clientX,
      t0 = xy(x0),
      index = value
    const duration = p.shots[index]?.seconds ?? 0
    if (what === 'key') e.seek(value)
    if (what === 'time') e.seek(t0)
    const move = (at: PointerEvent) => {
      const t = xy(at.clientX)
      if (what === 'time') e.seek(t)
      else if (what === 'trim') e.resizeShot(duration + ((at.clientX - x0) / width) * total(p), index)
      else if (what === 'key') set({ time: value, at: clamp(snap(t, p.fps), 0, e.duration) })
    }
    const up = (at: PointerEvent) => {
      if (what === 'key' && Math.abs(x0 - at.clientX) > 2) {
        const t = clamp(snap(xy(at.clientX), p.fps), 0, e.duration),
          id = e.selected
        const k = frameKey(p, id, value)!
        e.edit((d) => {
          removeKey(d, id, value)
          putKey(d, id, t, k.pose, k.ease)
        })
        e.seek(t)
      }
      set(undefined)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  return (
    <div className="track-area">
      <TrackLabels />
      <div ref={ref} className="track-scroll">
        <div
          ref={content}
          className="tracks track-content"
          style={{ width: 100 * e.zoom + '%' }}
          onPointerDown={(ev) => drag(ev, 'time')}
        >
          <Ruler width={width} />
          <div className="track-row clips">
            {timing.map(({ s, i, width }) => (
              <div
                key={s.id}
                className={'clip ' + (index === i ? 'current' : '')}
                style={{ width }}
                title={s.name + ' · ' + s.seconds.toFixed(2) + ' seconds'}
                onDoubleClick={() => e.set({ workspace: 'Script' })}
              >
                {e.frames[i] && <img src={e.frames[i]} alt="" />}
                <b>{pad(i + 1)}</b>
                <span>{s.name}</span>
                <i className="trim" title="Drag to trim" onPointerDown={(ev) => drag(ev, 'trim', i)} />
              </div>
            ))}
          </div>
          <div className="track-row motion-track">
            {timing.map(({ s, width }) => (
              <span
                key={s.id}
                className={'motion-block ' + (s.hidden.includes(e.id) || e.actor?.hidden ? 'absent' : '')}
                style={{ width }}
              >
                <small>{s.actions[e.id] ?? e.actor?.motion}</small>
              </span>
            ))}
            {keys.map((k) => (
              <button
                key={k.time}
                className="key-point"
                style={{ left: percent((dragging?.time === k.time ? dragging.at : k.time) / e.duration) }}
                aria-label={'Key at ' + timecode(k.time, p.fps)}
                title={timecode(k.time, p.fps) + ' · ' + k.ease + ' · drag to move'}
                disabled={e.actor?.locked}
                onPointerDown={(ev) => drag(ev, 'key', k.time)}
                onDoubleClick={() => e.set({ inspector: 'Rig' })}
              >
                <Diamond size={11} />
              </button>
            ))}
          </div>
          <div className="track-row camera-track" onDoubleClick={() => e.set({ inspector: 'Camera' })}>
            {timing.map(({ s, width }) => (
              <span key={s.id} style={{ width }} title={'Camera · ' + s.ease}>
                <Diamond size={8} />
                <i />
                <Diamond size={8} />
              </span>
            ))}
          </div>
          <div
            className={'track-row wave-track ' + (e.muted ? 'muted' : '')}
            onDoubleClick={() => e.set({ inspector: 'Sound' })}
          >
            {e.sound ? (
              <Waveform width={width} peaks={e.sound.peaks} />
            ) : (
              <button onClick={() => e.set({ inspector: 'Sound' })}>
                {e.recording && <Spinner size={13} />}
                {e.soundError ? 'Audio setup required' : e.recordingStep}
              </button>
            )}
          </div>
          <TrackCursor />
        </div>
      </div>
    </div>
  )
}
function Script() {
  const e = useStudio(),
    { index, shot: s } = e.current
  const selected = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index])
  return (
    <div className="script-editor">
      <div className="shot-list scroll">
        {e.p.shots.map((s, i) => (
          <button
            key={s.id}
            ref={index === i ? selected : undefined}
            className={index === i ? 'current' : ''}
            onClick={() => e.jump(i)}
          >
            <b>{pad(i + 1)}</b>
            {e.frames[i] && <img src={e.frames[i]} alt="" />}
            <span>{s.name}</span>
            <small>{+s.seconds.toFixed(2)}s</small>
          </button>
        ))}
      </div>
      <div className="lines">
        <div className="row">
          <TextName
            value={s.name}
            label="Scene title"
            change={(v) => e.modify(({ shot }) => (shot.name = v))}
          />
          <span className="grow" />
          <small className="mono">{timecode(e.current.start, e.p.fps)}</small>
          <Divider />
          <Clock3 size={13} />
          <Scrub
            label="Shot length"
            value={s.seconds}
            step={0.1}
            min={0.2}
            max={180}
            digits={2}
            suffix="s"
            change={(v) => e.resizeShot(v)}
          />
          <ShotMenu index={index} above />
        </div>
        <textarea
          aria-label="Narration text"
          value={s.text}
          maxLength={1000}
          placeholder="Write the voiceover…"
          onChange={(ev) => e.modify(({ shot }) => (shot.text = ev.target.value), 'narration' + s.id)}
        />
        <div className="row script-foot">
          <small>{s.text.trim().split(/\s+/).filter(Boolean).length} words</small>
          <span className="grow" />
          <Button icon={ChevronLeft} disabled={index === 0} onClick={() => e.jump(index - 1)}>
            Previous
          </Button>
          <Button disabled={index === e.p.shots.length - 1} onClick={() => e.jump(index + 1)}>
            Next <ChevronRight size={14} />
          </Button>
        </div>
      </div>
      <div className="script-options scroll">
        <label>Voice</label>
        <VoiceSelect
          engine={e.p.audio.engine}
          label="Shot voice"
          value={s.voice ?? ''}
          inherit
          change={(v) => e.modify(({ shot }) => (shot.voice = v || undefined))}
        />
        <label>Lip sync</label>
        <Select
          label="Lip sync character"
          value={s.speaker ?? ''}
          change={(v) => e.modify(({ shot }) => (shot.speaker = v || undefined))}
        >
          <option value="">Narrator</option>
          {e.p.actors
            .filter((a) => e.scene?.joints.some((j) => j.owner === a.id && j.role === 6))
            .map((a) => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
        </Select>
        <div className="row">
          <Button icon={AudioLines} className="grow" onClick={() => e.set({ inspector: 'Sound' })}>
            Sound
          </Button>
          <Button icon={Captions} className="grow" onClick={() => e.set({ inspector: 'Captions' })}>
            Captions
          </Button>
        </div>
      </div>
    </div>
  )
}
