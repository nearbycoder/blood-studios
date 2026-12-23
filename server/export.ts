import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, statSync, renameSync, rmSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { type Project, type Report, type Output, ratioValue, total } from '../src/core/types'
import { captionSize, drawCaption, groups, cueAt, textTrack, amplitudeAt, type Cue } from '../src/core/sound'
import { startStage } from './offline'
import { atomic, mixes, outputs, type Update } from './paths'
import { soundtrack } from './audio'

export interface Options {
  size: 540 | 720 | 1080
  encoder?: 'auto' | 'x264' | 'vaapi'
  cold?: boolean
  planning?: number
}
export function dimensions(p: Project, size: number) {
  const ratio = ratioValue(p.ratio)
  return ratio > 1 ? [Math.round((size * ratio) / 2) * 2, size] : [size, Math.round(size / ratio / 2) * 2]
}
export function hardwareVideo() {
  if (process.platform !== 'linux') return false
  return (
    spawnSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-vaapi_device',
        '/dev/dri/renderD128',
        '-f',
        'lavfi',
        '-i',
        'color=c=black:s=720x1280:d=0.1',
        '-vf',
        'format=nv12,hwupload',
        '-c:v',
        'h264_vaapi',
        '-qp',
        '18',
        '-f',
        'null',
        '-',
      ],
      { timeout: 8000 },
    ).status === 0
  )
}

const font = GlobalFonts.registerFromPath(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'Studio Sans',
)
  ? 'Studio Sans'
  : 'DejaVu Sans'
export function outputFile(dir: string, filename: string): Output {
  return {
    filename,
    size: statSync(join(outputs, dir, filename)).size,
    url: '/exports/' + dir + '/' + filename,
  }
}
export function outputBase(p: Project, stamp: string) {
  const id =
    (p.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'animation') +
    '-' +
    stamp
  const dir = join(outputs, id)
  mkdirSync(dir, { recursive: true })
  return { id, dir }
}
export async function render(p: Project, stamp: string, opts: Options, update: Update) {
  const begin = performance.now(),
    [width, height] = dimensions(p, opts.size)
  const fps = p.fps,
    frames = Math.round(total(p) * fps),
    seconds = frames / fps
  const { id, dir } = outputBase(p, stamp)
  const name = id.slice(0, -stamp.length - 1)
  const part = join(dir, '.video.part.mp4'),
    final = join(dir, name + '.mp4')
  const audio = soundtrack(p, (n, label) => update(0.02 + n * 0.17, label), opts.cold)
  const voiceFile = join(mixes, audio.id + '.wav')
  const cues = groups(audio.words)
  const start = performance.now()
  update(0.19, 'Building the stage')
  const stage = await startStage(p, width, height)
  const { renderer, env } = stage
  const [captionWidth, captionHeight] = captionSize(width, height)
  const ctx = createCanvas(captionWidth, captionHeight).getContext('2d')
  let prev: Cue | undefined,
    highlight = -1
  const hw = opts.encoder === 'vaapi' || (opts.encoder !== 'x264' && hardwareVideo())
  const common = [
    '-hide_banner',
    '-nostdin',
    '-loglevel',
    'error',
    '-y',
    ...(hw ? ['-vaapi_device', '/dev/dri/renderD128'] : []),
    '-f',
    'rawvideo',
    '-pixel_format',
    'rgba',
    '-s',
    width + 'x' + height,
    '-r',
    String(fps),
    '-i',
    'pipe:0',
    '-i',
    voiceFile,
    '-filter_threads',
    '3',
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
  ]
  const encoder = hw
    ? [
        '-vf',
        'vflip,scale=out_color_matrix=bt709,format=nv12,hwupload',
        '-c:v',
        'h264_vaapi',
        '-qp',
        '18',
        '-g',
        String(fps * 2),
        '-bf',
        '0',
      ]
    : [
        '-vf',
        'vflip,scale=out_color_matrix=bt709,format=yuv420p',
        '-c:v',
        'libx264',
        '-threads',
        '8',
        '-crf',
        '18',
        '-preset',
        'veryfast',
        '-g',
        String(fps * 2),
      ]
  const proc = spawn(
    'ffmpeg',
    [
      ...common,
      ...encoder,
      '-metadata',
      'title=' + p.title,
      '-colorspace',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_primaries',
      'bt709',
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      '-t',
      String(seconds),
      part,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  )
  let err = ''
  proc.stderr.on('data', (d) => {
    err = (err + d.toString()).slice(-1600)
  })
  proc.stdin.on('error', (e) => {
    if (!err) err = e.message
  })
  const completed = new Promise<number | null>((resolve) => {
    proc.on('error', (e) => {
      err = e.message
      resolve(-1)
    })
    proc.on('close', (code) => resolve(code))
  })
  const pump = async () => {
    const data = env.retrieve(width * height * 4)
    if (proc.stdin.destroyed) throw Error(err || 'Encoder closed')
    if (!proc.stdin.write(data)) {
      await new Promise<void>((resolve, reject) => {
        const end = () => {
          cleanup()
          reject(Error(err || 'Encoder closed'))
        }
        const ready = () => {
          cleanup()
          resolve()
        }
        const cleanup = () => {
          proc.stdin.off('close', end)
          proc.stdin.off('drain', ready)
        }
        proc.stdin.once('drain', ready)
        proc.stdin.once('close', end)
      })
    }
  }
  try {
    for (let i = 0; i < frames; i++) {
      const t = i / fps
      renderer.draw(t, { amplitude: amplitudeAt(audio, t) })
      if (p.captions.enabled) {
        const { cue, active } = cueAt(cues, t)
        if (cue) {
          let data: Uint8Array | undefined
          if (cue !== prev || active !== highlight) {
            ctx.clearRect(0, 0, captionWidth, captionHeight)
            drawCaption(
              ctx as unknown as CanvasRenderingContext2D,
              cue,
              active,
              p,
              captionWidth,
              captionHeight,
              font,
            )
            data = new Uint8Array(ctx.getImageData(0, 0, captionWidth, captionHeight).data.buffer)
            prev = cue
            highlight = active
          }
          renderer.caption(captionWidth, captionHeight, p.captions.position, data)
        }
      }
      env.enqueue(width, height)
      if (i >= 2) await pump()
      if (i % Math.max(1, Math.round(fps * 0.75)) === 0) {
        if (env.gl.getError() !== 0) throw Error('GPU error during export at frame ' + i)
        update(0.2 + (0.776 * (i + 1)) / frames, 'Rendering frame ' + (i + 1) + ' of ' + frames)
      }
    }
    for (let k = 0; k < Math.min(frames, 2); k++) await pump()
    proc.stdin.end()
    update(0.984, 'Finalizing MP4')
    if ((await completed) !== 0) throw Error(err || 'FFmpeg failed')
    const probe = spawnSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type,codec_name,width,height,nb_frames,duration',
        '-of',
        'json',
        part,
      ],
      { encoding: 'utf8' },
    )
    if (probe.error || probe.status !== 0)
      throw Error(probe.error?.message || probe.stderr || 'ffprobe could not read the MP4.')
    const streams = JSON.parse(probe.stdout).streams
    const video = streams.find((s: { codec_type: string }) => s.codec_type === 'video')
    const sound = streams.find((s: { codec_type: string }) => s.codec_type === 'audio')
    const coversFilm = (duration: string, tolerance: number) =>
      Math.abs(Number(duration) - seconds) <= tolerance
    if (
      !video ||
      video.codec_name !== 'h264' ||
      video.width !== width ||
      video.height !== height ||
      Number(video.nb_frames) !== frames ||
      !coversFilm(video.duration, 0.5 / fps) ||
      sound?.codec_name !== 'aac' ||
      !coversFilm(sound.duration, 1 / fps + 1024 / 48000)
    )
      throw Error('Export verification failed. Check the encoder and disk space.')
    renameSync(part, final)
    atomic(join(dir, name + '.srt'), textTrack(cues))
    copyFileSync(voiceFile, join(dir, name + '.wav'))
    atomic(join(dir, name + '.blood.json'), JSON.stringify(p, null, 2))
    const report: Report = {
      projectId: p.id,
      title: p.title,
      seconds,
      width,
      height,
      fps,
      frames,
      renderer: env.renderer + (hw ? ' · VAAPI' : ' · libx264'),
      voice: audio.engine,
      cast: audio.voices,
      elapsed: (performance.now() - begin) / 1000 + (opts.planning ?? 0),
      render: (performance.now() - start) / 1000,
      audio: audio.elapsed,
      planning: opts.planning ?? 0,
      cacheHits: audio.cached,
      notes: audio.notes,
    }
    atomic(join(dir, 'report.json'), JSON.stringify(report, null, 2))
    return {
      files: [name + '.mp4', name + '.srt', name + '.wav', name + '.blood.json', 'report.json'].map((file) =>
        outputFile(id, file),
      ),
      report,
    }
  } catch (e) {
    proc.stdin.destroy()
    proc.kill('SIGTERM')
    await completed
    rmSync(part, { force: true })
    if (err) throw Error(err)
    throw e
  } finally {
    stage.close()
  }
}
