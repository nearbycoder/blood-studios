// Portable project format. No file paths, executable content or machine-specific state.
export type V3 = [number, number, number]
export type Pose = [...V3, ...V3, ...V3]
export type Camera = [...V3, number, number, number, number, number] // focus, yaw, pitch, radius, field of view, roll
export const motions = [
  'Still',
  'Idle',
  'Walk',
  'Wave',
  'Chop',
  'Jump',
  'Spin',
  'Float',
  'Sway',
  'Timber',
  'Pop in',
  'Explain',
  'Launch',
  'Hover',
  'Nod',
  'Tip over',
  'Look up',
  'Look down',
  'Drop fruit',
] as const
export type Motion = (typeof motions)[number]
export const easings = ['Linear', 'Smooth', 'Hold', 'Ease in', 'Ease out', 'Overshoot'] as const
export type Ease = (typeof easings)[number]
export const textures = [
  'Smooth',
  'Felt',
  'Grain',
  'Bark',
  'Metal',
  'Woven',
  'Leaves',
  'Meadow',
  'Speckles',
  'Gloss',
  'Light',
  'Water',
  'Stripes',
  'Check',
  'Stone',
  'Cloud',
] as const
export type Texture = (typeof textures)[number]
export const looks = ['Storybook', 'Clay', 'Woodcut', 'Pastel', 'Noir'] as const
export type Look = (typeof looks)[number]
export const sets = [
  'Orchard',
  'Forest',
  'Moon',
  'Ocean',
  'City',
  'Desert',
  'Studio',
  'Snow',
  'Sunset',
  'Space',
  'Library',
  'Field',
] as const
export type SetName = (typeof sets)[number]
export const library = {
  keeper: 'Orchard keeper',
  fox: 'Fox',
  rabbit: 'Rabbit',
  bear: 'Bear',
  cat: 'Cat',
  robot: 'Robot',
  astronaut: 'Astronaut',
  explorer: 'Explorer',
  bee: 'Honeybee',
  bird: 'Songbird',
  butterfly: 'Butterfly',
  fish: 'Reef fish',
  whale: 'Whale',
  dinosaur: 'Dinosaur',
  appleTree: 'Apple tree',
  pine: 'Pine',
  flower: 'Sunflower',
  mushroom: 'Mushroom',
  rock: 'Rock',
  cactus: 'Cactus',
  cloud: 'Cloud',
  apple: 'Apple',
  cherries: 'Cherries',
  axe: 'Hatchet',
  basket: 'Basket',
  book: 'Book',
  scroll: 'Scroll',
  clock: 'Clock',
  chest: 'Treasure chest',
  lightbulb: 'Light bulb',
  cottage: 'Cottage',
  fence: 'Fence',
  bench: 'Bench',
  lantern: 'Lantern',
  windmill: 'Windmill',
  tower: 'Tower',
  rocket: 'Rocket',
  satellite: 'Satellite',
  planet: 'Planet',
  earth: 'Earth',
  moon: 'Moon',
  sun: 'Sun',
  star: 'Star',
  comet: 'Comet',
  atom: 'Atom',
  boat: 'Sailboat',
  car: 'Car',
  balloon: 'Balloon',
  plane: 'Airplane',
  gear: 'Gear',
  coin: 'Coin',
  crystal: 'Crystal',
  cube: 'Box',
  sphere: 'Sphere',
  cylinder: 'Cylinder',
  cone: 'Cone',
  torus: 'Ring',
  pyramid: 'Pyramid',
  art: '2D layer',
  world: 'Environment',
  custom: 'Custom model',
} as const
export type Kind = keyof typeof library
export const shapes = [
  'box',
  'ball',
  'cylinder',
  'cone',
  'ring',
  'leaf',
  'gem',
  'capsule',
  'wedge',
  'frustum',
] as const
export type Shape = (typeof shapes)[number]
export const partBehaviors = [
  'Rigid',
  'Sway',
  'Flap',
  'Turn',
  'Bounce',
  'Blink',
  'Bend',
  'Roll',
  'Speak',
  'Rise',
] as const
export type Part = {
  name: string
  parent: number
  shape: Shape
  pose: Pose
  color: string
  texture: Texture
  behavior: (typeof partBehaviors)[number]
  offset?: V3
}
export type Finish = { color: string; texture: Texture; roughness: number; detail: number }
export type Key = { time: number; pose: Pose; ease: Ease }
export type VectorPath = { d: string; fill?: string; end?: string; stroke?: string; line?: number }
export type Art = {
  tool: 'Pen' | 'Rectangle' | 'Ellipse' | 'Triangle' | 'Text' | 'Image' | 'Vector'
  width: number
  height: number
  color: string
  paths?: VectorPath[]
  viewBox?: [number, number]
  points?: [number, number][]
  line?: number
  text?: string
  png?: string
  pivot: [number, number]
}
export type Actor = {
  id: string
  name: string
  kind: Kind
  pose: Pose
  motion: Motion
  intensity: number
  speed: number
  hidden: boolean
  locked: boolean
  parent?: string
  joints: Record<string, Pose>
  finishes: Record<string, Finish>
  finishHint?: Partial<Finish>
  art?: Art
  parts?: Part[]
  variant?: string
}
export type Shot = {
  mode?: '2D' | '3D'
  look?: Look
  light?: Partial<Project['light']>
  finishes?: Record<string, Record<string, Finish>>
  id: string
  name: string
  text: string
  seconds: number
  from: Camera
  to: Camera
  ease: Ease
  actions: Record<string, Motion>
  hidden: string[]
  voice?: string
  speaker?: string
  label?: string
}
export const scores = ['Meadow', 'Wonder', 'Orbit', 'Pulse', 'None'] as const
export type VoiceEngine = 'auto' | 'neutts' | 'kokoro' | 'silent'
export type Project = {
  version: 1
  id: string
  title: string
  prompt: string
  seed: number
  fps: number
  ratio: '9:16' | '16:9' | '1:1' | '4:5'
  set: SetName
  look: Look
  light: {
    yaw: number
    elevation: number
    energy: number
    ambient: number
    haze: number
    focus: number
    tint: string
  }
  shots: Shot[]
  actors: Actor[]
  tracks: Record<string, Key[]>
  audio: {
    engine: VoiceEngine
    voice: string
    rate: number
    gain: number
    music: number
    effects: number
    score: (typeof scores)[number]
  }
  captions: {
    enabled: boolean
    accent: string
    size: number
    position: number
    mode: 'Highlight' | 'Classic' | 'Clean'
  }
}
export type Word = { text: string; start: number; end: number }
export type Soundtrack = {
  id: string
  url: string
  seconds: number
  peaks: number[]
  envelope: number[]
  words: Word[]
  engine: string
  voices: string[]
  elapsed: number
  cached: number
  notes: string[]
}
export type Output = { filename: string; url: string; size: number }
export type ExportEntry = {
  name: string
  time: number
  files: Output[]
  report?: Report
  title: string
  projectId?: string
}
export type Report = {
  title?: string
  projectId?: string
  seconds: number
  width: number
  height: number
  fps: number
  frames: number
  renderer: string
  voice: string
  cast: string[]
  elapsed: number
  render: number
  audio: number
  planning: number
  cacheHits: number
  notes: string[]
}
export const poses = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Pose => [
  x,
  y,
  z,
  rx,
  ry,
  rz,
  sx,
  sy,
  sz,
]
export const cam = (x = 0, y = 1.35, z = 0, yaw = 0, pitch = 6, r = 6.6, fov = 36, roll = 0): Camera => [
  x,
  y,
  z,
  yaw,
  pitch,
  r,
  fov,
  roll,
]
export const uid = () => crypto.randomUUID().slice(0, 12)
export function actor(
  kind: Kind,
  name: string = library[kind],
  pose = poses(),
  motion: Motion = 'Idle',
  id = uid(),
): Actor {
  return {
    id,
    kind,
    name,
    pose,
    motion,
    hidden: false,
    locked: false,
    intensity: 1,
    speed: 1,
    joints: {},
    finishes: {},
  }
}
export function shot(
  name: string,
  seconds: number,
  text: string,
  from = cam(),
  to = from,
  actions: Shot['actions'] = {},
  hidden: string[] = [],
): Shot {
  return { id: uid(), name, text, seconds, from, to, ease: 'Smooth', actions, hidden }
}
export function project(title: string, set: SetName = 'Orchard', seed = 32): Project {
  return {
    version: 1,
    id: uid(),
    title,
    prompt: '',
    seed,
    ratio: '9:16',
    fps: 24,
    set,
    look: 'Storybook',
    light: { yaw: -46, elevation: 49, energy: 1, ambient: 1, haze: 1, focus: 0.65, tint: '#ffebc8' },
    actors: [actor('world', set, poses(), 'Idle', 'world')],
    shots: [shot('Opening', 6, '')],
    tracks: {},
    audio: {
      engine: 'auto',
      voice: 'auto',
      rate: 1,
      gain: 0.94,
      music: 0.26,
      effects: 0.42,
      score: 'Meadow',
    },
    captions: { enabled: true, accent: '#ffd263', size: 1, position: 0.76, mode: 'Highlight' },
  }
}
export const clamp = (t: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, t))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const total = (p: Project) => +p.shots.reduce((s, x) => s + x.seconds, 0).toFixed(6)
export const shotStart = (p: Project, n: number) =>
  +p.shots
    .slice(0, n)
    .reduce((s, x) => s + x.seconds, 0)
    .toFixed(6)
export function locate(p: Project, time: number) {
  let start = 0
  for (let i = 0; i < p.shots.length; i++) {
    const s = p.shots[i]
    if (time < start + s.seconds - 1e-6 || i === p.shots.length - 1) {
      return {
        shot: s,
        index: i,
        start,
        elapsed: clamp(time - start, 0, s.seconds),
        u: clamp((time - start) / s.seconds),
      }
    }
    start += s.seconds
  }
  throw Error('A project needs at least one shot.')
}
export function ratioValue(ratio: Project['ratio']) {
  const [x, y] = ratio.split(':').map(Number)
  return x / y
}
export const snap = (t: number, fps: number) => Math.round(t * fps) / fps
export const pad = (n: number) => String(n).padStart(2, '0')
export const timecode = (t: number, fps = 24, frames = true) => {
  const f = Math.round(t * fps)
  return (
    pad(Math.floor(f / fps / 60)) + ':' + pad(Math.floor(f / fps) % 60) + (frames ? ':' + pad(f % fps) : '')
  )
}
export function retime(p: Project, seconds: number) {
  const before = total(p),
    k = seconds / before
  let acc = 0
  const cuts = p.shots.map((_, i) =>
    i === p.shots.length - 1 ? seconds : snap(shotStart(p, i + 1) * k, p.fps),
  )
  p.shots.forEach((s, i) => {
    s.seconds = cuts[i] - acc
    acc = cuts[i]
  })
  Object.values(p.tracks).forEach((keys) =>
    keys.forEach((key) => {
      key.time = snap(key.time * k, p.fps)
    }),
  )
  return p
}
