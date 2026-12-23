import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { loadBlood } from '../src/core/engine'
import { type Project, type Camera } from '../src/core/types'
import { artPixels, type Surface } from '../src/graphics/art'
import { compile } from '../src/graphics/scene'
import { Renderer } from '../src/graphics/render'
import { createEGL } from './egl'

export async function startStage(project: Project, w: number, h: number) {
  await loadBlood(readFileSync('public/engine.wasm'))
  const scene = compile(project)
  const art = await artPixels(
    scene.art,
    () =>
      ({
        ctx: createCanvas(512, 512).getContext('2d'),
        decode: async (src: string) => loadImage(Buffer.from(src.split(',')[1], 'base64')),
      }) as unknown as Surface,
  )
  const env = createEGL(),
    g = env.gl
  const renderer = new Renderer(g, true)
  renderer.load(scene, project, art)
  renderer.resize(w, h)
  function still(time: number, camera?: Camera, mode?: number, transparent = false, amplitude = 0) {
    renderer.draw(time, { camera, mode, transparent, amplitude })
    const bytes = new Uint8Array(w * h * 4)
    g.readPixels(0, 0, w, h, 6408, 5121, bytes)
    const canvas = createCanvas(w, h),
      ctx = canvas.getContext('2d'),
      image = new ImageData(w, h)
    for (let i = 0; i < h; i++)
      image.data.set(bytes.subarray(i * w * 4, (i + 1) * w * 4), (h - i - 1) * w * 4)
    ctx.putImageData(image, 0, 0)
    return canvas
  }
  return {
    env,
    renderer,
    scene,
    still,
    close: () => {
      renderer.dispose()
      env.close()
    },
  }
}

export async function storyboard(project: Project) {
  const stage = await startStage(project, 200, 136)
  try {
    let t = 0
    return project.shots.map((s) => {
      const frame = stage.still(t + s.seconds * 0.43)
      t += s.seconds
      return 'data:image/jpeg;base64,' + frame.toBuffer('image/jpeg', 84).toString('base64')
    })
  } finally {
    stage.close()
  }
}
