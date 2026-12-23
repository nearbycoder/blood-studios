import {
  type Project,
  type Actor,
  type Shot,
  type Camera,
  type Motion,
  type Finish,
  clamp,
  looks,
  motions,
  textures,
  sets,
} from '../src/core/types'
import { findKind, createAsset, paints, actors } from '../src/core/director'
import { changeSeconds, setBackground } from '../src/core/edit'
import { parseProject } from '../src/core/validate'
import { voices } from '../src/core/sound'
import { compile } from '../src/graphics/scene'
import { infer, designObject } from './director'
import { installed, type Update } from './paths'

const has = (text: string, word: string) =>
  new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(text)
const any = <T extends string>(choices: readonly T[], text: string) =>
  choices.find((choice) => has(text, choice))
const cameraMoves = ['push', 'pull', 'orbit', 'wide', 'close', 'hold', 'rise', 'left', 'right'] as const
type Move = (typeof cameraMoves)[number]
function cameraMove(s: Shot, move: Move) {
  const start = [...s.from] as Camera
  const end = [...s.from] as Camera
  switch (move) {
    case 'push':
      end[5] *= 0.76
      break
    case 'pull':
      end[5] *= 1.26
      break
    case 'orbit':
      start[3] -= 25
      end[3] += 25
      break
    case 'wide':
      start[5] *= 1.3
      end[5] *= 1.2
      break
    case 'close':
      start[5] *= 0.61
      end[5] *= 0.55
      start[1] += 0.24
      end[1] += 0.25
      break
    case 'hold':
      break
    case 'rise':
      end[1] += 0.63
      break
    case 'left':
      end[0] -= 0.97
      break
    case 'right':
      end[0] += 0.97
      break
  }
  start[5] = clamp(start[5], 0.12, 200)
  end[5] = clamp(end[5], 0.12, 200)
  s.from = start
  s.to = end
}
function parseMotion(t: string): Motion | undefined {
  if (/\b(wav(?:e|es|ing)|greet|saying hi)\b/i.test(t)) return 'Wave'
  if (/\b(walk\w*|stroll\w*)\b/i.test(t)) return 'Walk'
  if (/\b(jump\w*|leap\w*|hop\w*)\b/i.test(t)) return 'Jump'
  if (/\b(chop\w*|swing\w* (?:his |her |the )?(?:axe|hatchet))\b/i.test(t)) return 'Chop'
  if (/\b(fall over|falls over|tip over)\b/i.test(t)) return 'Timber'
  if (/\b(spin\w*|twirl\w*|turn around)\b/i.test(t)) return 'Spin'
  if (/\b(nod\w*)\b/i.test(t)) return 'Nod'
  if (/\b(stop moving|stand still|freeze)\b/i.test(t)) return 'Still'
  return any(motions, t)
}
function languageFallback(p: Project, index: number, prompt: string, visible: Actor[]) {
  const tags = [
    'keep',
    '2D',
    '3D',
    ...looks,
    ...motions,
    ...cameraMoves,
    'warmer',
    'cooler',
    'brighter',
    'darker',
  ]
  const grammar = 'root ::= ' + tags.map((x) => JSON.stringify(x)).join(' | ')
  const tag = infer(
    'Choose the single closest supported animation direction. Use keep if there is no relevant match. Options: ' +
      tags.join(', '),
    'Current scene: ' +
      p.shots[index].name +
      ', cast: ' +
      visible.map((a) => a.name).join(', ') +
      '. Request: ' +
      prompt,
    p.seed,
    35,
    grammar,
  )
  return tag
}
function surface(p: Project, s: Shot, a: Actor, t: string, color?: string) {
  const builder = compile(p)
  const slots = builder.materials.filter((m) => m.owner === a.id)
  const alias = /waistcoat|vest|coat|jacket/i.test(t)
    ? 'Waistcoat'
    : /hair|curls|wig/i.test(t)
      ? 'Curls'
      : /trousers|pants/i.test(t)
        ? 'Breeches'
        : /glasses/i.test(t)
          ? 'Spectacles'
          : /scarf/i.test(t)
            ? 'Neckerchief'
            : ''
  const slot = slots.find((m) => has(t, m.name)) ?? slots.find((m) => m.name === alias) ?? builder.primary(a)
  if (!slot) return
  const m = builder.finishFor(slot, a, s)
  const texture =
    any(textures, t) ??
    (/wooden|wood grain|wood texture/i.test(t)
      ? 'Grain'
      : /metallic/i.test(t)
        ? 'Metal'
        : /glossy/i.test(t)
          ? 'Gloss'
          : undefined)
  if (!color && !texture) return
  const f: Finish = {
    color: color ?? m.color,
    texture: texture ?? m.texture,
    roughness: m.roughness,
    detail: m.detail,
  }
  s.finishes ??= {}
  ;(s.finishes[a.id] ??= {})[m.name] = f
  return a.name + ' · ' + m.name
}

export function revise(
  original: Project,
  index: number,
  prompt: string,
  update: Update = () => {},
  retry = true,
): { project: Project; notes: string[]; elapsed: number } {
  const start = performance.now()
  const p = structuredClone(original),
    s = p.shots[index]
  if (!s) throw Error('That scene does not exist.')
  update(0.13, 'Reading scene ' + (index + 1))
  const notes: string[] = []
  const quoted = prompt.match(/[“"]([^”"]+)[”"]/u)
  const text = prompt.replace(quoted?.[0] ?? '', '')
  const lower = text.toLowerCase()
  const cast = p.actors.filter((a) => a.kind !== 'world' && !a.art)
  const visible = cast.filter((a) => !s.hidden.includes(a.id) && !a.hidden)
  const kind = findKind(lower)
  const target =
    cast.find((a) => has(text, a.name) || has(text, a.id)) ??
    cast.find((a) => kind && a.kind === kind) ??
    cast.find((a) => a.name.split(' ')[0].length > 2 && has(text, a.name.split(' ')[0])) ??
    visible.find((a) => actors.includes(a.kind)) ??
    visible[0]
  const medium = any(['2D', '3D'] as const, text)
  if (medium) {
    s.mode = medium
    notes.push(medium)
  }
  const style = any(looks, text)
  if (style) {
    s.look = style
    notes.push(style)
  }
  const setting = any(sets, text)
  if (
    setting &&
    /background|set (it |the scene )?(in|to|on)|backdrop|environment|(?:scene|shot|animation) (?:in|on)|move .+ to/i.test(
      text,
    )
  ) {
    setBackground(p, index, setting)
    notes.push(setting)
  }
  if (/\b(warm\w*|golden hour|sunset light\w*)\b/i.test(text)) {
    s.light = { ...s.light, tint: '#ffaf6e', elevation: 26, energy: 1.17 }
    notes.push('Warm light')
  }
  if (/\b(cooler|cool light\w*|moonlit|moonlight|night\w*|at dusk)\b/i.test(text)) {
    s.light = { ...s.light, tint: '#99c5ff', elevation: 31, energy: 0.78, ambient: 0.65 }
    notes.push('Cool light')
  }
  if (/brighter|brighten|more light/i.test(text)) {
    s.light = { ...s.light, energy: 1.46, ambient: 1.19 }
    notes.push('Brighter light')
  }
  if (/darker|dim light|darken/i.test(text)) {
    s.light = { ...s.light, energy: 0.53, ambient: 0.47 }
    notes.push('Dim light')
  }
  const lens: Move | undefined = /zoom in|push|dolly in|move closer/i.test(text)
    ? 'push'
    : /zoom out|pull|dolly out/i.test(text)
      ? 'pull'
      : /close[- ]?up|closer shot/i.test(text)
        ? 'close'
        : /wide(r)? (angle|view|shot)/i.test(text)
          ? 'wide'
          : /still camera|static camera|lock (the )?camera/i.test(text)
            ? 'hold'
            : /pan left/i.test(text)
              ? 'left'
              : /pan right/i.test(text)
                ? 'right'
                : /camera rise/i.test(text)
                  ? 'rise'
                  : /orbit|circle (the|around)/i.test(text)
                    ? 'orbit'
                    : undefined
  if (lens) {
    cameraMove(s, lens)
    notes.push('Camera ' + lens)
  }
  const duration = text.match(/\b([0-9]+(?:\.[0-9]+)?)\s*(?:s|seconds?|secs?)\b/i)
  if (duration) {
    changeSeconds(p, index, +duration[1])
    notes.push(s.seconds.toFixed(1) + 's')
  }
  const voice = any(Object.keys(voices), text)
  if (voice) {
    s.voice = voice
    notes.push(voices[voice as keyof typeof voices][0])
  }
  if (quoted && /narrat|voice|dialog|say|line|script|speak/i.test(text)) {
    s.text = quoted[1].slice(0, 1000)
    notes.push('Updated narration')
    if (target && /say|speak/i.test(text)) s.speaker = target.id
  } else if (/narrat|script|rewrite|rephrase|dialog|voiceover|shorten.*line/i.test(text)) {
    update(0.58, 'Rewriting this line')
    s.text = infer(
      'Revise the single line of spoken narration according to the request. Return only the words to speak without a label, quotation marks or markdown. Respect the facts and story. At most ' +
        Math.max(2, Math.floor(s.seconds * 2.5)) +
        ' words.',
      'Film: ' +
        p.title +
        '\nBefore: ' +
        (p.shots[index - 1]?.text ?? '') +
        '\nLine to edit: ' +
        s.text +
        '\nNext: ' +
        (p.shots[index + 1]?.text ?? '') +
        '\nDirection: ' +
        prompt,
      p.seed + index,
      Math.ceil(s.seconds * 8 + 50),
    )
      .replace(/^["“]|["”]$/g, '')
      .slice(0, 1000)
    notes.push('Revised narration')
  }
  const addition = text.match(/\b(?:add|introduce|include|bring in|put)\s+(.+)/i)?.[1]
  if (addition && !/lighting|sound|motion|zoom|camera|narration|caption|effect/i.test(addition)) {
    update(0.58, 'Adding a prop to the scene')
    const subject = addition.split(/\s+(?:next to|beside|behind|in front|near|to the)\s+/i)[0]
    const k = findKind(subject)
    const a = k ? createAsset(k, subject) : designObject(subject, p.seed)
    a.pose[0] = s.from[0] + (/left/i.test(addition) ? -0.84 : 0.84)
    a.pose[2] = 0.31
    for (let m = 6; m < 9; m++) a.pose[m] *= 0.62
    p.actors.push(a)
    p.shots.forEach((other) => {
      if (s !== other) other.hidden.push(a.id)
    })
    notes.push('Added ' + a.name)
  } else if (target) {
    if (/\b(hide|remove|take away|without)\b/i.test(text) && !s.hidden.includes(target.id)) {
      s.hidden.push(target.id)
      notes.push('Hid ' + target.name)
    } else if (/\b(show|bring back|unhide)\b/i.test(text) && s.hidden.includes(target.id)) {
      s.hidden = s.hidden.filter((id) => id !== target.id)
      notes.push('Revealed ' + target.name)
    }
    const action = parseMotion(text)
    if (action) {
      s.actions[target.id] = action
      notes.push(target.name + ' · ' + action)
    }
    const paint = any(Object.keys(paints), text)
    const color = text.match(/#[0-9a-f]{6}/i)?.[0] ?? (paint ? paints[paint] : undefined)
    if (color || /material|texture|metallic|glossy|wooden|felt|plaid|stripes|checkered/i.test(text)) {
      const label = surface(p, s, target, text, color)
      if (label) notes.push(label)
    }
  }
  if (!notes.length && retry && installed().writer) {
    update(0.5, 'Interpreting direction')
    const tag = languageFallback(p, index, prompt, visible)
    if (tag !== 'keep')
      return revise(
        original,
        index,
        tag === 'wide' || tag === 'close'
          ? tag + ' shot'
          : tag === 'left' || tag === 'right'
            ? 'pan ' + tag
            : tag === 'hold'
              ? 'static camera'
              : tag,
        update,
        false,
      )
  }
  if (!notes.length)
    throw Error(
      'Try a camera move, action, material, lighting change, duration, 2D or 3D, new prop, or a narration edit.',
    )
  return { project: parseProject(p), notes: [notes.join(' · ')], elapsed: (performance.now() - start) / 1000 }
}
