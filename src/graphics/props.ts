import { type Actor, type Shape, type Part, poses as p } from '../core/types'
import { Builder, identity } from './builder'
import { propVehicle, propAnimal, propSpace } from './subjects'

function part(b: Builder, shape: Shape, m: number) {
  switch (shape) {
    case 'box':
      b.box(m, identity, [1, 1, 1], undefined, 0.105)
      break
    case 'ball':
      b.ball(m, identity, 0.5, undefined, 22)
      break
    case 'cylinder':
      b.tube(m, identity, 0.5, 0.5, 1, undefined, 24)
      break
    case 'cone':
      b.tube(m, identity, 0, 0.5, 1, undefined, 24)
      break
    case 'ring':
      b.ring(m, identity, 0.406, 0.091, [0, 0, 0])
      break
    case 'leaf':
      b.leaf(m, [0, -0.5, 0], [1, 1, 2], [0, 0, 0])
      break
    case 'gem':
      b.gem(m, identity, [0.56, 0.56, 0.56])
      break
    case 'wedge':
      b.plate(
        m,
        [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0, 0.5],
        ],
        0.98,
        identity,
        identity,
        0.007,
      )
      break
    case 'frustum':
      b.tube(m, identity, 0.17, 0.5, 1, undefined, 20)
      break
    case 'capsule':
      b.capsule(m, identity, [1, 0.5, 1])
      break
  }
}

export function custom(b: Builder, parts: Part[]) {
  const joints: number[] = []
  parts.forEach((partSpec, i) => {
    const { pose, texture, color, name, parent, behavior, shape } = partSpec
    const role = {
      Rigid: 27,
      Sway: 16,
      Flap: 19,
      Turn: 21,
      Bounce: 20,
      Blink: 5,
      Bend: 25,
      Roll: 24,
      Speak: 6,
      Rise: 26,
    }[behavior]
    const j = b.bone(
      name,
      joints[parent] ?? b.root,
      p(...pose.slice(0, 6)),
      role,
      behavior === 'Turn' ? 84 : behavior === 'Roll' ? -163 : Math.sign(pose[0] || 1),
      i * 0.2,
    )
    joints.push(j)
    // Size belongs to the mesh. Scaling a parent joint still scales the children.
    b.bone(name + ' · shape', j, p(...(partSpec.offset ?? identity), 0, 0, 0, pose[6], pose[7], pose[8]))
    part(b, shape, b.mat(name, color, texture))
  })
}
export function prop(b: Builder, a: Actor) {
  if (a.kind === 'custom') {
    custom(b, a.parts ?? [])
    return
  }
  if (['rocket', 'satellite', 'planet', 'earth', 'moon', 'star', 'sun', 'comet', 'atom'].includes(a.kind)) {
    propSpace(b, a)
    return
  }
  if (['bee', 'bird', 'butterfly', 'fish', 'whale', 'dinosaur'].includes(a.kind)) {
    propAnimal(b, a)
    return
  }
  if (['boat', 'car', 'balloon', 'plane'].includes(a.kind)) {
    propVehicle(b, a)
    return
  }
  const red = b.mat('Enamel', '#df472c', 'Gloss', 0.38),
    gold = b.mat('Gold', '#f8b142', 'Metal', 0.24),
    ink = b.mat('Ink', '#2f2730')
  const wood = b.mat('Wood', '#a46232', 'Grain'),
    cream = b.mat('Ivory', '#ffe7b1', 'Speckles'),
    leaf = b.mat('Leaf', '#74a536', 'Leaves'),
    metal = b.mat('Steel', '#667183', 'Metal', 0.36)
  const light = b.mat('Glow', '#fff293', 'Light')
  switch (a.kind) {
    case 'cherries':
      for (const s of [-1, 1]) {
        const stem = b.bone(
          s === 1 ? 'Left stem' : 'Right stem',
          b.root,
          p(0, 0.92, 0, 0, 0, s * 18),
          16,
          s,
          s,
        )
        b.branch(wood, [0, 0, 0], [0, -0.66, 0], 0.017, 0.013)
        b.leaf(leaf, [0, -0.055, 0], [0.24, 0.442, 0.48], [48, s * 20, -s * 74])
        b.bone('Cherry ' + s, stem, p(0, -0.655, 0), 17, 0.24, 0.2)
        b.ball(red, [0, 0, 0], [0.196, 0.185, 0.183], undefined, 24)
        b.ball(light, [-0.068, 0.08, 0.148], [0.038, 0.047, 0.011])
      }
      break
    case 'book': {
      const binding = b.mat('Binding', '#8f2b26', 'Grain')
      b.box(binding, [0, 0.717, 0], [0.192, 1.445, 0.222], undefined, 0.14)
      for (const s of [-1, 1]) {
        b.bone(s < 0 ? 'Left page' : 'Right page', b.root, p(s * 0.015, 0, 0, 0, -s * 14), 16, s, s)
        b.box(binding, [s * 0.492, 0.712, 0], [0.99, 1.423, 0.129], undefined, 0.056)
        b.box(cream, [s * 0.473, 0.716, 0.11], [0.896, 1.324, 0.144], undefined, 0.023)
        b.box(gold, [s * 0.472, 1.22, 0.184], [0.65, 0.033, 0.014])
        for (let i = 0; i < 10; i++) {
          const width = 0.59 + Math.sin(i * s * 2.73) * 0.116
          b.box(wood, [s * 0.466, 0.227 + i * 0.092, 0.185], [width, 0.013, 0.013])
        }
        b.ball(gold, [s * 0.452, 1.223, 0.19], 0.05)
      }
      break
    }
    case 'scroll':
      b.box(cream, [0, 0.72, 0], [1.3, 1.27, 0.03])
      for (const s of [-1, 1]) {
        b.bone('Roll ' + s, b.root, p(0, 0.72 + s * 0.643, 0, 0, 0, 90), 16)
        b.tube(wood, identity, 0.054, 0.054, 1.606)
        b.tube(cream, identity, 0.103, 0.103, 1.355)
      }
      for (let i = 0; i < 8; i++)
        b.at(b.root).box(
          wood,
          [0, 0.348 + i * 0.107, 0.017],
          [0.77 + Math.sin(i * 4.66) * 0.18, 0.016, 0.005],
        )
      break
    case 'basket':
      b.tube(wood, [0, 0.209, 0], 0.46, 0.31, 0.419)
      for (let i = 0; i < 9; i++)
        b.ring(i % 2 ? wood : cream, [0, i * 0.049 + 0.03, 0], 0.317 + i * 0.0179, 0.022)
      b.bone('Handle', b.root, p(0, 0.384, 0), 16)
      b.line(
        wood,
        [
          [-0.43, 0, 0],
          [-0.4, 0.25, 0],
          [0, 0.543, 0],
          [0.4, 0.25, 0],
          [0.43, 0, 0],
        ],
        0.036,
        28,
      )
      for (let i = -1; i <= 1; i++) b.ball(red, [i * 0.231, 0.035, 0.08], 0.135)
      break
    case 'clock':
      b.tube(wood, [0, 0.695, 0], 0.654, 0.654, 0.28, [90, 0, 0], 48)
      b.tube(cream, [0, 0.695, 0.143], 0.572, 0.572, 0.04, [90, 0, 0], 48)
      b.ring(gold, [0, 0.695, 0.15], 0.587, 0.043, [0, 0, 0])
      for (let i = 0; i < 12; i++)
        b.box(
          ink,
          [0.475 * Math.sin((i * Math.PI) / 6), 0.695 + 0.475 * Math.cos((i * Math.PI) / 6), 0.164],
          [0.023, 0.084, 0.015],
          [0, 0, -i * 30],
        )
      b.bone('Hour', b.root, p(0, 0.695, 0.19, 0, 0, 53))
      b.box(ink, [0, 0.138, 0], [0.054, 0.32, 0.027])
      b.bone('Minute', b.root, p(0, 0.695, 0.207, 0, 0, -12), 24, -46)
      b.box(red, [0, 0.181, 0], [0.034, 0.447, 0.028])
      b.ball(gold, [0, 0, 0.02], 0.063)
      break
    case 'lantern':
    case 'lightbulb':
      b.tube(metal, [0, 0.169, 0], 0.16, 0.189, 0.332)
      for (let i = 0; i < 4; i++) b.ring(gold, [0, 0.062 + 0.078 * i, 0], 0.17, 0.025)
      b.bone('Lamp', b.root, p(0, 0.616, 0), 16)
      b.ball(light, identity, [0.356, 0.408, 0.356], undefined, 22)
      if (a.kind === 'lantern') {
        b.tube(ink, [0, -0.285, 0], 0.297, 0.396, 0.207)
        b.tube(ink, [0, 0.377, 0], 0.147, 0.447, 0.244)
        b.ring(ink, [0, 0.611, 0], 0.157, 0.033, [0, 0, 0])
        for (const s of [-1, 1]) b.branch(ink, [s * 0.34, -0.314, 0], [s * 0.34, 0.286, 0], 0.043)
      }
      break
    case 'chest':
      b.box(wood, [0, 0.322, 0], [1.364, 0.641, 0.816], undefined, 0.06)
      for (const s of [-1, 1]) b.box(gold, [s * 0.44, 0.319, 0], [0.075, 0.662, 0.837])
      b.bone('Lid', b.root, p(0, 0.632, -0.4, -14), 16)
      b.box(wood, [0, 0.123, 0.4], [1.368, 0.341, 0.811], undefined, 0.12)
      b.box(gold, [0, 0.014, 0.828], [0.201, 0.191, 0.065])
      b.ball(ink, [0, -0.026, 0.852], 0.044)
      break
    case 'bench':
      for (let i = 0; i < 4; i++)
        b.box(wood, [0, 0.535, 0.26 - i * 0.17], [1.83, 0.075, 0.161], undefined, 0.055)
      for (const s of [-1, 1])
        for (const t of [-1, 1]) b.box(metal, [s * 0.66, 0.26, t * 0.23], [0.078, 0.52, 0.081])
      b.bone('Back', b.root, p(0, 0.53, -0.26, -10))
      for (const s of [-1, 1]) b.box(metal, [s * 0.66, 0.245, 0], [0.068, 0.529, 0.084])
      b.box(wood, [0, 0.42, 0.031], [1.83, 0.261, 0.074], undefined, 0.05)
      break
    case 'tower':
    case 'windmill':
      b.tube(cream, [0, 1, 0], 0.461, 0.74, 2, undefined, 12)
      b.tube(red, [0, 2.348, 0], 0, 0.607, 0.709)
      b.box(wood, [0, 0.389, 0.673], [0.45, 0.788, 0.149], undefined, 0.1)
      b.bone('Rotor', b.root, p(0, 1.764, 0.676), 24, 56)
      if (a.kind === 'windmill') {
        for (let i = 0; i < 4; i++) {
          const f = (i * Math.PI) / 2
          b.box(wood, [Math.sin(f) * 0.621, Math.cos(f) * 0.621, 0], [0.145, 1.307, 0.114], [0, 0, -i * 90])
          b.box(
            cream,
            [Math.sin(f) * 0.856 + 0.117 * Math.cos(f), Math.cos(f) * 0.856 - 0.117 * Math.sin(f), -0.076],
            [0.256, 0.814, 0.041],
            [0, 0, -i * 90],
          )
        }
        b.ball(red, [0, 0, 0.089], 0.182)
      } else b.ball(light, identity, 0.234)
      break
    case 'coin':
    case 'gear': {
      const m = a.kind === 'gear' ? metal : gold
      b.bone('Hub', b.root, p(0, 0.63, 0), 24, 37)
      b.tube(m, identity, 0.5, 0.5, 0.135, [90, 0, 0], 32)
      b.ring(cream, [0, 0, 0.065], 0.398, 0.027, [0, 0, 0])
      if (a.kind === 'gear') {
        for (let i = 0; i < 12; i++)
          b.box(
            m,
            [Math.sin(i * 0.5236) * 0.491, Math.cos(i * 0.5236) * 0.491, 0],
            [0.179, 0.198, 0.146],
            [0, 0, -30 * i],
          )
        b.tube(ink, identity, 0.183, 0.183, 0.157, [90, 0, 0])
      } else
        b.plate(
          cream,
          [
            [0, 0.31],
            [0.164, 0],
            [0, -0.314],
            [-0.164, 0],
          ],
          0.032,
          [0, 0, 0.073],
        )
      break
    }
    case 'cloud':
      for (let i = -2; i <= 2; i++) {
        b.bone('Puff ' + (i + 3), b.root, p(i * 0.395, 0.364, 0), 16, 1, i)
        b.ball(b.mat('Cloud', '#fffdf4', 'Cloud'), identity, [0.537, 0.644 - Math.abs(i) * 0.17, 0.495])
      }
      break
    case 'rock':
      b.stone(b.mat('Granite', '#807b84', 'Stone'), [0, 0.297, 0], [0.722, 0.523, 0.495], [23, 7, 6], 1)
      break
    case 'mushroom':
      b.tube(cream, [0, 0.313, 0], 0.138, 0.225, 0.676)
      b.bone('Cap', b.root, p(0, 0.535, 0), 16)
      b.loft(red, [
        [0, 0],
        [0.04, 0.54],
        [0.1, 0.608],
        [0.225, 0.536],
        [0.401, 0.426],
        [0.542, 0.274],
        [0.598, 0],
      ])
      for (let i = 0; i < 9; i++)
        b.ball(cream, [0.472 * Math.sin(i * 2.4), 0.316, 0.468 * Math.cos(i * 2.4)], 0.068)
      break
    case 'cactus':
      b.capsule(leaf, [0, 0.87, 0], [0.434, 0.847, 0.429])
      for (const s of [-1, 1]) {
        b.bone('Arm ' + s, b.root, p(s * 0.09, 0.791 + s * 0.238, 0), 16)
        b.line(leaf, [identity, [s * 0.381, 0.097, 0], [s * 0.425, 0.51, 0]], 0.127, 16, 12)
        b.ball(leaf, [s * 0.425, 0.51, 0], 0.127)
        b.ball(red, [s * 0.445, 0.65, 0], 0.072)
      }
      break
    default: {
      const m = b.mat('Surface', '#3aa9bc', 'Smooth')
      b.bone('Center', b.root, p(0, 0.51, 0))
      if (a.kind === 'pyramid') b.tube(m, identity, 0, 0.67, 1, [0, 45, 0], 4)
      else
        part(
          b,
          a.kind === 'cube'
            ? 'box'
            : a.kind === 'cone'
              ? 'cone'
              : a.kind === 'cylinder'
                ? 'cylinder'
                : a.kind === 'torus'
                  ? 'ring'
                  : a.kind === 'crystal'
                    ? 'gem'
                    : 'ball',
          m,
        )
    }
  }
}
