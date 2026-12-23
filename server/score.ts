import { type Project, shotStart, clamp } from '../src/core/types'
export const rate = 24000
const tau = Math.PI * 2

// Original per-project score. Short plucked attacks, sustained overtones and
// a quiet bass leave space for speech in the centre of the mix.
export function score(project: Project, mix: Float32Array) {
  const { music, score } = project.audio
  if (!music || score === 'None') return
  const root = score === 'Orbit' ? 45 : score === 'Pulse' ? 38 : 41
  const beat = 60 / (score === 'Wonder' ? 83 : score === 'Pulse' ? 122 : score === 'Orbit' ? 68 : 95)
  const pattern = score === 'Orbit' ? [0, -2, 3, -5] : [0, 5, 9, 7, 0, 9, 5, 7]
  const melody = [7, 12, 16, 19, 16, 14, 12, 7, 14, 16, 14, 12, 9, 7, 4, 7]
  function note(at: number, midi: number, seconds: number, level: number, pad = false) {
    const start = Math.round(at * rate)
    const n = Math.min(mix.length - start, Math.round(rate * seconds))
    const f = (tau * 440 * Math.pow(2, (midi - 69) / 12)) / rate
    const gain = music * level
    const k = Math.exp(-5 / n)
    let decay = 1
    for (let i = 0; i < n; i++) {
      const r = f * i
      const env = decay * Math.min(1, i / (pad ? 2400 : 254), (n - i) / 540)
      const harmonic = pad
        ? Math.sin(1.003 * r) * 0.38 + Math.sin(2.001 * r) * 0.13
        : Math.sin(r * 2.004) * 0.31 + Math.sin(3.009 * r) * 0.088
      mix[start + i] += gain * env * (Math.sin(r) + harmonic)
      decay *= k
    }
  }
  for (let i = 0; i * beat < mix.length / rate; i += 4) {
    const n = root + pattern[(i / 4) % pattern.length],
      m = i % 8 ? 3 : 4
    note(i * beat, n - 5, beat * 7, 0.135, true)
    for (const offset of [0, m, 7, 12]) note(i * beat, n + offset + 7, beat * 5, 0.066, true)
    for (let j = 0; j < 8; j++) {
      if ((i + j) % 13 === 0 || j === 5) continue
      const at = (i + j * 0.5) * beat + 0.009 * (j % 2)
      note(at, n + [0, 7, 12, m + 12, 7, 0, m + 12, 12][j] + 7, 1.35 * beat, 0.073)
      if (i % 12 !== 4 && j % 2 === 0)
        note(at, root + 19 + melody[(i + j / 2) % melody.length], beat * 1.539, 0.086)
    }
  }
}
export function foley(project: Project, mix: Float32Array) {
  const gain = project.audio.effects
  if (!gain) return
  function hit(at: number, pitch: number, hang: number, wood: boolean, volume: number) {
    const start = Math.floor(at * rate),
      max = Math.min(mix.length - start, Math.floor(hang * rate))
    let seed = 43,
      lf = 0
    for (let k = 0; k < max; k++) {
      seed = (1664525 * seed + 1013904223) >>> 0
      const t = k / rate,
        u = k / max
      lf = 0.76 * lf + 0.24 * (seed / 2147483648 - 1)
      const f = pitch * t * tau
      const env = Math.min(1, k / 25) * Math.exp(-u * 8) * (1 - u)
      const tone = wood
        ? Math.sin(f) + 0.55 * Math.sin(f * 2.45) + lf * (4 + 8 * Math.exp(-140 * t))
        : Math.sin(f * (1 - u * 0.41)) + 0.35 * Math.sin(f * 2.046)
      mix[start + k] += volume * gain * env * tone
    }
  }
  project.shots.forEach((s, i) => {
    const start = shotStart(project, i)
    const chop = project.actors.find(
      (a) => !a.hidden && !s.hidden.includes(a.id) && (s.actions[a.id] ?? a.motion) === 'Chop',
    )
    if (chop)
      for (let t = 1.221 / chop.speed; t < s.seconds; t += 2.2 / chop.speed)
        hit(start + t, 152, 0.445, true, 0.32)
    if (s.mode === '2D' && i && project.shots[i - 1].mode !== '2D') hit(start + 0.05, 888, 0.71, false, 0.135)
    if (project.actors.some((a) => s.actions[a.id] === 'Jump')) hit(start + 0.08, 387, 0.46, false, 0.18)
  })
  const pivot = project.tracks['tree/Fall pivot']
  if (pivot?.[3]) {
    const t = pivot[3].time
    hit(t, 49, 1.16, true, 0.44)
    hit(t + 0.216, 92, 0.49, true, 0.176)
    hit(t + 0.494, 176, 0.39, true, 0.17)
  }
  if (['Orchard', 'Forest', 'Field'].includes(project.set)) {
    for (let i = 0; i < mix.length; i += Math.round(6.83 * rate)) {
      for (const shift of [0, 0.188, 0.375])
        for (let j = 0; j < 0.139 * rate; j++) {
          const k = Math.floor(i + rate * (0.832 + shift) + j)
          if (k >= mix.length) break
          const t = j / rate
          mix[k] +=
            gain *
            0.026 *
            Math.sin((Math.PI * t) / 0.139) ** 2 *
            Math.sin(tau * t * (1430 + shift * 565 + 3350 * t))
        }
    }
  }
}
export function mixTracks(project: Project, speech: Float32Array) {
  const other = new Float32Array(speech.length)
  score(project, other)
  foley(project, other)
  let duck = 0
  const pcm = new Int16Array(speech.length)
  for (let i = 0; i < speech.length; i++) {
    duck = Math.max(duck * 0.99961, Math.abs(speech[i]))
    const v = project.audio.gain * speech[i] + other[i] * (1 - 0.39 * clamp(duck * 4))
    const fade = clamp(Math.min(i / (rate * 0.04), (speech.length - i) / (rate * 0.65)))
    pcm[i] = Math.round(32766 * Math.tanh(v * 1.24) * fade)
  }
  return pcm
}
