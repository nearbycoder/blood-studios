import { tracePath } from '../core/paths'
import { type Actor, type Art, type V3, actor, poses } from '../core/types'

export function newLayer(
  tool: Art['tool'],
  color: string,
  pos: V3 = [0, 1.4, 1],
  width = 1.35,
  height = 1.35,
) {
  const layer = actor('art', tool, poses(...pos), 'Still')
  layer.art = { tool, width, height, color, pivot: [0.5, 0.5] }
  return layer
}
export type Surface = { ctx: CanvasRenderingContext2D; decode: (png: string) => Promise<CanvasImageSource> }

// Artwork uses the same normalized coordinates on the studio canvas and on
// the headless canvas. Its pivot is independent of the mesh and fully keyable.
export async function artPixels(actors: Actor[], surface: () => Surface) {
  if (!actors.length) return undefined
  const len = 512 * 512 * 4
  const data = new Uint8Array(len * actors.length)
  const { ctx, decode } = surface()
  for (const [index, layer] of actors.entries()) {
    const art = layer.art!
    ctx.clearRect(0, 0, 512, 512)
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.fillStyle = ctx.strokeStyle = art.color
    switch (art.tool) {
      case 'Vector': {
        const [w, h] = art.viewBox ?? [100, 100]
        ctx.scale(512 / w, 512 / h)
        for (const path of art.paths ?? []) {
          ctx.beginPath()
          if (!tracePath(path.d, ctx)) throw Error('Invalid vector path in ' + layer.name)
          if (path.fill || !path.stroke) {
            if (path.end) {
              const gradient = ctx.createLinearGradient(0, 0, 0, h)
              gradient.addColorStop(0, path.fill ?? art.color)
              gradient.addColorStop(1, path.end)
              ctx.fillStyle = gradient
            } else ctx.fillStyle = path.fill ?? art.color
            ctx.fill()
          }
          if (path.stroke) {
            ctx.lineWidth = path.line ?? 1
            ctx.strokeStyle = path.stroke
            ctx.stroke()
          }
        }
        break
      }
      case 'Image':
        if (art.png) ctx.drawImage(await decode(art.png), 0, 0, 512, 512)
        break
      case 'Text': {
        const text = art.text || 'Text'
        ctx.fillStyle = art.color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = 'bold 100px sans-serif'
        const w = ctx.measureText(text).width
        ctx.scale(512 / (w + 14), 4)
        ctx.fillText(text, (w + 14) / 2, 64)
        break
      }
      case 'Pen': {
        const pts = art.points ?? []
        ctx.scale(512 / art.width, 512 / art.height)
        ctx.lineWidth = art.line ?? 0.037
        ctx.beginPath()
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
        ctx.stroke()
        break
      }
      case 'Ellipse':
        ctx.beginPath()
        ctx.arc(256, 256, 256, 0, Math.PI * 2)
        ctx.fill()
        break
      case 'Triangle':
        ctx.beginPath()
        ctx.moveTo(256, 0)
        ctx.lineTo(512, 512)
        ctx.lineTo(0, 512)
        ctx.closePath()
        ctx.fill()
        break
      case 'Rectangle':
        ctx.fillRect(0, 0, 512, 512)
        break
    }
    ctx.restore()
    data.set(ctx.getImageData(0, 0, 512, 512).data, index * len)
  }
  return data
}
