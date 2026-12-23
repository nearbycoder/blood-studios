import { assemble, placements, proceduralModel } from './assemble'
import { spawnSync } from 'node:child_process'
import { type Brief, actors, air, byTopic, trajectory } from '../src/core/director'
import { type Plan, type Beat, buildFilm } from './staging'
import { catalog, matches, onScreenChange, resolveCast, settingFor, stockActor, type Casting } from './cast'
import { newLayer } from '../src/graphics/art'
import { parseProject } from '../src/core/validate'
import { type Actor, type Motion, type SetName, clamp, shapes, sets, scores } from '../src/core/types'
import { voices, type Voice } from '../src/core/sound'
import { installed, llama, model, type Update } from './paths'

const alternatives = (xs: readonly string[]) => xs.map((x) => JSON.stringify(x)).join(' | ')
const actions: Motion[] = [
  'Idle',
  'Walk',
  'Wave',
  'Jump',
  'Spin',
  'Float',
  'Sway',
  'Explain',
  'Hover',
  'Nod',
  'Look up',
  'Look down',
  'Launch',
  'Pop in',
]
const lenses = ['wide', 'close', 'arc', 'pull', 'push', 'rise']
const clean = (s: string) =>
  s
    .replace(/<\|[^>]*\|>/g, '')
    .replace(/\s*\[end of text\]\s*$/i, '')
    .trim()
export function infer(system: string, message: string, seed: number, limit: number, grammar?: string) {
  if (!installed().writer) throw Error('Local writer missing. Run bash scripts/setup.sh, or use Script mode.')
  const prompt =
    '<|im_start|>system\n' +
    system +
    '<|im_end|>\n<|im_start|>user\n' +
    clean(message) +
    '<|im_end|>\n<|im_start|>assistant\n' +
    (model.includes('qwen9') ? '<think>\n\n</think>\n\n' : '')
  const cmd = [
    '-m',
    model,
    '-ngl',
    process.env.BLOOD_GPU_LAYERS ?? '99',
    '-t',
    '8',
    '-c',
    '8192',
    '-n',
    String(limit),
    '--no-display-prompt',
    '--no-conversation',
    '--no-warmup',
    '--no-escape',
    '--seed',
    String(seed),
    '--temp',
    grammar ? '.43' : '.57',
    '--repeat-penalty',
    '1.06',
    '--top-p',
    '.92',
    ...(grammar ? ['--grammar', grammar] : []),
    '-p',
    prompt,
  ]
  const run = spawnSync(llama, cmd, {
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: process.cwd() + '/.tools/llama:' + (process.env.LD_LIBRARY_PATH ?? ''),
    },
  })
  if (run.status !== 0)
    throw Error(
      'Story model failed. ' + (run.error?.message || run.stderr?.slice(-420) || 'Check llama.cpp.'),
    )
  const output = clean(run.stdout)
  if (!output) throw Error('The local writer returned no text.')
  return output
}

export function designObject(input: string, seed: number): Actor {
  const ready = proceduralModel(input)
  if (ready) return ready
  const tags = (s: string) => alternatives(s.split(' '))
  const grammar = [
    'root ::= name "\\n" body ("\\n" item){2,8}',
    'name ::= [A-Za-z] [a-zA-Z0-9 ]{1,20}',
    'number ::= [1-9] [0-9]? | "1" [0-5] [0-9]',
    'shape ::= ' + alternatives(shapes),
    'material ::= ' + tags('Smooth Felt Grain Metal Woven Speckles Gloss Light Stone Stripes Check'),
    'place ::= ' + alternatives(placements),
    'action ::= ' + tags('Rigid Sway Flap Turn Blink'),
    'tint ::= "#" [0-9a-fA-F]{6}',
    'body ::= shape "|" tint "|" number " " number " " number "|" material',
    'item ::= name "|" place "|" body "|" action',
  ].join('\n')
  const prompt = `Build a single recognizable model: ${input}.
Line 1: model name
Line 2: main body. Format shape|#RRGGBB|width height depth|material
After that, one row per DISTINCT FEATURE, from 2 to 7 rows. Format name|place|shape|#RRGGBB|width height depth|material|action
Body dimensions are between 10 and 100, largest axis 100. Feature sizes use the SAME units. All are full dimensions before rotation. Use sensible proportions! Parts connect to the body or are duplicated automatically based on place.
Placements making ONE part: top bottom left right front back head mouth beak tail roof rim handle
Placements creating automatic PAIRS of the feature (give the size of ONE): feet arms wings fins ears horns eyes
Repeating groups: spots, wheels, tentacles. Only one line for each of those, ONE line for all eyes. Only living creatures have eyes. Shapes: ball box cylinder cone capsule gem ring leaf wedge frustum. Materials: Smooth Felt Grain Metal Woven Speckles Gloss Light Stone Stripes Check. Actions: Rigid Sway Flap Turn Blink. Avoid unrequested decoration.
Example for a frog:
Little Frog
ball|#64B536|100 74 72|Speckles
Eye|eyes|ball|#211102|17 18 15|Gloss|Blink
Foot|feet|ball|#8BD847|34 12 29|Smooth|Rigid
Belly|front|ball|#DBEDC3|67 51 15|Felt|Rigid
Now design: ${input}`
  const description = infer(
    'You design charming miniatures with readable silhouettes. Use the exact data format. End as soon as the object is complete.',
    prompt,
    seed,
    512,
    grammar,
  )
  return assemble(input, description)
}
export function scriptLines(text: string, target: number, verbatim = false) {
  let lines = text
    .trim()
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (!verbatim)
    lines = lines
      .map((l) =>
        l
          .replace(/^\s*(?:[-*]+|(?:shot|scene|beat|line)?\s*\d{1,2}[.):\-])\s*/i, '')
          .replaceAll('**', '')
          .replace(/^"(.+)"$/, '$1'),
      )
      .filter((x) => !/^.{0,28}:$/.test(x))
  const sentences = lines.flatMap((l) => l.split(/(?<=[.!?。！？])\s+(?=[A-Z“"0-9])/)).filter(Boolean)
  let result = sentences.flatMap((s) => {
    const t = s.split(/\s+/)
    return t.length <= 31
      ? [s]
      : Array.from({ length: Math.ceil(t.length / 22) }, (_, i) => t.slice(i * 22, i * 22 + 22).join(' '))
  })
  if (!result.length) throw Error('There was no script to animate.')
  // Greedy adjacent grouping keeps every spoken word and sentence order.
  while (result.length > target) {
    let idx = 0
    for (let i = 1; i < result.length - 1; i++)
      if (result[i].length + result[i + 1].length < result[idx].length + result[idx + 1].length) idx = i
    result.splice(idx, 2, result[idx] + ' ' + result[idx + 1])
  }
  if (result.some((r) => r.length > 640))
    throw Error('This script needs more time. Shorten it or increase the duration.')
  return result
}

function draft(b: Brief, num: number) {
  const story =
    b.format === 'Story'
      ? 'Write an original, entertaining micro-story. Give an original character a clear goal, a visible obstacle and a surprising, earned resolution. Use concrete actions and details.'
      : b.format === 'Explainer'
        ? 'Write an accurate educational explanation. Explain the actual mechanism step by step, with a memorable detail.'
        : 'Choose a narrative or an educational explanation to suit the brief. Respect the requested tone.'
  const lang = voices[b.voice as Voice]?.[2] ?? 'en'
  const words = Math.round(b.seconds * 2.26)
  return infer(
    `You are the careful, curious writer of an animated short. ${story} Make each sentence advance the same idea. For factual subjects, correct common misconceptions and avoid unsourced numbers, quotations or anecdotes. No metaphors, greetings, comparisons to magic, vague conclusions or calls to subscribe. Begin with the most interesting detail or a sharp question. Finish with a payoff. Return ONLY spoken narration, no headings, timestamps, directions, names of speakers, numbers before lines, or markdown. Output language: ${lang}.`,
    `Write ${num} connected beats, one short sentence per line, with about ${Math.round(words / num)} words per beat. Aim for ${words} words total. Brief:\n${b.prompt}`,
    b.seed,
    Math.ceil(words * 2.5) + 120,
  )
}
function propose(b: Brief, script: string) {
  const grammar = [
    'root ::= subject ("\\n" subject){0,4}',
    'subject ::= name "|" kind',
    'name ::= [A-Za-z] [a-zA-Z0-9 -]{1,31}',
    'kind ::= ' + alternatives([...catalog, 'custom']),
  ].join('\n')
  const source = b.format === 'Script' ? script : b.prompt
  const prompt = `Identify only the foreground characters and important tangible objects explicitly mentioned in the brief. One per line, using the exact noun phrase with any color or material as written. Skip locations, time of day, metaphors and ideas. Choose custom whenever the asset catalog lacks the exact object. A setting is a backdrop. No extras.
Format is noun phrase|exact catalog asset ID or custom
Catalog: ${catalog.join(', ')}
Examples:
origami crane|custom
blue robot|robot
honeybee|bee
Now cast the following brief:
${source}`
  return infer(
    'You are casting a miniature animated film. Be literal and concise.',
    prompt,
    b.seed,
    152,
    grammar,
  ).split('\n')
}

function direct(b: Brief, lines: string[], subjects: Casting[]) {
  const keys = subjects.map((_, i) => 'ABCDEFG'[i])
  const grammar = [
    'root ::= title "\\n" world "|" music "|" speaker ("\\n" cut){' + lines.length + '}',
    'title ::= [A-Za-z0-9] [^|\\n\\r]{1,42}',
    'world ::= ' + alternatives(sets),
    'music ::= ' + alternatives(scores),
    'speaker ::= "amelia" | "oscar"',
    'item ::= ' + alternatives(keys),
    'action ::= ' + alternatives(actions),
    'angle ::= ' + alternatives(lenses),
    "label ::= [A-Za-z0-9] [a-zA-Z0-9 ?!'-]{1,23}",
    'cut ::= item "|" ("-" | item) "|" action "|" angle "|" label',
  ].join('\n')
  const prompt = `Source brief: ${b.prompt.slice(0, 400)}
First line is a memorable short film title only.
Next line set|score|narrator. Sets: ${sets.join(', ')}. Scores: Meadow, Orbit, Pulse, Wonder. Amelia narrates lively stories. Oscar narrates documentaries.
Then exactly ${lines.length} cuts, one per numbered beat. Format: lead ID|second ID or -|action|camera|scene title. Choose assets from the cast by letter. Show the subject of each line. Include the partner during interactions. Use varied camera angles and concise, unique scene titles, two to four words.
Cast: ${subjects.map((a, i) => keys[i] + ' = ' + a.label).join(', ')}.
Actions: ${actions.join(', ')}. Choose actions according to the narration. Use Launch only on rockets. Camera: ${lenses.join(', ')}.
Story beats:\n${lines.map((line, i) => i + 1 + '. ' + line).join('\n')}`
  const result = infer(
    'Direct a short film. Follow the data format precisely. No commentary.',
    prompt,
    b.seed,
    108 + lines.length * 37,
    grammar,
  )
  const [title, head, ...cuts] = result.split('\n')
  if (cuts.length !== lines.length || !head) throw Error('Incomplete shot list.')
  const [setting, music, voice] = head.split('|')
  const beats: Beat[] = lines.map((text, i) => {
    const [main, other, action, lens, name] = cuts[i].split('|')
    if (!keys.includes(main) || !name || !lens) throw Error('Incomplete camera directions.')
    return {
      focus: keys.indexOf(main),
      partner: other === '-' ? undefined : keys.indexOf(other),
      action: action as Motion,
      lens,
      text,
      name: name.trim(),
    }
  })
  return {
    title:
      title
        .replaceAll('*', '')
        .replace(/^(?:line 1|title|A)\s*[:.\-]\s*/i, '')
        .trim() || 'A short film',
    set: setting as SetName,
    score: music as Plan['score'],
    voice,
    beats,
  }
}
function simplePlan(b: Brief, lines: string[], subjects: Casting[]) {
  const set = settingFor(b.prompt)
  const beats: Beat[] = lines.map((text, i) => {
    const focus = Math.max(
      0,
      subjects.findIndex((a) => matches(a, text)),
    )
    return { focus, action: trajectory(text, subjects[focus].kind), text, lens: lenses[i % lenses.length] }
  })
  return {
    title: lines[0].slice(0, 38),
    set,
    score: set === 'Space' ? ('Orbit' as const) : ('Wonder' as const),
    voice: 'auto',
    beats,
  }
}
export function alignShots(beats: Beat[], cast: Casting[], set: SetName = 'Studio') {
  const used = new Set<string>()
  const initialSize = cast.length
  for (const [i, b] of beats.entries()) {
    const reveal = onScreenChange(b.text, set)
    if (reveal && cast.length < 10 && !cast.some((a) => a.kind === reveal.kind)) {
      cast.push({
        kind: reveal.kind,
        label: reveal.appearance[0].toUpperCase() + reveal.appearance.slice(1),
        appearance: reveal.appearance,
      })
    }
    const direct = cast.flatMap((a, j) => (matches(a, b.text) ? [j] : []))
    if (direct.length && !direct.includes(b.focus)) b.focus = direct[0]
    if (direct.some((j) => j !== b.focus)) b.partner = direct.find((j) => j !== b.focus)
    if (b.partner === b.focus || b.partner === -1) b.partner = undefined
    if (b.partner === undefined && initialSize === 2 && b.focus < 2 && i % 3 !== 2 && b.lens !== 'close')
      b.partner = 1 - b.focus
    if (reveal) {
      const target = cast.findIndex((a) => a.kind === reveal.kind)
      const lead = cast.findIndex((a, j) => j !== target && matches(a, reveal.before))
      const source = lead >= 0 ? lead : beats[i - 1]?.focus
      if (target >= 0 && source !== undefined && source !== target) {
        b.focus = source
        b.partner = target
        if (reveal.change) {
          b.changeAt = clamp(reveal.fraction, 0.28, 0.78)
          b.action = 'Idle'
        } else if (b.lens === 'close') b.lens = 'pull'
      }
    }
    const k = cast[b.focus].kind
    if (!actors.includes(k) && ['Wave', 'Explain', 'Walk', 'Nod', 'Look up', 'Look down'].includes(b.action))
      b.action = air.includes(k) ? 'Float' : 'Sway'
    if (b.action === 'Launch' && k !== 'rocket') b.action = 'Float'
    if (b.action === 'Hover' && ['bee', 'bird', 'dinosaur', 'whale', 'fish', 'butterfly'].includes(k))
      b.action = 'Float'
    if (
      ['Hover', 'Float', 'Spin'].includes(b.action) &&
      actors.includes(k) &&
      !/(fly|float|spin|turn|hover|gravity|orbit)/i.test(b.text)
    )
      b.action = 'Nod'
    if (i && b.lens === beats[i - 1].lens)
      b.lens = lenses[(lenses.indexOf(b.lens) + 1 + (i % (lenses.length - 1))) % lenses.length]
    if (b.name) {
      if (used.has(b.name)) b.name = undefined
      else used.add(b.name)
    }
  }
  return beats
}

function writeScript(b: Brief, num: number, update: Update) {
  if (b.format === 'Script') return b.prompt
  const initial = draft(b, num)
  const count = (s: string) => s.split(/\s+/).length
  const words = Math.round(b.seconds * 2.21)
  const distance = (s: string) => Math.abs(count(s) - words)
  if (b.seconds < 20 || voices[b.voice as Voice]?.[2] !== 'en' || distance(initial) < words * 0.21)
    return initial
  update(0.26, 'Adjusting the pace of the narration')
  const edited = infer(
    'Edit the spoken English narration of this short film. Output only the revised words, with no commentary, headings, timecodes, numbering, or stage directions.',
    `The brief is: ${b.prompt}\nThe narration is ${count(initial)} words, and needs to be about ${words} words. ${count(initial) < words ? 'Expand it with specific, visible details.' : 'Shorten it while keeping the key points.'} Keep the same cast, meaning, and ending. Write ${num} sentences of about ${Math.round(words / num)} words each. Preserve the facts.\n${initial}`,
    b.seed + 1,
    Math.ceil(words * 2.5) + 180,
  )
  return distance(initial) > distance(edited) ? edited : initial
}
export function writeProject(b: Brief, update: Update) {
  const start = performance.now()
  const target = clamp(Math.round(b.seconds / 6.85), 2, 20)
  const verbatim = b.format === 'Script',
    hasWriter = installed().writer
  const notes: string[] = []
  update(0.04, verbatim ? 'Reading your script' : 'Writing narration')
  if (!hasWriter && !verbatim)
    throw Error('Set up the local writer with bash scripts/setup.sh, or paste narration in Script mode.')
  const script = writeScript(b, target, update)
  const lines = scriptLines(script, target, verbatim)
  update(0.38, 'Casting characters and props')
  const proposals = hasWriter ? propose(b, script) : []
  const subjects = resolveCast(b, proposals, script)
  if (!subjects.length && hasWriter && proposals[0]) {
    const phrase = proposals[0].split('|')[0].trim()
    subjects.push({ kind: 'custom', label: phrase, appearance: phrase })
  }
  if (!subjects.length)
    subjects.push({
      kind: 'art',
      label: lines[0].split(/\s+/).slice(0, 4).join(' ').slice(0, 32),
      appearance: '',
    })
  update(0.47, 'Planning ' + lines.length + ' camera shots')
  let plan
  if (hasWriter) {
    try {
      plan = direct(b, lines, subjects)
    } catch (err) {
      if (!/Incomplete (shot|camera)/.test((err as Error).message)) throw err
      plan = simplePlan(b, lines, subjects)
      notes.push('The director used the default camera sequence.')
    }
  } else {
    plan = simplePlan(b, lines, subjects)
    notes.push('Used the local catalog to illustrate your script.')
  }
  plan.set = settingFor(b.prompt, plan.set)
  if (plan.set === 'Orchard' && !/orchard|apples?|trees?|garden|farm/i.test(b.prompt))
    plan.set = subjects.some((a) => a.kind === 'rocket') ? 'City' : byTopic(b.prompt)
  alignShots(plan.beats, subjects, plan.set)
  const cast = subjects.map((item, i) => {
    if (item.kind === 'custom') {
      update(0.64 + (0.25 * i) / subjects.length, 'Modeling ' + item.label)
      const a = designObject(item.label, b.seed + i)
      a.name = item.label
      return a
    }
    if (item.kind === 'art') {
      const a = newLayer('Text', '#ffffff', [0, 1, 0], 2, 0.38)
      a.art!.text = item.label
      a.name = item.label
      return a
    }
    return stockActor(item)
  })
  update(0.92, 'Rigging the cast')
  const project = parseProject(buildFilm(b, { ...plan, cast }))
  if (!verbatim) notes.push('Local draft. Review names, facts and pronunciation before publishing.')
  return { project, notes, elapsed: (performance.now() - start) / 1000 }
}
