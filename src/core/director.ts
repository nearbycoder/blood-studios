import {
  actor,
  poses,
  library,
  type Project,
  type Kind,
  type SetName,
  type Motion,
  type Look,
  type VoiceEngine,
} from './types'

export type Brief = {
  prompt: string
  seconds: number
  medium: '3D' | '2D' | 'Mixed'
  look: Look
  format: 'Auto' | 'Story' | 'Explainer' | 'Script'
  voice: string
  engine: VoiceEngine
  seed: number
  ratio: Project['ratio']
  fps: number
}
export const defaultBrief: Brief = {
  prompt: '',
  seconds: 90,
  medium: '3D',
  look: 'Storybook',
  format: 'Auto',
  voice: 'auto',
  engine: 'auto',
  seed: 41,
  ratio: '9:16',
  fps: 24,
}
export const actors: Kind[] = ['keeper', 'explorer', 'astronaut', 'robot', 'rabbit', 'fox', 'bear', 'cat']
export const air: Kind[] = [
  'butterfly',
  'bird',
  'bee',
  'rocket',
  'balloon',
  'plane',
  'comet',
  'satellite',
  'sun',
  'moon',
  'planet',
  'star',
  'earth',
  'atom',
  'fish',
  'whale',
  'cloud',
]
export const physicalHeight = (k: Kind) =>
  (
    ({
      keeper: 2.42,
      explorer: 2.47,
      fox: 2.55,
      bear: 2.31,
      rabbit: 2.94,
      cat: 2.56,
      astronaut: 2.43,
      robot: 2.43,
      appleTree: 3.82,
      apple: 0.34,
      axe: 0.85,
      book: 1.43,
      clock: 1.35,
      lantern: 1.46,
      cottage: 3.1,
      fence: 1.1,
      pine: 2.76,
      windmill: 3.12,
      tower: 2.88,
      cherries: 1.24,
      scroll: 1.48,
      star: 1.21,
      sun: 2.21,
      earth: 1.87,
      planet: 1.9,
      moon: 1.86,
      flower: 1.52,
      cactus: 1.94,
      car: 1.09,
      rocket: 2.1,
      balloon: 2.45,
      boat: 2.27,
      whale: 1.33,
      crystal: 1.04,
      dinosaur: 1.68,
      bench: 1.1,
      chest: 1.05,
      basket: 1.1,
      rock: 0.7,
      mushroom: 1.13,
    }) as Partial<Record<Kind, number>>
  )[k] ?? 1.23
export const visualWidth = (k: Kind) =>
  (
    ({
      airplane: 2.2,
      plane: 2.2,
      car: 2,
      bench: 1.94,
      fence: 10,
      boat: 2,
      whale: 2.83,
      book: 2,
      fish: 2.26,
      bee: 1.47,
      dinosaur: 2.5,
      planet: 2.82,
      comet: 3.12,
      atom: 1.86,
      appleTree: 3.41,
      star: 1.35,
      satellite: 2.66,
      cloud: 2.64,
      sun: 2.4,
      moon: 1.86,
      earth: 1.84,
      butterfly: 1.81,
      windmill: 2.67,
      apple: 0.294,
    }) as Partial<Record<Kind, number>>
  )[k] ?? Math.max(1.08, physicalHeight(k) * 0.655)
export function place(k: Kind, small = false) {
  const height = physicalHeight(k),
    width = visualWidth(k)
  const size = small ? 1.18 : 2.296
  const scale = Math.min(size / height, (small ? 1.33 : 2.05) / width)
  const y =
    k === 'axe'
      ? 0.64
      : air.includes(k) || height * scale < 1.48
        ? (small ? 1.1 : 1.39) - height * scale * 0.5
        : 0.026
  return poses(0, y, 0, 0, actors.includes(k) ? 12 : 0, 0, scale)
}

export function byTopic(prompt: string): SetName {
  const rx = (re: RegExp) => re.test(prompt)
  return rx(/planet|orbit|space|galaxy|mars|jupiter|rocket|astronaut|solar|universe|saturn|black hole/i)
    ? 'Space'
    : rx(/underwater|ocean|sea\b|reef|whale|shark|fish|island|boat|sail/i)
      ? 'Ocean'
      : rx(/snow|polar|iceberg|arctic|winter/i)
        ? 'Snow'
        : rx(/sand|dune|desert|cactus/i)
          ? 'Desert'
          : rx(/book|library|history/i)
            ? 'Library'
            : rx(/tree|forest|fox|rabbit|bear|leaf|woodland/i)
              ? 'Forest'
              : rx(/road|bus|car\b|plane|skyline|city/i)
                ? 'City'
                : 'Field'
}
export function findKind(text: string): Kind | undefined {
  const s = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
  const list = Object.keys(library) as Kind[]
  if (/\bapple tree\b/.test(s)) return 'appleTree'
  if (/\borchard keeper\b/.test(s)) return 'keeper'
  if (/\bhoney ?bee/.test(s)) return 'bee'
  if (/\btrees?\b/.test(s)) return 'pine'
  if (/\bfoxes\b/.test(s)) return 'fox'
  if (/\bdiamonds?\b/.test(s)) return 'crystal'
  if (/\b(bulbs?|light ?bulbs?)\b/.test(s)) return 'lightbulb'
  if (/\b(cabin|hut|house)s?\b/.test(s)) return 'cottage'
  if (/\b(bunny|hare)\b/.test(s)) return 'rabbit'
  if (/\b(ship|sailboat)\b/.test(s)) return 'boat'
  return list.find(
    (k) =>
      !['world', 'custom', 'art'].includes(k) &&
      new RegExp('\\b(' + k + '|' + library[k] + ')s?\\b', 'i').test(s),
  )
}
export function trajectory(t: string, kind: Kind): Motion {
  if (/spin|rotat/i.test(t)) return 'Spin'
  if (/walk|run|jog/i.test(t)) return 'Walk'
  if (/jump|hop/i.test(t)) return 'Jump'
  if (/wav(e|ing)/i.test(t)) return 'Wave'
  if (/float|fly/i.test(t)) return 'Float'
  if (/launch/i.test(t)) return 'Launch'
  if (/chop/i.test(t) && actors.includes(kind)) return 'Chop'
  return air.includes(kind) ? 'Float' : 'Idle'
}
export const paints: Record<string, string> = {
  mint: '#76dcb7',
  'sky blue': '#83caff',
  'forest green': '#257353',
  'rose gold': '#db9577',
  'navy blue': '#1e3354',
  red: '#d54330',
  orange: '#ef7821',
  green: '#50a765',
  yellow: '#f9c748',
  gold: '#e5a53b',
  pink: '#e980ab',
  blue: '#367ae0',
  purple: '#8c5dc7',
  white: '#f6f0df',
  black: '#22212c',
  teal: '#2c999e',
  turquoise: '#22b8ab',
  silver: '#c1cad3',
  aqua: '#49bbd1',
  violet: '#775ad2',
  indigo: '#494eaa',
  navy: '#1e3354',
  coral: '#ec6c53',
  golden: '#efa926',
  lavender: '#b8a3dc',
  maroon: '#912e35',
  cream: '#f5e4b6',
  cyan: '#24ccdd',
  grey: '#808188',
  gray: '#808188',
  brown: '#93532d',
}
export function createAsset(kind: Kind, prompt: string) {
  const a = actor(kind, library[kind], place(kind), trajectory(prompt, kind))
  const color = Object.entries(paints).find(([word]) => new RegExp('\\b' + word + '\\b', 'i').test(prompt))
  const texture = /felt|wool|furry/i.test(prompt)
    ? 'Felt'
    : /metal|silver|steel/i.test(prompt)
      ? 'Metal'
      : /\bwood(en)?\b/i.test(prompt)
        ? 'Grain'
        : /plaid|check/i.test(prompt)
          ? 'Check'
          : /strip/i.test(prompt)
            ? 'Stripes'
            : /gloss/i.test(prompt)
              ? 'Gloss'
              : /\b(stone|rocky)\b/i.test(prompt)
                ? 'Stone'
                : /\b(glowing|luminous)\b/i.test(prompt)
                  ? 'Light'
                  : /\b(speckled|spotted)\b/i.test(prompt)
                    ? 'Speckles'
                    : 'Smooth'
  if (color || texture !== 'Smooth')
    a.finishHint = { color: color?.[1], texture: texture === 'Smooth' ? undefined : texture }
  return a
}
