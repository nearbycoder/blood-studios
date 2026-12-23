import {
  type Actor,
  type Part,
  type Shape,
  type Texture,
  type V3,
  actor,
  clamp,
  poses,
  shapes,
  textures,
  partBehaviors,
} from '../src/core/types'
import { paints } from '../src/core/director'

type Move = Part['behavior']
type Feature = {
  name: string
  slot: string
  shape: Shape
  color: string
  size: V3
  texture: Texture
  behavior: Move
}
export const placements = [
  'top',
  'bottom',
  'left',
  'right',
  'front',
  'back',
  'feet',
  'arms',
  'wings',
  'fins',
  'ears',
  'horns',
  'spots',
  'eyes',
  'head',
  'mouth',
  'beak',
  'tail',
  'roof',
  'wheels',
  'tentacles',
  'rim',
  'handle',
]
const ink = '#27182a',
  cream = '#fff3cd',
  sparkle = '#fffdf5'
function spec(line: string): Feature | undefined {
  const [name, slot, shape, color, dims, texture, behavior] = line.trim().split('|')
  if (
    !name ||
    !slot ||
    !shapes.includes(shape as Shape) ||
    !/^#[a-f0-9]{6}$/i.test(color) ||
    !textures.includes(texture as Texture)
  )
    return
  const size = dims.split(' ').map((x) => clamp(Number(x) / 100, 0.024, 1.5))
  if (size.length !== 3 || !size.every(Number.isFinite)) return
  return {
    name: name.trim(),
    slot,
    shape: shape as Shape,
    color,
    size: size as V3,
    texture: texture as Texture,
    behavior: partBehaviors.includes(behavior as Move) ? (behavior as Move) : 'Rigid',
  }
}

// The language model chooses the features, materials and proportions. Pairing,
// contact points and articulated chains are constructed in local coordinates.
export function proceduralModel(input: string) {
  const profiles = [
    [/octopus|squid|jellyfish|tentacle|cuttlefish/i, '#30adab'],
    [/(origami|paper) (crane|swan|bird|dove|goose|stork)/i, '#fff2d7'],
    [/\b(letter|envelope|postcard|postage|mail)\b/i, '#f7e5b4'],
    [/\b(pocket watch|stopwatch|wristwatch|analog clock|compass)\b/i, '#d69534'],
    [/\b(volcano|volcanic|eruption|geysers?)\b/i, '#663742'],
  ] as const
  const profile = profiles.find(([rx]) => rx.test(input))
  if (!profile) return
  const label = input.match(profile[0])![0]
  return assemble(
    input,
    label[0].toUpperCase() + label.slice(1) + '\nball|' + profile[1] + '|90 90 90|Smooth',
  )
}

export function assemble(input: string, description: string): Actor {
  const [title, line, ...rows] = description.trim().split('\n')
  const body = spec('Body|center|' + line + '|Rigid')
  if (!body) throw Error('Could not read the shape of this model. Try a concrete subject.')
  const traits = rows.map(spec).filter((a): a is Feature => !!a)
  const text = input.toLowerCase()
  const word = (rx: RegExp) => rx.test(text)
  const tint = Object.keys(paints).find((k) => new RegExp('\\b' + k + '\\b').test(text))
  const base = tint ? paints[tint] : body.color
  const a = actor('custom', title.trim() || 'New model', poses(), 'Idle')
  const parts: Part[] = (a.parts = [])
  function add(
    name: string,
    parent: number,
    shape: Shape,
    color: string,
    pos: V3,
    size: V3,
    texture: Texture = body!.texture,
    behavior: Move = 'Rigid',
    angle: V3 = [0, 0, 0],
    offset?: V3,
  ) {
    const key = name.slice(0, 42).trim() || 'Part'
    let label = key
    for (let i = 2; parts.some((p) => p.name === label); i++) label = key + ' ' + i
    parts.push({
      name: label,
      parent,
      shape,
      color,
      pose: poses(...pos, ...angle, ...size),
      texture,
      behavior,
      offset,
    })
    return parts.length - 1
  }
  const sides = [-1, 1]
  const named = (name: string, k: number) => name + (k < 0 ? '.L' : '.R')
  function eyes(parent: number, w: number, h: number, d: number) {
    const eye = Math.min(w * 0.192, h * 0.256)
    for (const s of sides) {
      const pair = add(
        named('Eye', s),
        parent,
        'ball',
        ink,
        [w * 0.21 * s, 0.047 * h, 0.438 * d],
        [eye, eye * 1.16, eye * 0.78],
        'Gloss',
        'Blink',
      )
      add(
        named('Catchlight', s),
        pair,
        'ball',
        sparkle,
        [-0.118 * eye, 0.196 * eye, 0.34 * eye],
        [0.32 * eye, 0.32 * eye, 0.177 * eye],
        'Light',
      )
      add(
        named('Glint', s),
        pair,
        'ball',
        sparkle,
        [0.165 * eye, -0.102 * eye, 0.342 * eye],
        [0.125 * eye, 0.125 * eye, 0.09 * eye],
        'Light',
      )
    }
  }
  function smile(parent: number, w: number, h: number, d: number) {
    add(
      'Mouth',
      parent,
      'ball',
      ink,
      [0, -0.116 * h, 0.483 * d],
      [w * 0.115, h * 0.045, 0.041],
      'Smooth',
      'Speak',
    )
    for (const s of sides)
      add(
        named('Blush', s),
        parent,
        'ball',
        '#fa997b',
        [s * 0.295 * w, -0.079 * h, 0.394 * d],
        [w * 0.127, h * 0.064, 0.042],
        'Felt',
        'Rigid',
        [0, s * 24, 0],
      )
  }

  const soft = word(/octopus|squid|jellyfish|tentacle|cuttlefish/)
  const folded = word(/origami|paper (?:bird|crane|swan|plane)/)
  if (soft || traits.some((p) => p.slot === 'tentacles')) {
    const jelly = word(/jellyfish/)
    const head = add('Mantle', -1, 'ball', base, [0, 0.88, 0], [0.98, jelly ? 0.75 : 0.94, 0.88], 'Speckles')
    const collar = add('Skirt', head, 'ball', base, [0, -0.233, 0], [1.025, 0.238, 0.911], 'Smooth')
    eyes(head, 0.98, 0.94, 0.88)
    smile(head, 0.98, 0.94, 0.88)
    for (let i = 0; i < 8; i++) {
      const theta = (i * Math.PI) / 4 + 0.196,
        x = Math.sin(theta),
        z = Math.cos(theta)
      const length = jelly ? 0.181 : 0.15
      let parent = collar
      const label = 'Arm ' + (i + 1)
      for (let j = 0; j < 4; j++) {
        const size = 0.151 - 0.023 * j
        const rot: V3 =
          j === 0
            ? [jelly ? -12 : -32, (theta * 180) / Math.PI, 0]
            : [jelly ? (j % 2 ? 6 : -10) : [0, -5, -23, -41][j], 0, 0]
        const at: V3 = j === 0 ? [x * 0.295, -0.029, z * 0.276] : [0, -length, 0]
        parent = add(
          label + ' · ' + (j + 1),
          parent,
          'capsule',
          j === 3 ? '#f0ba8d' : base,
          at,
          [size, length + size * 0.81, size],
          'Smooth',
          'Bend',
          rot,
          [0, -length * 0.5, 0],
        )
      }
    }
    for (let i = 0; i < 6; i++)
      add(
        'Spot ' + (i + 1),
        head,
        'ball',
        cream,
        [0.18 * Math.sin(i * 1.1), jelly ? 0.318 : 0.393, 0.142 * Math.cos(i * 1.1)],
        [0.075, 0.064, 0.078],
        'Speckles',
      )
    a.motion = 'Float'
  } else if (folded && word(/(?:crane|swan|bird|dove|goose|stork)/)) {
    const paper = tint ? base : '#fff2d7'
    const root = add('Folded body', -1, 'gem', paper, [0, 0.55, 0], [0.427, 0.328, 0.735], 'Speckles')
    for (const s of sides) {
      const wing = add(
        named('Wing', s),
        root,
        'wedge',
        paper,
        [0.076 * s, 0.018, 0],
        [0.622, 0.938, 0.035],
        'Speckles',
        'Flap',
        [0, s * 14, -s * 67],
        [0, 0.435, 0],
      )
      add(
        named('Pleat', s),
        wing,
        'wedge',
        '#d8d4cc',
        [s * 0.083, 0.381, 0.014],
        [0.25, 0.736, 0.036],
        'Speckles',
        'Rigid',
        [0, 0, 6 * s],
      )
    }
    const neck = add(
      'Neck',
      root,
      'wedge',
      paper,
      [0, 0.014, 0.24],
      [0.182, 0.693, 0.094],
      'Speckles',
      'Sway',
      [23, 0, 3],
      [0, 0.3, 0],
    )
    add(
      'Beak',
      neck,
      'cone',
      paper,
      [0, 0.585, 0.139],
      [0.109, 0.354, 0.057],
      'Speckles',
      'Rigid',
      [104, 0, 0],
    )
    add(
      'Tail',
      root,
      'wedge',
      paper,
      [0, 0, -0.136],
      [0.311, 0.871, 0.076],
      'Speckles',
      'Sway',
      [-55, 0, 0],
      [0, 0.381, 0],
    )
    a.motion = 'Float'
  } else if (word(/\b(letter|envelope|postcard|postage|mail)\b/)) {
    const root = add(
      'Paper',
      -1,
      'box',
      tint ? base : '#f7e5b4',
      [0, 0.388, 0],
      [1.12, 0.734, 0.044],
      'Speckles',
    )
    add(
      'Fold',
      root,
      'wedge',
      '#edce8e',
      [0, 0.102, 0.028],
      [1.092, 0.509, 0.028],
      'Woven',
      'Rigid',
      [0, 0, 180],
    )
    add(
      'Flap',
      root,
      'wedge',
      '#ffefc4',
      [0, 0.124, 0.053],
      [1.07, 0.48, 0.019],
      'Speckles',
      'Rigid',
      [0, 0, 180],
    )
    add(
      'Seal',
      root,
      'cylinder',
      '#c93d37',
      [0, -0.064, 0.074],
      [0.183, 0.042, 0.183],
      'Gloss',
      'Rigid',
      [90, 0, 0],
    )
    add('Wax', root, 'ring', '#fc7c5f', [0, -0.064, 0.097], [0.14, 0.14, 0.111], 'Gloss')
  } else if (word(/\b(pocket watch|stopwatch|wristwatch|analog clock|compass)\b/)) {
    const brass = tint ? base : '#d69534'
    const root = add('Dial', -1, 'ball', cream, [0, 0.552, 0], [1.002, 1.002, 0.204], 'Speckles')
    add('Case', root, 'ring', brass, [0, 0, 0.043], [1.1, 1.1, 1.06], 'Metal')
    add('Lip', root, 'ring', '#ffd785', [0, 0, 0.108], [0.907, 0.907, 0.268], 'Metal')
    add('Winder', root, 'cylinder', brass, [0, 0.57, 0], [0.149, 0.11, 0.149], 'Metal')
    add('Loop', root, 'ring', brass, [0, 0.671, 0], [0.181, 0.179, 0.119], 'Metal')
    for (let i = 0; i < 12; i++) {
      const theta = (2 * Math.PI * i) / 12
      add(
        'Tick ' + (i + 1),
        root,
        'box',
        ink,
        [0.356 * Math.sin(theta), 0.356 * Math.cos(theta), 0.132],
        [0.021, i % 3 ? 0.049 : 0.082, 0.015],
        'Smooth',
        'Rigid',
        [0, 0, -i * 30],
      )
    }
    add(
      'Hour hand',
      root,
      'capsule',
      ink,
      [0, 0, 0.143],
      [0.051, 0.27, 0.033],
      'Smooth',
      'Rigid',
      [0, 0, 47],
      [0, 0.112, 0],
    )
    add(
      'Minute hand',
      root,
      'capsule',
      '#9e3120',
      [0, 0, 0.168],
      [0.022, 0.396, 0.029],
      'Gloss',
      'Roll',
      [0, 0, -30],
      [0, 0.14, 0],
    )
    add('Pin', root, 'ball', brass, [0, 0, 0.193], [0.075, 0.075, 0.075], 'Metal')
  } else if (word(/\b(volcano|volcanic|eruption|geysers?)\b/)) {
    const root = add('Cone', -1, 'frustum', '#663742', [0, 0.41, 0], [1.58, 0.82, 1.41], 'Stone')
    add('Crater', root, 'cylinder', '#f55313', [0, 0.413, 0], [0.519, 0.085, 0.488], 'Light')
    for (let i = 0; i < 8; i++) {
      const az = (2 * Math.PI * i) / 8
      add(
        'Lava ' + (i + 1),
        root,
        'capsule',
        i % 2 ? '#ff6022' : '#ffad19',
        [Math.sin(az) * 0.483, 0.077, Math.cos(az) * 0.438],
        [0.045, 0.779, 0.048],
        'Light',
        'Sway',
        [-31, (az * 180) / Math.PI, 0],
      )
      const scale = 0.182 + 0.1 * Math.cos(i)
      add(
        'Smoke ' + (i + 1),
        root,
        'ball',
        i % 2 ? '#d69279' : '#776373',
        [Math.sin(az) * 0.106, 0.393, Math.cos(az) * 0.106],
        [scale * 1.63, scale, scale * 1.31],
        'Cloud',
        'Rise',
      )
    }
  } else {
    const creature =
      word(
        /animal|friend|friendly|face|eyes|cheerful|dragon|dolphin|monster|alien|bear|pig|mouse|puppy|dog|wolf|panda|tiger|lion|frog|elephant|cow|horse|pet\b|turtle|owl|kitten|creature/,
      ) || traits.some((t) => t.slot === 'eyes')
    const [w, h, d] = body.size
    const z = creature ? Math.max(d, w * 0.73) : d
    const height = creature ? Math.max(h, 0.75 * w) : h
    const root = add(
      'Body',
      -1,
      creature ? 'ball' : body.shape,
      base,
      [0, height * 0.54, 0],
      [w, height, z],
      body.texture,
    )
    const handled = new Set<string>()
    const features = traits.map((t) => ({
      ...t,
      slot: /^horn/i.test(t.name)
        ? 'horns'
        : /^arm/i.test(t.name)
          ? 'arms'
          : /^wing/i.test(t.name)
            ? 'wings'
            : /^tail/i.test(t.name)
              ? 'tail'
              : /^ear/i.test(t.name)
                ? 'ears'
                : t.slot,
    }))
    if (creature) {
      eyes(root, w, height, z)
      smile(root, w, height, z)
      if (!features.some((f) => f.slot === 'feet') && !word(/flying|swim|floating|fish/))
        features.push({ ...body, name: 'Foot', slot: 'feet', size: [w * 0.34, h * 0.235, z * 0.48] })
    }
    for (const {
      name,
      slot,
      shape,
      color,
      size: [x, y, depth],
      texture,
      behavior,
    } of features) {
      if (handled.has(slot) || parts.length > 60) continue
      handled.add(slot)
      if (creature && ['mouth', 'eyes', 'head', 'beak', 'front'].includes(slot)) continue
      if (['arms', 'feet', 'ears', 'horns', 'wings', 'fins'].includes(slot)) {
        for (const s of sides) {
          if (slot === 'feet')
            add(
              named(name, s),
              root,
              'ball',
              color,
              [s * w * 0.27, -height * 0.48, z * 0.116],
              [w * 0.35, height * 0.233, z * 0.49],
              texture,
            )
          if (slot === 'arms')
            add(
              named(name, s),
              root,
              'capsule',
              base,
              [s * w * 0.41, 0, 0],
              [0.22 * w, 0.53 * height, 0.27 * z],
              body.texture,
              'Bend',
              [0, 0, 33 * s],
              [0, -height * 0.158, 0],
            )
          if (slot === 'ears' || slot === 'horns') {
            const length = clamp(y, height * 0.31, height * 0.71),
              horn = slot === 'horns'
            add(
              named(name, s),
              root,
              horn ? 'cone' : 'capsule',
              color,
              [w * 0.29 * s, height * 0.339, 0],
              [w * (horn ? 0.211 : 0.235), length, z * 0.239],
              texture,
              'Sway',
              [0, 0, -s * 24],
              [0, length * 0.35, 0],
            )
          }
          if (slot === 'wings' || slot === 'fins')
            add(
              named(name, s),
              root,
              'leaf',
              color,
              [s * w * 0.366, 0.066, -z * 0.185],
              [w * 0.406, Math.max(w * 0.756, y), z * 0.61],
              texture,
              'Flap',
              [0, 0, -s * 56],
              [0, w * 0.34, 0],
            )
        }
        continue
      }
      if (slot === 'spots') {
        for (let j = 0; j < 5; j++)
          add(
            'Spot ' + j,
            root,
            'ball',
            color,
            [Math.sin(j * 1.26) * w * 0.354, Math.cos(j * 1.26) * height * 0.329, z * 0.342],
            [w * 0.138, height * 0.101, z * 0.083],
            texture,
          )
        continue
      }
      if (slot === 'wheels') {
        for (const i of sides)
          for (const j of sides)
            add(
              'Wheel',
              root,
              'cylinder',
              color,
              [i * w * 0.309, -height * 0.4, j * z * 0.456],
              [w * 0.284, z * 0.268, w * 0.284],
              texture,
              'Turn',
              [90, 0, 0],
            )
        continue
      }
      let at: V3 = [0, 0, z * 0.46],
        rot: V3 = [0, 0, 0]
      if (['top', 'head', 'roof', 'handle'].includes(slot)) at = [0, height * 0.48 + y * 0.32, 0]
      if (slot === 'bottom') at = [0, -height * 0.45 - y * 0.32, 0]
      if (slot === 'back') at[2] = -z * 0.48
      if (slot === 'tail') {
        at = [0, -height * 0.174, -z * 0.353]
        rot = [-66, 0, 30]
      }
      if (slot === 'left' || slot === 'right')
        at = [(w * 0.46 + x * 0.275) * (slot === 'left' ? -1 : 1), 0, 0]
      if (slot === 'rim') {
        add(
          name,
          root,
          'ring',
          color,
          [0, height * 0.463, 0],
          [w, height * 0.23, z],
          texture,
          'Rigid',
          [90, 0, 0],
        )
        continue
      }
      add(name, root, shape, color, at, [x, y, depth], texture, behavior === 'Flap' ? 'Sway' : behavior, rot)
    }
  }
  return a
}
