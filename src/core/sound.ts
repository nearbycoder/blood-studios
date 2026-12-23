import type { Project, Word, Soundtrack } from './types'
import { clamp } from './types'

export const voices = {
  auto: ['Automatic', 'Match the story', 'en'],
  amelia: ['Amelia', 'English · Storyteller', 'en'],
  oscar: ['Oscar', 'English · Documentary', 'en'],
  camille: ['Camille', 'French', 'fr'],
  louis: ['Louis', 'French', 'fr'],
  chloe: ['Chloe', 'French', 'fr'],
  lucia: ['Lucía', 'Spanish', 'es'],
  diego: ['Diego', 'Spanish', 'es'],
  carmen: ['Carmen', 'Spanish', 'es'],
  jonas: ['Jonas', 'German', 'de'],
  lena: ['Lena', 'German', 'de'],
  felix: ['Felix', 'German', 'de'],
  giulia: ['Giulia', 'Italian', 'it'],
  marco: ['Marco', 'Italian', 'it'],
  rafael: ['Rafael', 'Portuguese', 'pt'],
  beatriz: ['Beatriz', 'Portuguese', 'pt'],
  minji: ['Minji', 'Korean', 'ko'],
  junho: ['Junho', 'Korean', 'ko'],
  mei: ['Mei', 'Chinese', 'zh'],
  hao: ['Hao', 'Chinese', 'zh'],
  wei: ['Wei', 'Chinese', 'zh'],
  haruka: ['Haruka', 'Japanese', 'ja'],
  kenji: ['Kenji', 'Japanese', 'ja'],
  af_heart: ['Heart', 'English · Warm', 'en'],
  af_bella: ['Bella', 'English · Bright', 'en'],
  am_michael: ['Michael', 'English · Narrator', 'en'],
  bm_daniel: ['Daniel', 'English · Measured', 'en'],
  bf_emma: ['Emma', 'English · Reflective', 'en'],
  am_puck: ['Puck', 'English · Playful', 'en'],
} as const
export type Voice = keyof typeof voices
export const compatible = (engine: string, voice: string) =>
  voice === 'auto' || (engine === 'kokoro' ? voice.includes('_') : !voice.includes('_'))
export function chooseVoice(project: Project, engine: string, override?: string) {
  let voice = override || project.audio.voice
  if (voice === 'auto') {
    const topic = [project.set, project.prompt].join(' ')
    if (/(science|space|mars|rocket|engine|history|ancient|documentary|moon|desert)/i.test(topic))
      voice = 'oscar'
    else voice = 'amelia'
  }
  if (!compatible(engine, voice)) {
    if (engine === 'kokoro') voice = voice === 'oscar' ? 'bm_daniel' : 'af_heart'
    else voice = voice.startsWith('am') || voice.startsWith('bm') ? 'oscar' : 'amelia'
  }
  return voice as Voice
}

// This is a dependency key, not the file name. Moving a joint doesn't mean
// that every line of narration needs to be generated again.
export const audioKey = (p: Project) =>
  JSON.stringify([
    p.audio,
    p.prompt,
    p.set,
    p.shots.map((s) => [s.seconds, s.text, s.voice, s.actions, s.hidden]),
    p.actors.map((a) => [a.id, a.motion, a.speed, a.hidden]),
  ])
export const amplitudeAt = (s: Soundtrack | undefined, t: number) => s?.envelope[Math.floor(50 * t)] ?? 0

export type Cue = { start: number; end: number; words: Word[] }
export function groups(words: Word[]) {
  const result: Cue[] = []
  let part: Word[] = []
  words.forEach((w, i) => {
    const next = words[i + 1]
    part.push(w)
    if (
      !next ||
      part.length >= 5 ||
      /[!?.。！？，,]$/.test(w.text) ||
      next.start - w.end > 0.38 ||
      part.map((a) => a.text).join(' ').length + next.text.length > 22
    ) {
      result.push({ start: part[0].start, end: Math.min(w.end + 0.19, next?.start ?? Infinity), words: part })
      part = []
    }
  })
  return result
}
export function textTrack(cues: Cue[]) {
  const tc = (s: number) => {
    const ms = Math.round(s * 1000)
    return new Date(ms).toISOString().slice(11, 23).replace('.', ',')
  }
  return cues
    .map(
      (cue, i) =>
        i +
        1 +
        '\n' +
        tc(cue.start) +
        ' --> ' +
        tc(cue.end) +
        '\n' +
        cue.words.map((w) => w.text).join(' ') +
        '\n',
    )
    .join('\n')
}
export function cueAt(cues: Cue[], t: number) {
  const cue = cues.find((c) => c.start <= t && t < c.end)
  const active = cue?.words.findLastIndex((w) => w.start <= t) ?? -1
  return { cue, active }
}

export function captionSize(width: number, height: number) {
  const w = Math.min(width, Math.round(height * 0.79))
  return [w, Math.ceil(w * 0.36)] as const
}
export function drawCaption(
  ctx: CanvasRenderingContext2D,
  cue: Cue,
  active: number,
  p: Project,
  width: number,
  height: number,
  face = 'Inter Variable',
) {
  const opt = p.captions,
    w = width,
    h = height
  const wordList = cue.words.map((w) => w.text)
  const high = opt.mode === 'Highlight'
  const fs = clamp(Math.round(w * 0.068 * opt.size), 8, h * 0.282)
  const max = w * 0.838
  const space = fs * 0.255
  ctx.save()
  ctx.font = (high ? '850 ' : '740 ') + fs + 'px "' + face + '", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.lineJoin = 'round'
  const lines: { i: number; width: number; text: string }[][] = [[]]
  for (const [i, text] of wordList.entries()) {
    const width = ctx.measureText(text).width
    const last = lines.at(-1)!
    if (lines.length < 2 && last.length && last.reduce((s, c) => s + c.width + space, 0) + width > max)
      lines.push([])
    lines.at(-1)!.push({ i, width, text })
  }
  lines.forEach((line, n) => {
    const total = line.reduce((s, a) => s + a.width + space, 0) - space
    const k = Math.min(1, max / Math.max(total, 1))
    let x = -total / 2
    const y = h * 0.5 + (n - (lines.length - 1) * 0.5) * fs * 1.27
    ctx.save()
    ctx.translate(w * 0.5, y)
    ctx.scale(k, 1)
    if (opt.mode === 'Classic') {
      ctx.fillStyle = 'rgba(15,16,22,.82)'
      ctx.beginPath()
      ctx.roundRect(x - fs * 0.34, -fs * 0.665, total + fs * 0.68, fs * 1.284, fs * 0.192)
      ctx.fill()
    }
    for (const word of line) {
      if (opt.mode !== 'Classic') {
        ctx.lineWidth = fs * (high ? 0.154 : 0.106)
        ctx.strokeStyle = 'rgba(20,15,20,.94)'
        ctx.shadowColor = 'rgba(21,9,3,.48)'
        ctx.shadowOffsetY = fs * 0.081
        ctx.shadowBlur = fs * 0.081
        ctx.strokeText(word.text, x, 0)
        ctx.shadowColor = 'transparent'
      }
      ctx.fillStyle = high && word.i === active ? opt.accent : '#ffffff'
      ctx.fillText(word.text, x, 0)
      x += word.width + space
    }
    ctx.restore()
  })
  ctx.restore()
}
