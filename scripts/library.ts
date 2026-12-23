import { nightMail } from '../src/core/night-mail'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Vector3, Box3, Matrix4 } from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { orchard } from '../src/core/sample'
import { actor, cam, library, project, type Kind } from '../src/core/types'
import { startStage, storyboard } from '../server/offline'
import { stride } from '../src/graphics/builder'
import { compile } from '../src/graphics/scene'

mkdirSync('public/library', { recursive: true })
mkdirSync('public/frames', { recursive: true })
const p = project('Thumbnails', 'Studio')
p.light.focus = p.light.haze = 0
const stage = await startStage(p, 372, 372)
const canvas = createCanvas(144, 144)
const ctx = canvas.getContext('2d')
ctx.imageSmoothingQuality = 'high'
const v = new Vector3()
for (const kind of Object.keys(library) as Kind[]) {
  if (['art', 'custom', 'world'].includes(kind)) continue
  p.actors = [actor(kind, library[kind], undefined, 'Still')]
  const scene = compile(p)
  const { renderer } = stage
  renderer.load(scene, p)
  renderer.rig.sample(0)
  const bones = scene.joints.map((_, i) => new Matrix4().fromArray(renderer.rig.world, (i + 1) * 16))
  const bounds = new Box3()
  for (let o = 0; o < scene.vertexData.length; o += stride) {
    bounds.expandByPoint(v.fromArray(scene.vertexData, o).applyMatrix4(bones[scene.vertexData[o + 6] - 1]))
  }
  const center = bounds.getCenter(new Vector3()),
    size = bounds.getSize(new Vector3())
  const distance = Math.max(size.x, size.y, size.z) * 1.92
  const view = cam(...center.toArray(), -19, 10, distance)
  ctx.clearRect(0, 0, 144, 144)
  ctx.drawImage(stage.still(0, view, 0, true), 0, 0, 144, 144)
  writeFileSync('public/library/' + kind + '.webp', canvas.toBuffer('image/webp', 90))
  if (kind === 'keeper') {
    ctx.clearRect(0, 0, 144, 144)
    ctx.drawImage(stage.still(0, cam(0, 1.839, 0, -13, 3, 2.268), 0, true), 0, 0, 144, 144)
    writeFileSync('public/library/silas.webp', canvas.toBuffer('image/webp', 96))
  }
}
stage.close()
const frames = await storyboard(orchard())
frames.forEach((frame, i) =>
  writeFileSync('public/frames/' + i + '.jpg', Buffer.from(frame.split(',')[1], 'base64')),
)

const mail = await storyboard(nightMail())
mail.forEach((frame, i) =>
  writeFileSync('public/frames/mail-' + i + '.jpg', Buffer.from(frame.split(',')[1], 'base64')),
)
