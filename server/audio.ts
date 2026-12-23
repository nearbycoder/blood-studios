import { readFileSync, existsSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { type Project, type Soundtrack, type Word, clamp, total, shotStart } from '../src/core/types'
import { voices, chooseVoice, audioKey } from '../src/core/sound'
import { atomic, clips, mixes, digest, py, installed, type Update } from './paths'
import { mixTracks, rate } from './score'

type Take = { duration: number; time: number; words: [string, number, number][] }
function wave(samples: Int16Array) {
  const size = samples.length * 2
  const h = Buffer.alloc(44)
  h.write('RIFF')
  h.writeUInt32LE(size + 36, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(2 * rate, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(size, 40)
  return Buffer.concat([h, Buffer.from(samples.buffer, samples.byteOffset, size)])
}

function fit(file: string, speed: number) {
  if (speed === 1) {
    const raw = readFileSync(file)
    if (raw.readUInt32LE(24) !== rate || raw.toString('ascii', 36, 40) !== 'data')
      throw Error('Unexpected speech format')
    return new Int16Array(raw.buffer, raw.byteOffset + 44, (raw.length - 44) / 2)
  }
  const filters = []
  while (speed > 2) {
    filters.push('atempo=2')
    speed /= 2
  }
  filters.push('atempo=' + speed)
  const result = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      file,
      '-af',
      filters.join(','),
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      'pipe:1',
    ],
    { maxBuffer: 40 * 1024 * 1024 },
  )
  if (result.status !== 0) throw Error(result.stderr?.toString() || 'Audio retiming failed')
  return new Int16Array(result.stdout.buffer, result.stdout.byteOffset, result.stdout.length / 2)
}
function envelope(pcm: Float32Array | Int16Array, n: number) {
  const size = pcm.length / n
  const result: number[] = []
  for (let i = 0; i < n; i++) {
    let peak = 0
    for (let k = Math.floor(i * size); k < Math.floor((i + 1) * size); k++)
      peak = Math.max(peak, Math.abs(pcm[k]))
    const factor = pcm instanceof Int16Array ? 1 / 32768 : 2.6
    result.push(+clamp((peak * factor) ** 0.76).toFixed(3))
  }
  return result
}
export function timedWords(text: string, duration: number): [string, number, number][] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const weights = words.map((w) => Math.sqrt(w.length) + (/[.!?,]$/.test(w) ? 0.88 : 0))
  const unit = duration / weights.reduce((s, t) => s + t, 0)
  let t = 0
  return words.map((w, i) => {
    const start = t
    t += weights[i] * unit
    return [w, start, t]
  })
}
function engineFor(p: Project) {
  const engine = p.audio.engine,
    available = installed()
  if (!p.shots.some((s) => s.text.trim()) || engine === 'silent') return 'silent'
  if (engine === 'auto') {
    if (available.neutts) return 'neutts'
    if (available.kokoro) return 'kokoro'
    return 'silent'
  }
  if (!available[engine])
    throw Error(
      engine === 'neutts'
        ? 'Install NeuTTS Mini 1 after accepting the terms on Hugging Face.'
        : 'Kokoro is missing. Run bash scripts/setup.sh.',
    )
  return engine
}
export function soundtrack(p: Project, progress: Update = () => {}, cold = false): Soundtrack {
  const start = performance.now()
  const engine = engineFor(p),
    seconds = total(p)
  const id = digest(['audio-v3', engine, audioKey(p)])
  const dest = join(mixes, id + '.wav'),
    meta = join(mixes, id + '.json')
  if (!cold && existsSync(meta) && existsSync(dest)) {
    const prev: Soundtrack = JSON.parse(readFileSync(meta, 'utf8'))
    return {
      ...prev,
      cached: p.shots.filter((s) => s.text.trim()).length,
      elapsed: (performance.now() - start) / 1000,
    }
  }
  const notes: string[] = []
  if (engine === 'silent' && p.audio.engine === 'auto' && p.shots.some((s) => s.text.trim()))
    notes.push(
      'No speech model installed. This export includes timed captions, music and effects without spoken narration.',
    )
  const requests = p.shots
    .map((s, i) => {
      const voice = chooseVoice(p, engine, s.voice)
      const language = voices[voice][2]
      if (engine === 'neutts' && language === 'ja' && !installed().japanese)
        throw Error('Install the Japanese dictionary with scripts/models.py japanese.')
      const key = digest(['voice-v1', engine, voice, s.text])
      return {
        key,
        text: s.text.trim(),
        voice,
        language,
        file: join(clips, key + '.' + process.pid + '.part.wav'),
        line: i,
        save: join(clips, key + '.wav'),
        meta: join(clips, key + '.json'),
      }
    })
    .filter((r) => r.text && engine !== 'silent')
  const generate = [
    ...new Map(
      requests.filter((q) => cold || !existsSync(q.save) || !existsSync(q.meta)).map((q) => [q.key, q]),
    ).values(),
  ]
  if (generate.length) {
    progress(
      0.06,
      'Recording ' + generate.length + ' lines with ' + (engine === 'neutts' ? 'NeuTTS Mini 1' : 'Kokoro'),
    )
    const lines =
      generate
        .map((r) => JSON.stringify({ file: r.file, text: r.text, voice: r.voice, language: r.language }))
        .join('\n') + '\n'
    const result = spawnSync(py, ['server/speech.py', engine], {
      input: lines,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: 300000,
      env: { ...process.env, HF_HUB_OFFLINE: '1', NEUTTS_TELEMETRY: '0' },
    })
    try {
      if (result.status !== 0)
        throw Error(
          'Speech worker failed. ' +
            (result.error?.message || result.stderr?.slice(-540) || 'Check the local model installation.'),
        )
      const meta: Take[] = result.stdout
        .split('\n')
        .filter((l) => l.startsWith('{"words"'))
        .map((l) => JSON.parse(l))
      if (meta.length !== generate.length) throw Error('Missing speech timings')
      generate.forEach((q, i) => {
        renameSync(q.file, q.save)
        atomic(q.meta, JSON.stringify(meta[i]))
      })
    } finally {
      for (const q of generate) rmSync(q.file, { force: true })
    }
  }
  progress(0.62, 'Aligning dialogue and captions')
  const speech = new Float32Array(Math.round(seconds * rate))
  const words: Word[] = []
  if (engine === 'silent') {
    p.shots.forEach((s, i) => {
      const offset = shotStart(p, i)
      for (const [text, start, end] of timedWords(s.text, s.seconds))
        words.push({ text, start: start + offset, end: end + offset })
    })
  }
  for (const r of requests) {
    const take: Take = JSON.parse(readFileSync(r.meta, 'utf8'))
    const shot = p.shots[r.line]
    const gap = Math.min(0.34, shot.seconds * 0.11)
    const speed = Math.max(p.audio.rate, take.duration / (shot.seconds - gap))
    if (speed > 1.34)
      notes.push(
        'Shot ' +
          (r.line + 1) +
          ' needs ' +
          speed.toFixed(2) +
          '× speech. Shorten the line or extend the shot.',
      )
    const pcm = fit(r.save, speed),
      duration = pcm.length / rate
    const begin = shotStart(p, r.line)
    const offset = begin + clamp((shot.seconds - duration) * 0.33, 0.02, 0.38)
    const at = Math.round(offset * rate),
      length = Math.min(pcm.length, Math.floor((begin + shot.seconds - offset) * rate))
    let sum = 0,
      peak = 0
    for (const v of pcm) {
      sum += v * v
      peak = Math.max(peak, Math.abs(v))
    }
    const normalize = Math.min(4100 / Math.max(1, Math.sqrt(sum / pcm.length)), 30200 / Math.max(peak, 1), 5)
    for (let i = 0; i < length && i + at < speech.length; i++) {
      speech[at + i] = ((normalize * pcm[i]) / 32768) * clamp(Math.min(i / 130, (length - i) / 320))
    }
    const src = take.words.length ? take.words : timedWords(r.text, take.duration)
    const scale = duration / take.duration
    for (const [text, a, b] of src) {
      if (!text.trim()) continue
      words.push({ text, start: offset + a * scale, end: Math.min(begin + shot.seconds, offset + b * scale) })
    }
  }
  progress(0.82, 'Mixing score and effects')
  const pcm = mixTracks(p, speech)
  atomic(dest, wave(pcm))
  const summary: Soundtrack = {
    id,
    engine,
    seconds,
    url: '/mixes/' + id + '.wav',
    words,
    notes,
    voices: [...new Set(requests.map((r) => voices[r.voice][0]))],
    envelope: envelope(speech, Math.ceil(seconds * 50)),
    peaks: envelope(pcm, Math.ceil(seconds * 32)),
    elapsed: (performance.now() - start) / 1000,
    cached: requests.length - generate.length,
  }
  atomic(meta, JSON.stringify(summary))
  return summary
}
