import { PreviewChrome } from './Storyboard'
import { useRef, useState, useEffect } from 'react'
import {
  Box,
  Layers2,
  Camera,
  MousePointer2,
  Move,
  Rotate3D,
  Scaling,
  Bone,
  Hand,
  Orbit,
  PenTool,
  Grid3X3,
  Scan,
  Focus,
  Magnet,
  Square,
  Circle,
  Triangle,
  Aperture,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  type LucideIcon,
} from 'lucide-react'
import { artPixels } from '../graphics/art'
import { Renderer } from '../graphics/render'
import { type Builder } from '../graphics/builder'
import { type Camera as View, type Art, ratioValue, clamp } from '../core/types'
import { Icon, Select, Divider, Color } from './controls'
import { useStudio, studio, type Tool } from './session'
import {
  type Pt,
  projectPoint,
  drawOverlays,
  sketch,
  finishArt,
  orbit,
  zoomCamera,
  dragTransform,
} from './stage-helpers'
const tools: [Tool, LucideIcon, string][] = [
  ['Select', MousePointer2, 'V'],
  ['Move', Move, 'G'],
  ['Rotate', Rotate3D, 'R'],
  ['Scale', Scaling, 'S'],
  ['Rig', Bone, 'B'],
  ['Pen', PenTool, 'P'],
  ['Pan', Hand, 'H'],
  ['Orbit', Orbit, 'O'],
]
function viewport(
  el: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  holder: HTMLDivElement,
  fail: (msg: string) => void,
) {
  const e = studio
  const gl = el.getContext('webgl2', {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  if (!gl) throw Error('WebGL 2 is unavailable. Enable hardware acceleration and reload the studio.')
  const renderer = new Renderer(gl, false, 1536)
  const ctx = overlay.getContext('2d')!
  let lastScene: Builder | undefined, lastProject: typeof e.p | undefined, loading: Builder | undefined
  let drawId = 0,
    closed = false,
    w = 0,
    h = 0,
    scale = 1
  const preview = () => {
    if (e.cameraView) return undefined
    if (!e.board) return e.camera
    const c = e.currentCamera()
    if (
      e.current.index === 0 &&
      e.p.actors.some((a) => a.id === 'silas') &&
      e.current.shot.from[5] === 8.98 &&
      e.current.shot.to[5] === 7.91
    ) {
      const u = e.current.u
      return [0.045 - u * 0.12, 1.268 + 0.097 * u, 0, 5 + u * 6, 4 + u, 6.18 - u * 0.49, 36, 0] as View
    }
    // Fill the preview with the camera's subject while keeping a safe
    // margin for animated props. The ratio button shows the exact cut.
    if (e.p.ratio === '9:16' && c[5] > 5.5) c[5] = Math.max(5.72, c[5] * 0.79)
    return c
  }
  const options = () => ({
    camera: preview(),
    mode: e.cameraView ? 0 : e.display,
    amplitude: e.amplitude,
    quality: e.quality,
    selected: e.cameraView || e.playback || e.tool === 'Select' ? undefined : e.id,
  })
  function resize() {
    const ratio = ratioValue(e.p.ratio)
    const width = holder.clientWidth,
      height = holder.clientHeight
    if (!width || !height) return
    w = e.cameraView ? Math.min(width, height * ratio) : width
    h = e.cameraView ? w / ratio : height
    scale = Math.min(2, Math.max(1, devicePixelRatio) * e.resolution, 2500 / Math.max(w, h))
    const rw = Math.max(2, Math.round(w * scale)),
      rh = Math.max(2, Math.round(h * scale))
    for (const canvas of [el, overlay]) {
      if (canvas.width !== rw || canvas.height !== rh) {
        canvas.width = rw
        canvas.height = rh
        canvas.style.width = w + 'px'
        canvas.style.height = h + 'px'
      }
    }
    renderer.resize(rw, rh)
  }
  function paint() {
    drawId = 0
    if (!e.scene || closed) return
    if (e.scene !== lastScene) {
      if (e.scene === loading) return
      const scene = (loading = e.scene)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 512
      artPixels(scene.art, () => ({
        ctx: canvas.getContext('2d', { willReadFrequently: true })!,
        decode: async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          return img
        },
      }))
        .then((pixels) => {
          if (scene !== e.scene || closed) return
          renderer.load(scene, e.p, pixels)
          lastProject = e.p
          lastScene = scene
          loading = undefined
          schedule()
        })
        .catch((err) => fail(err.message))
      return
    }
    try {
      if (e.p !== lastProject) {
        renderer.update(e.p)
        lastProject = e.p
      }
      resize()
      if (w < 1 || h < 1) return
      renderer.draw(e.time, options())
      drawOverlays(ctx, renderer, w, h, scale)
    } catch (err) {
      fail((err as Error).message)
    }
  }
  const schedule = () => {
    if (!drawId) drawId = requestAnimationFrame(paint)
  }
  const observer = new ResizeObserver(schedule)
  observer.observe(holder)
  const stop = e.subscribe(schedule),
    stopTime = e.onClock(schedule)
  schedule()
  const wheel = (ev: WheelEvent) => {
    ev.preventDefault()
    if (e.playback || e.board) return
    zoomCamera(Math.exp(clamp(ev.deltaY, -130, 130) * 0.0013))
  }
  overlay.addEventListener('wheel', wheel, { passive: false })
  const pos = (ev: PointerEvent): Pt => {
    const box = overlay.getBoundingClientRect()
    return [ev.clientX - box.left, ev.clientY - box.top]
  }
  function down(ev: PointerEvent) {
    if (e.board) {
      if (ev.button === 0) e.play()
      return
    }
    if (!lastScene || !renderer.camera || e.playback) return
    ev.preventDefault()
    const [x, y] = pos(ev)
    const drawing = e.drawing && ev.button === 0
    const pan = ev.button === 1 || ev.shiftKey || e.tool === 'Pan'
    const editing = !pan && !drawing && ev.button === 0 && ['Scale', 'Move', 'Rotate', 'Rig'].includes(e.tool)
    const isBone = e.tool === 'Rig' || e.showRig
    const index = lastScene.lookup.get(e.selected) ?? 0
    const [cx, cy] = projectPoint(renderer.rig.position(index), renderer.camera, w, h)
    const dots = [
      [cx + 64, cy],
      [cx, cy - 64],
      [cx - 41, cy + 32],
    ]
    const axis = dots.findIndex(([u, v], i) => Math.hypot(x - u, y - v) < 14 && (!e.flat || i !== 2))
    const hit = () =>
      renderer.hit(
        Math.min(el.width - 1, Math.max(0, Math.floor(x * scale))),
        Math.min(el.height - 1, Math.max(0, el.height - 1 - Math.floor(y * scale))),
        e.time,
        options(),
        isBone,
      )
    const choose = () => {
      if (isBone) {
        let near = '',
          dist = 12
        renderer.rig.joints.forEach((j, i) => {
          if (j.owner !== e.id) return
          const [a, b] = projectPoint(renderer.rig.position(i), renderer.camera, w, h)
          const d = Math.hypot(a - x, b - y)
          if (d < dist) {
            near = j.id
            dist = d
          }
        })
        if (near) {
          e.select(near, 'Rig')
          return
        }
      }
      const joint = hit()
      if (joint) {
        const a = e.p.actors.find((a) => a.id === joint.owner)
        if (a && !a.locked) e.select(isBone ? joint.id : joint.owner)
      }
      schedule()
    }
    if (editing && e.tool === 'Rig') choose()
    const base = e.pose
    const camera = e.cameraView ? e.currentCamera() : e.camera
    if (drawing) {
      sketch.points = [[x, y]]
      sketch.width = (e.penWidth * h) / (camera[5] * 2 * Math.tan((camera[6] * Math.PI) / 360))
    }
    overlay.setPointerCapture(ev.pointerId)
    let moved = false
    const move = (ev: PointerEvent) => {
      const [mx, my] = pos(ev),
        dx = mx - x,
        dy = my - y
      if (!moved && Math.hypot(dx, dy) < 2) return
      moved = true
      if (drawing) {
        if (e.tool !== 'Pen') sketch.points.length = 1
        if (sketch.points.length < 18000) sketch.points.push([mx, my])
        drawOverlays(ctx, renderer, w, h, scale)
      } else if (editing) dragTransform(base, dx, dy, renderer, h, axis)
      else orbit(camera, dx, dy, pan, h)
    }
    const up = (last: PointerEvent) => {
      overlay.removeEventListener('pointermove', move)
      overlay.removeEventListener('pointerup', up)
      overlay.removeEventListener('pointercancel', up)
      if (last.type !== 'pointercancel') {
        if (drawing && moved) finishArt(e.tool as Art['tool'], sketch.points, renderer, w, h)
        else if (!moved && ev.button === 0 && e.tool !== 'Rig' && !drawing) choose()
      }
      sketch.points = []
      schedule()
    }
    overlay.addEventListener('pointermove', move)
    overlay.addEventListener('pointerup', up)
    overlay.addEventListener('pointercancel', up)
  }
  overlay.addEventListener('pointerdown', down)
  return () => {
    closed = true
    observer.disconnect()
    cancelAnimationFrame(drawId)
    overlay.removeEventListener('wheel', wheel)
    overlay.removeEventListener('pointerdown', down)
    stop()
    stopTime()
    renderer.dispose()
  }
}
function Axis() {
  const e = useStudio()
  const yaw = (e.camera[3] * Math.PI) / 180,
    pitch = (e.camera[4] * Math.PI) / 180
  const axes = [
    ['X', '#ff6864', Math.cos(yaw), Math.sin(pitch) * Math.sin(yaw), 90, 0],
    ['Z', '#5998ff', -Math.sin(yaw), Math.sin(pitch) * Math.cos(yaw) + 0.46, 0, 0],
    ['Y', '#75d995', 0, -Math.cos(pitch), 0, 89],
  ] as const
  return (
    <svg className="axis-widget" width="83" height="83" viewBox="0 0 86 86" aria-label="Viewport orientation">
      <circle cx="43" cy="43" r="34" fill="#131620" opacity=".21" />
      {axes.map(([name, color, x, y, a, b]) => (
        <g
          key={name}
          style={{ cursor: 'pointer' }}
          onClick={() => {
            const c = [...e.camera] as View
            c[3] = a
            c[4] = b
            e.set({ camera: c })
          }}
        >
          <title>View along {name}</title>
          <path
            d={'M' + (43 - x * 21) + ' ' + (43 - y * 21) + ' L' + (43 + x * 26) + ' ' + (43 + y * 26)}
            stroke={color}
            strokeWidth="1.8"
          />
          <circle cx={43 - x * 21} cy={43 - y * 21} r="3.2" stroke={color} strokeWidth="1.8" fill="#24242c" />
          <circle cx={43 + x * 26} cy={43 + y * 26} r="8" fill={color} />
          <text
            x={43 + x * 26}
            y={43 + y * 26 + 0.8}
            fontSize="10"
            fontWeight="750"
            fill="#17171a"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  )
}
function Toolbox() {
  const e = useStudio()
  return (
    <>
      <div className="toolbox float glass">
        {tools.map(([name, icon, key], i) => (
          <div key={name}>
            {[1, 4, 6].includes(i) && <hr />}
            <Icon
              icon={icon}
              label={name + ' (' + key + ')'}
              size={18}
              active={e.tool === name || (name === 'Pen' && e.drawing)}
              onClick={() => e.setTool(name)}
            />
          </div>
        ))}
      </div>
      {e.drawing && (
        <div className="draw-tools float glass row">
          {(
            [
              ['Pen', PenTool],
              ['Rectangle', Square],
              ['Ellipse', Circle],
              ['Triangle', Triangle],
            ] as [Tool, LucideIcon][]
          ).map(([tool, icon]) => (
            <Icon
              key={tool}
              icon={icon}
              label={tool}
              active={e.tool === tool}
              onClick={() => e.setTool(tool)}
            />
          ))}
          <Divider />
          <Color label="Drawing color" value={e.color} change={(color) => e.set({ color })} />
          {e.tool === 'Pen' && (
            <input
              className="pen-width"
              type="range"
              aria-label="Stroke width"
              value={e.penWidth}
              min=".008"
              max=".22"
              step=".005"
              onChange={(ev) => e.set({ penWidth: +ev.target.value })}
            />
          )}
        </div>
      )}
    </>
  )
}
export function Stage() {
  const e = useStudio()
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    holder = useRef<HTMLDivElement>(null)
  const [error, fail] = useState('')
  useEffect(() => {
    if (!e.ready) return
    try {
      return viewport(canvas.current!, overlay.current!, holder.current!, fail)
    } catch (err) {
      fail((err as Error).message)
    }
  }, [e.ready])
  return (
    <main className={'stage ' + (e.maximize ? 'expanded' : '')}>
      {!e.board && (
        <div className="bar stage-bar">
          <div className="segmented mode">
            <button
              aria-pressed={!e.flat}
              onClick={() => {
                e.modify(({ shot }) => (shot.mode = '3D'))
                e.set({ cameraView: false, display: 0 })
              }}
            >
              <Box size={15} />
              3D
            </button>
            <button
              aria-pressed={e.flat}
              onClick={() => {
                e.modify(({ shot }) => (shot.mode = '2D'))
                e.set({ cameraView: false, display: 0 })
              }}
            >
              <Layers2 size={15} />
              2D
            </button>
          </div>
          <Divider />
          <button
            className={'bar-action ' + (e.cameraView ? 'on' : '')}
            onClick={e.toggleView}
            title="Toggle camera preview (C)"
          >
            <Camera size={16} />
            <span>Camera</span>
          </button>
          <Icon
            icon={Scan}
            label="Composition guides"
            active={e.guides}
            onClick={() => e.set({ guides: !e.guides })}
          />
          <span className="grow" />
          <Icon
            className="less"
            icon={Magnet}
            label="Snap transforms"
            active={e.snapGrid}
            onClick={() => e.set({ snapGrid: !e.snapGrid })}
          />
          <Icon
            icon={Grid3X3}
            label="Show grid"
            active={e.grid}
            onClick={() => e.set({ grid: !e.grid, cameraView: false })}
          />
          <Divider />
          <Select
            className="bare display"
            label="Viewport shading"
            value={e.display}
            change={(display) => e.set({ display, cameraView: false })}
            icon={Aperture}
          >
            <option value={0}>{e.flat ? 'Illustrated' : 'Rendered'}</option>
            <option value={2}>Clay</option>
            <option value={3}>Normals</option>
          </Select>
          <Divider />
          <Icon
            icon={e.maximize ? Minimize2 : Maximize2}
            label={e.maximize ? 'Restore layout' : 'Maximize viewport'}
            onClick={() => e.set({ maximize: !e.maximize })}
          />
        </div>
      )}
      <div
        className={'viewport ' + (e.cameraView ? 'camera-view ' : '') + 'tool-' + e.tool.toLowerCase()}
        ref={holder}
        onContextMenu={(ev) => ev.preventDefault()}
      >
        <canvas ref={canvas} aria-label="Animation viewport" />
        <canvas ref={overlay} aria-label="Interactive stage" className="stage-overlay" />
        {!e.ready && <div className="stage-message">Loading the rig…</div>}
        {error && (
          <div className="stage-message error" role="alert">
            {error}
          </div>
        )}
        {e.board && <PreviewChrome />}
        {!e.board && !e.cameraView && (
          <>
            <Toolbox />
            {!e.flat && <Axis />}
            <div className="view-zoom float glass">
              <Icon icon={Minus} label="Zoom out" onClick={() => zoomCamera(1.147)} />
              <button title="Reset viewport" onClick={e.resetCamera}>
                {Math.round(((e.p.actors.some((a) => a.id === 'silas') ? 5.52 : 5.42) / e.camera[5]) * 100)}%
              </button>
              <Icon icon={Plus} label="Zoom in" onClick={() => zoomCamera(0.872)} />
              <Divider />
              <Icon icon={Focus} label="Frame selection (F)" onClick={e.frame} />
            </div>
          </>
        )}
        {!e.board && e.cameraView && !e.playback && (
          <button className="return-view float glass" onClick={e.toggleView}>
            <Box size={15} />
            Edit scene
          </button>
        )}
      </div>
    </main>
  )
}
