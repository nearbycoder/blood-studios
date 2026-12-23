import { air, byTopic, createAsset, type Brief } from '../src/core/director'
import { library, type Kind, type SetName } from '../src/core/types'

const aliases: Partial<Record<Kind, RegExp>> = {
  keeper: /\b(orchard keeper|keeper|gardener|woodcutter)s?\b/i,
  earth: /\b(earth|our planet)\b/i,
  moon: /\b(moon|lunar)\b/i,
  planet: /\b(planet|mars|jupiter|saturn|neptune|mercury|venus|uranus|exoplanet)s?\b/i,
  sun: /\b(sun|sunlight|solar|sunshine)\b/i,
  bee: /\b(honey ?bee|bee|bumblebee|pollinator)s?\b/i,
  flower: /\b(bloom|sunflower|flower|seedling|sprout|petal)s?\b/i,
  appleTree: /\bapple trees?\b/i,
  pine: /\b(evergreens?|pines?|trees?)\b/i,
  astronaut: /\b(astronaut|cosmonaut|spacewalker)s?\b/i,
  fox: /\bfox(es)?\b/i,
  rabbit: /\b(rabbits?|bunny|bunnies|hare)\b/i,
  clock: /\b(clocks?|wristwatch(es)?)\b/i,
  lightbulb: /\b(light ?bulbs?)\b/i,
  plane: /\b(airplane|plane|aircraft|jet)s?\b/i,
  boat: /\b(boat|sailboat|vessel|ship)s?\b/i,
  cottage: /\b(house|hut|cabin|cottage)s?\b/i,
  apple: /\bapples?\b/i,
  robot: /\b(robots?|robotic|androids?|bot|rover|unit \d+)\b/i,
  axe: /\b(axe|ax|hatchet)\b/i,
  rock: /\b(rocks?|stone|boulder)\b/i,
  cherries: /\b(cherry|cherries)\b/i,
  bear: /\bbears?\b/i,
  cat: /\b(cats?|kitten|kitty)\b/i,
  bird: /\b(songbirds?|birds?)\b/i,
  butterfly: /\bbutterfl(y|ies)\b/i,
  crystal: /\b(crystal|diamond)s?\b/i,
  balloon: /\b(hot air )?balloons?\b/i,
}
export const catalog = (Object.keys(library) as Kind[]).filter((k) => !['art', 'world', 'custom'].includes(k))
const pattern = (k: Kind) => aliases[k] ?? new RegExp('\\b' + k + '(s|es)?\\b', 'i')
export function settingFor(text: string, fallback: SetName = byTopic(text)): SetName {
  if (
    /\b(on|to|onto|from|across|at) (the )?moon\b|lunar (ground|surface|base|garden)/i.test(text) &&
    !/(orbit|gravity|eclipse)/i.test(text)
  )
    return 'Moon'
  if (/\b(orbit\w*|solar system|outer space|in space|galax\w*|cosmos|black holes?)\b/i.test(text))
    return 'Space'
  if (/\b(oceans?|underwater|reefs?|sea|sea floor|deep sea)\b/i.test(text)) return 'Ocean'
  if (/\b(desert|sahara)\b/i.test(text)) return 'Desert'
  if (/\b(forest|woodland|the woods)\b/i.test(text)) return 'Forest'
  if (/\borchard\b/i.test(text)) return 'Orchard'
  if (/\b(library|bookshop|archive)\b/i.test(text)) return 'Library'
  if (/\b(snow|arctic|polar|iceberg|winter)\b/i.test(text)) return 'Snow'
  if (/\b(city|suburb|skyline|cityscape)\b/i.test(text)) return 'City'
  if (/\b(sunset|dusk)\b/i.test(text)) return 'Sunset'
  if (/\b(meadow|field|pasture|garden)\b/i.test(text)) return 'Field'
  return fallback
}
export type Casting = { kind: Kind; label: string; appearance: string }
const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? []
const stop = new Set([
  'a',
  'an',
  'the',
  'of',
  'for',
  'and',
  'small',
  'big',
  'large',
  'old',
  'young',
  'new',
  'little',
  'lost',
  'first',
  'animated',
  'tiny',
  'magical',
  'cute',
  'cartoon',
  'style',
  'color',
  '3d',
  '2d',
  'in',
  'on',
  'blue',
  'green',
  'red',
  'yellow',
  'orange',
  'pink',
  'white',
  'black',
  'purple',
])
const meaningful = (s: string) => words(s).filter((w) => !stop.has(w))
const occurs = (word: string, text: string) =>
  new RegExp('\\b' + word.replace(/s$/, '') + '(?:s|es)?\\b', 'i').test(text)
const form = (label: string) => label.trim().replace(/^(?:an?|the) /i, '')
const name = (label: string) => label[0].toUpperCase() + label.slice(1)
const omit = (k: Kind, set: SetName, source: string) =>
  (k === 'moon' && set === 'Moon') ||
  (k === 'pine' && /apple tree/i.test(source) && !/\bpine/i.test(source)) ||
  (k === 'apple' && /apple tree/i.test(source) && !/apples?\b(?! tree)/i.test(source))

// Discard invented extras, location stand-ins, and near matches such as
// matching a volcano to a rock. Preserve distinct versions of the same rig.
export function resolveCast(brief: Brief, proposals: string[], narration: string) {
  const source = brief.format === 'Script' ? narration : brief.prompt
  const set = settingFor(source)
  const selected: Casting[] = []
  const add = (kind: Kind, label: string, appearance: string) => {
    if (!label || omit(kind, set, source)) return
    const desc = form(label)
    if (!desc) return
    if (selected.some((a) => a.label.toLowerCase() === desc.toLowerCase())) return
    if (kind === 'custom' && selected.filter((a) => a.kind === 'custom').length >= 3) return
    if (
      kind !== 'custom' &&
      selected.some((a) => a.kind === kind) &&
      !source.toLowerCase().includes(desc.toLowerCase())
    )
      return
    selected.push({ kind, label: name(desc), appearance })
  }
  for (const row of proposals) {
    const [text, guess] = row.split('|')
    const label = form(text)
    const terms = meaningful(label)
    if (!terms.length || !terms.some((word) => occurs(word, source))) continue
    if (
      /^(forest|woods|sky|city|desert|night|snow|library|sea|ocean|field|space|background|landscape|orchard|garden|sunset|room|water|wind|light|darkness|moonlight|sunlight)$/i.test(
        terms.at(-1)!,
      )
    )
      continue
    const exact = catalog.find((k) => pattern(k).test(label) && !omit(k, set, source))
    const kind =
      catalog.includes(guess as Kind) && pattern(guess as Kind).test(label)
        ? (guess as Kind)
        : (exact ?? 'custom')
    if (
      kind === 'custom' &&
      !terms.some((word) => occurs(word, narration)) &&
      terms.length === 1 &&
      !source.toLowerCase().includes(label.toLowerCase())
    )
      continue
    const appears = words(label)
      .filter((t) => occurs(t, source))
      .join(' ')
    add(kind, label, appears)
  }
  function addLiteral(s: string, limit: number) {
    const hits = catalog
      .map((k) => ({ k, match: pattern(k).exec(s) }))
      .filter((h) => h.match !== null)
      .sort((a, b) => a.match!.index - b.match!.index)
    for (const { k, match } of hits) {
      if (selected.length >= limit) break
      if (selected.some((a) => a.kind === k) || omit(k, set, source)) continue
      if (k === 'astronaut' && /pretend.+astronaut/i.test(s)) continue
      const before = s
        .slice(0, match!.index)
        .split(/[.;,!?:]|\b(?:and|or|with|a|an|the|in)\b/i)
        .at(-1)!
        .trim()
        .split(/\s+/)
        .slice(-3)
        .join(' ')
      add(k, library[k], before + ' ' + match![0])
    }
  }
  addLiteral(source, 6)
  if (!selected.length) addLiteral(narration, 3)
  return selected.slice(0, 6)
}
export function matches(item: Casting, text: string) {
  if (item.kind === 'custom') return meaningful(item.label).some((t) => occurs(t, text))
  return pattern(item.kind).test(text)
}

// A draft can introduce a concrete prop in the middle of the story. Require
// a visible action, so references to the Moon, sunlight, or a figure of speech
// do not populate unrelated shots. Handle literal transformations separately.
export function onScreenChange(text: string, set: SetName) {
  const trigger =
    /\b(?:(?:turns?|turned|transform(?:s|ed)?|changes?|changed|morphs?|morphed|unfolds?|unfolded)\s+into|became|becomes?|(?:its|his|her|the) body (?:is|was)|(?:finds?|found|discovers?|discovered|reveals?|revealed|uncover(?:s|ed)?|holds?|held|carried|carries|picked up|picks up|opens?|opened|catches|caught|drops?|dropped|lifts?|lifted|hands?|handed|draws?|drew|grows?|grew))\s+/i.exec(
      text,
    )
  if (!trigger || /\b(?:never|not|didn't|doesn't|couldn't|can't|no)\s*$/i.test(text.slice(0, trigger.index)))
    return
  const change = /\b(into|became|becomes?|body)\b/i.test(trigger[0])
  const rest = text
    .slice(trigger.index + trigger[0].length)
    .split(
      /[.!?;:]|\b(?:beside|under|without|above|behind|like|toward|through|in|on|at|from|by|into|near)\b/i,
    )[0]
  const hit = catalog
    .flatMap((kind) => {
      const item = pattern(kind).exec(rest)
      return item && !omit(kind, set, rest) ? [{ kind, index: item.index, length: item[0].length }] : []
    })
    .sort((a, b) => a.index - b.index || b.length - a.length)[0]
  if (!hit || words(rest.slice(0, hit.index)).length > 5) return
  const appearance = form(rest.slice(0, hit.index + hit.length))
  return {
    kind: hit.kind,
    appearance,
    change,
    before: text.slice(0, trigger.index),
    fraction: (trigger.index + trigger[0].length + hit.index) / text.length,
  }
}
export function stockActor(item: Casting) {
  const a = createAsset(item.kind, item.appearance)
  a.motion = air.includes(a.kind) ? 'Float' : 'Idle'
  a.name = item.label
  return a
}

// Follow explicit changes of place through a story. Passing references, such
// as pointing at a star from a garden, leave the current set in place.
export function nextSetting(text: string, current: SetName): SetName {
  const loc =
    /\b(?:in|into|at|on|through|onto|across|under|inside|above|beneath|around|outside|near|from|over|to|reached|entered)\s+(?:(?:the|a|an|its|our|their|his|her|old|silent|new|snowy|deep|dark|dusty|quiet|open|empty|distant|little|green)\s+){0,3}(outer space|space|orbit|moon|lunar surface|library|forest|ocean|sea|desert|city|orchard|meadow|field|snow|woods|garden)\b/gi
  let result = current
  for (const match of text.matchAll(loc)) {
    if (/^(?:from|near|above|over) /i.test(match[0]) && /moon|space|orbit/i.test(match[1])) continue
    const value = match[1].toLowerCase()
    result =
      value.includes('space') || value === 'orbit'
        ? 'Space'
        : value === 'moon' || value === 'lunar surface'
          ? 'Moon'
          : settingFor('the ' + value, current)
  }
  if (
    /\b(?:reache[ds]|in|into|entered|entering|drift\w*|float\w*|through|across|beyond) (?:the )?(?:earth[’']s |its |stellar |low earth )?orbit\b/i.test(
      text,
    )
  )
    result = 'Space'
  return result
}
