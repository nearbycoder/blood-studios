import { Matrix4, Vector3, Plane, Raycaster, Vector2, type Camera as View } from 'three'
import { type V3, type Pose, type Camera, type Art, clamp } from '../core/types'
import { newLayer } from '../graphics/art'
import { studio as e } from './session'
import { captionSize, cueAt, drawCaption } from '../core/sound'
import { type Renderer } from '../graphics/render'

export type Pt = [number, number]
export const sketch = { points: [] as Pt[], width: 0 }
export function pointOnPlane(camera: View, u: number, v: number, z: number) {
  const ray = new Raycaster()
  ray.setFromCamera(new Vector2(u * 2 - 1, 1 - v * 2), camera)
  const point = ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -z), new Vector3())
  return point ?? new Vector3(0, 1.4, z)
}
export function projectPoint(p: V3, camera: View, width: number, height: number): Pt {
  const v = new Vector3(...p).project(camera)
  return [(v.x + 1) * 0.5 * width, (1 - v.y) * 0.5 * height]
}
function segment(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, color: string, width: number) {
  ctx.beginPath()
  ctx.moveTo(...a)
  ctx.lineTo(...b)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
function dot(ctx: CanvasRenderingContext2D, p: Pt, r: number, color: string, outline = '#171a22') {
  ctx.beginPath()
  ctx.arc(...p, r, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineWidth = 1.1
  ctx.strokeStyle = outline
  ctx.stroke()
}
export function drawOverlays(
  ctx: CanvasRenderingContext2D,
  r: Renderer,
  w: number,
  h: number,
  scale: number,
) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const rig = r.rig,
    view = r.camera
  const project = (p: V3) => projectPoint(p, view, w, h)
  const point = (i: number) => project(rig.position(i))
  if (e.grid && !e.cameraView) {
    for (let j = -10; j <= 10; j++) {
      const x = j * 0.5
      if (e.flat) {
        segment(ctx, project([x, -5, 0]), project([x, 7, 0]), j ? '#ffffff57' : '#8bdd8d', j ? 0.6 : 1)
        segment(ctx, project([-5, x, 0]), project([5, x, 0]), j ? '#ffffff57' : '#ed6d56', j ? 0.6 : 1)
      } else {
        const limit = Math.min(3, view.position.z - 0.5)
        segment(
          ctx,
          project([x, 0.01, -6]),
          project([x, 0.01, limit]),
          j ? '#fff9' : '#87b9ff',
          j ? 0.7 : 1.3,
        )
        if (x <= limit)
          segment(ctx, project([-6, 0.01, x]), project([6, 0.01, x]), j ? '#fff9' : '#fc756b', j ? 0.7 : 1.3)
      }
    }
  }
  if (e.guides) {
    const ratio = e.p.ratio.split(':').map(Number)
    const fw = Math.min(w, (h * ratio[0]) / ratio[1]),
      fh = (fw * ratio[1]) / ratio[0]
    const x = (w - fw) / 2,
      y = (h - fh) / 2
    ctx.fillStyle = '#090b1280'
    ctx.fillRect(0, 0, x, h)
    ctx.fillRect(w - x, 0, x, h)
    ctx.fillRect(0, 0, w, y)
    ctx.fillRect(0, h - y, w, y)
    ctx.strokeStyle = 'rgba(255,255,255,.86)'
    ctx.lineWidth = 1
    ctx.strokeRect(x, y, fw, fh)
    ctx.save()
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = 'rgba(255,255,255,.68)'
    ctx.strokeRect(x + fw * 0.062, y + fh * 0.09, fw * 0.876, fh * 0.767)
    for (const f of [1 / 3, 2 / 3]) {
      segment(ctx, [x + fw * f, y], [x + fw * f, y + fh], '#fffa', 0.6)
      segment(ctx, [x, y + fh * f], [x + fw, y + fh * f], '#fffa', 0.6)
    }
    ctx.restore()
  }
  if (!e.playback && e.actor && !e.actor.hidden && !e.current.shot.hidden.includes(e.id)) {
    const joints = rig.joints
    if (e.showRig || e.tool === 'Rig') {
      joints.forEach((joint, i) => {
        if (joint.owner !== e.id || joint.parent < 0) return
        const a = point(joint.parent),
          b = point(i)
        segment(ctx, a, b, '#1a1b26cc', 5.2)
        segment(ctx, a, b, joint.id === e.selected ? '#ff7458' : '#ffdf9c', 2.5)
      })
      joints.forEach((joint, i) => {
        if (joint.owner === e.id)
          dot(
            ctx,
            point(i),
            joint.id === e.selected ? 6 : 3.8,
            joint.id === e.selected ? '#ff604b' : '#fff8e6',
          )
      })
    }
    if (['Move', 'Rotate', 'Scale'].includes(e.tool)) {
      const index = e.scene?.lookup.get(e.selected) ?? 0
      const pivot = point(index)
      const [x, y] = pivot
      if (e.tool === 'Rotate') {
        for (const [i, c] of ['#ff6659', '#97e27e', '#63a8ff'].entries()) {
          ctx.beginPath()
          ctx.ellipse(x, y, 60, i === 2 ? 60 : 17, i === 1 ? 1.57 : 0, 0, Math.PI * 2)
          ctx.strokeStyle = c
          ctx.lineWidth = 2.5
          ctx.stroke()
        }
      } else {
        const colors = ['#f96357', '#99dd77', '#5d9ff7']
        const tips: Pt[] = [
          [x + 64, y],
          [x, y - 64],
          [x - 41, y + 32],
        ]
        for (let i = 0; i < (e.flat ? 2 : 3); i++) {
          const tip = tips[i],
            c = colors[i]
          segment(ctx, pivot, tip, '#21222a80', 4)
          segment(ctx, pivot, tip, c, 2.6)
          ctx.save()
          ctx.translate(...tip)
          ctx.fillStyle = c
          ctx.strokeStyle = '#3336'
          if (e.tool === 'Move') {
            ctx.rotate(Math.atan2(tip[1] - y, tip[0] - x))
            ctx.beginPath()
            ctx.moveTo(8, 0)
            ctx.lineTo(-5, -5.5)
            ctx.lineTo(-5, 5.5)
            ctx.closePath()
            ctx.fill()
            ctx.stroke()
          } else ctx.fillRect(-5, -5, 10, 10)
          ctx.restore()
        }
      }
      dot(ctx, pivot, 5, '#fff')
    }
  }
  if ((e.cameraView || (e.board && e.playback)) && e.p.captions.enabled) {
    const { cue, active } = cueAt(e.cues, e.time)
    if (cue) {
      const [width, band] = captionSize(w, h)
      ctx.save()
      ctx.translate((w - width) / 2, h * e.p.captions.position - band * 0.5)
      drawCaption(ctx, cue, active, e.p, width, band)
      ctx.restore()
    }
  }
  const { points } = sketch
  if (points.length && e.drawing) {
    const [x, y] = points[0],
      [x2, y2] = points.at(-1)!
    ctx.strokeStyle = ctx.fillStyle = e.color
    ctx.lineWidth = sketch.width
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.beginPath()
    if (e.tool === 'Pen') {
      points.forEach((pt) => ctx.lineTo(...pt))
      ctx.stroke()
    } else {
      if (e.tool === 'Rectangle') ctx.rect(x, y, x2 - x, y2 - y)
      else if (e.tool === 'Ellipse')
        ctx.ellipse((x + x2) / 2, (y + y2) / 2, Math.abs(x2 - x) / 2, Math.abs(y2 - y) / 2, 0, 0, Math.PI * 2)
      else {
        ctx.moveTo((x + x2) / 2, Math.min(y, y2))
        ctx.lineTo(x2, Math.max(y, y2))
        ctx.lineTo(x, Math.max(y, y2))
        ctx.closePath()
      }
      ctx.fill()
    }
  }
}
export function finishArt(tool: Art['tool'], points: Pt[], r: Renderer, w: number, h: number) {
  if (points.length < 2) return
  const z = Math.min(
    3,
    1.2 + e.p.actors.filter((a) => a.art && !e.current.shot.hidden.includes(a.id)).length * 0.03,
  )
  const normalized = points.map(([x, y]) => pointOnPlane(r.camera, x / w, y / h, z))
  const pad = tool === 'Pen' ? e.penWidth * 0.58 : 0
  const xs = normalized.map((a) => a.x),
    ys = normalized.map((a) => a.y)
  const x0 = Math.min(...xs) - pad,
    y0 = Math.min(...ys) - pad,
    x1 = Math.max(...xs) + pad,
    y1 = Math.max(...ys) + pad
  const a = newLayer(
    tool,
    e.color,
    [(x0 + x1) / 2, (y0 + y1) / 2, z],
    Math.max(0.01, x1 - x0),
    Math.max(0.01, y1 - y0),
  )
  if (tool === 'Pen') {
    a.art!.points = normalized.map((v) => [v.x - x0, y1 - v.y])
    a.art!.line = e.penWidth
    a.name =
      'Stroke ' + (e.p.actors.filter((a) => a.art?.tool === 'Pen' && a.name.startsWith('Stroke ')).length + 1)
  }
  e.add(a, true)
  if (tool === 'Pen') e.set({ tool })
}
export function orbit(c: Camera, dx: number, dy: number, pan: boolean, h: number) {
  const next = [...c] as Camera
  if (pan || e.flat) {
    const m = (c[5] * 2 * Math.tan((c[6] * Math.PI) / 360)) / h,
      yaw = e.flat ? 0 : (c[3] * Math.PI) / 180
    next[0] -= dx * m * Math.cos(yaw)
    next[1] += dy * m
    next[2] += dx * m * Math.sin(yaw)
  } else {
    next[3] -= dx * 0.305
    next[4] = clamp(c[4] + dy * 0.305, -89, 89)
  }
  e.set({ cameraView: false, camera: next })
}
export function zoomCamera(factor: number) {
  const next = [...(e.cameraView ? e.currentCamera() : e.camera)] as Camera
  next[5] = clamp(next[5] * factor, 0.15, 98)
  e.set({ camera: next, cameraView: false })
}
export function dragTransform(base: Pose, dx: number, dy: number, r: Renderer, h: number, axis: number) {
  const next = [...base] as Pose
  const amount = axis === 1 ? -dy : axis === 2 ? (-dx + dy) * 0.71 : dx
  if (e.tool === 'Move') {
    const rig = r.rig
    const parent = e.joint?.parent ?? -1
    const inverse = new Matrix4().fromArray(rig.world, (parent + 1) * 16).invert()
    const start = new Vector3(...rig.position(e.scene!.lookup.get(e.selected)!))
    const c = e.cameraView ? e.currentCamera() : e.camera
    const speed =
      ((e.flat ? c[5] : r.camera.position.distanceTo(start)) * 2 * Math.tan((c[6] * Math.PI) / 360)) / h
    const vec = new Vector3(dx, -dy, 0).applyQuaternion(r.camera.quaternion)
    if (axis >= 0) vec.set(0, 0, 0).setComponent(axis, amount)
    const delta = vec.multiplyScalar(speed).applyMatrix4(inverse).sub(new Vector3().applyMatrix4(inverse))
    for (let i = 0; i < 3; i++) {
      const v = base[i] + delta.getComponent(i)
      next[i] = e.snapGrid ? Math.round(v * 10) / 10 : v
    }
  } else if (e.tool === 'Rotate' || e.tool === 'Rig') {
    const i = axis < 0 ? (e.flat || e.selected.includes('/') ? 5 : 4) : axis + 3
    next[i] = base[i] + amount * 0.72
    if (e.snapGrid) next[i] = Math.round(next[i] / 15) * 15
  } else if (e.tool === 'Scale') {
    const factor = Math.exp((axis >= 0 ? amount : dx - dy) * 0.008)
    for (let i = 0; i < 3; i++) if (axis < 0 || i === axis) next[6 + i] = base[6 + i] * factor
  }
  e.transform(next, 'drag-' + e.selected)
}
