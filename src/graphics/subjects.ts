import { type Actor, poses as p } from '../core/types'
import { Builder, identity } from './builder'
export function propSpace(b: Builder, a: Actor) {
  const ice = b.mat('Porcelain', '#edf3fc', 'Smooth')
  const brass = b.mat('Gold', '#ffb338', 'Metal', 0.35)
  const glass = b.mat('Glass', '#1a517d', 'Gloss', 0.18)
  const coral = b.mat('Fins', '#ea4533', 'Smooth')
  const fire = b.mat('Plasma', '#fff294', 'Light')
  const alloy = b.mat('Alloy', '#8294ac', 'Metal')
  if (a.kind === 'rocket') {
    b.loft(ice, [
      [0.21, 0.214],
      [0.43, 0.331],
      [0.99, 0.332],
      [1.348, 0.26],
      [1.597, 0.152],
      [1.79, 0],
    ])
    b.loft(coral, [
      [1.298, 0.296],
      [1.496, 0.226],
      [1.653, 0.14],
      [1.798, 0],
    ])
    b.ring(brass, [0, 0.938, 0.317], 0.157, 0.035, [0, 0, 0])
    b.ball(glass, [0, 0.938, 0.302], [0.151, 0.151, 0.084])
    b.tube(alloy, [0, 0.207, 0], 0.248, 0.27, 0.165)
    for (let i = 0; i < 4; i++) {
      b.bone('Fin ' + (i + 1), b.root, p(0, 0, 0, 0, i * 90), 16)
      b.plate(
        coral,
        [
          [0.209, 0.729],
          [0.473, 0.48],
          [0.56, 0],
          [0.39, 0.136],
          [0.22, 0.256],
        ],
        0.088,
      )
    }
    b.bone('Thruster', b.root, p(0, 0.053, 0, 180), 16)
    b.tube(fire, [0, 0.241, 0], 0.014, 0.189, 0.618)
    b.tube(brass, [0, 0.092, 0], 0.094, 0.256, 0.23)
    return
  }
  if (a.kind === 'satellite') {
    b.box(brass, [0, 0.823, 0], [0.603, 0.612, 0.646], undefined, 0.09)
    b.tube(ice, [0, 1.247, 0], 0.367, 0.108, 0.162)
    b.branch(alloy, [0, 1.228, 0], [0, 1.57, 0], 0.027)
    for (const s of [-1, 1]) {
      b.bone('Solar wing ' + s, b.root, p(s * 0.327, 0.844, 0), 16)
      b.box(alloy, [s * 0.485, 0, 0], [0.98, 0.628, 0.054])
      for (let k = 0; k < 4; k++)
        for (let j = -1; j <= 1; j++)
          b.box(glass, [s * (0.137 + k * 0.229), 0.189 * j, 0.021], [0.206, 0.169, 0.028])
    }
    return
  }
  if (a.kind === 'star') {
    const pts: [number, number][] = []
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? 0.318 : 0.676
      pts.push([Math.sin(i * 0.628319) * rad, Math.cos(i * 0.628319) * rad])
    }
    b.plate(brass, pts, 0.213, [0, 0.57, 0], undefined, 0.044)
    return
  }
  if (a.kind === 'atom') {
    for (let i = 0; i < 9; i++)
      b.ball(
        i % 2 ? glass : coral,
        [Math.cos(i * 2.4) * 0.144, 0.888 + Math.sin(i * 2.4) * 0.133, ((i % 3) - 1) * 0.102],
        0.143,
      )
    for (let i = 0; i < 3; i++) {
      const ring = b.bone('Orbit ' + i, b.root, p(0, 0.878, 0, 54, 0, 60 * i))
      b.ring(ice, identity, 0.864, 0.016, [0, 0, 0])
      b.bone('Electron ' + i, ring, p(0, 0, 0, 0, 0, i * 120), 24, 137 + i * 17)
      b.ball(brass, [0, 0.864, 0], 0.088)
    }
    return
  }
  const earth = a.kind === 'earth',
    sun = a.kind === 'sun',
    moon = a.kind === 'moon',
    comet = a.kind === 'comet'
  const body = b.bone('Axis', b.root, p(0, 0.969, 0, 0, 0, -16), 21, earth ? 11 : 6)
  const land = b.mat(
    'Crust',
    earth ? '#309cd2' : sun ? '#ffa51e' : moon ? '#babfd0' : comet ? '#85cdda' : '#e98256',
    sun ? 'Light' : 'Speckles',
  )
  b.ball(land, identity, 0.842, undefined, 42)
  if (earth) {
    const grass = b.mat('Continents', '#72b95a', 'Leaves')
    const sand = b.mat('Desert', '#edc477', 'Speckles')
    // Each cluster is distributed over a curved surface in longitude/latitude.
    const regions = [
      [1.21, 0.36, 0.24, 0.37],
      [0.95, 0.55, 0.24, 0.25],
      [1.4, 0.15, 0.37, 0.33],
      [1.48, -0.3, 0.163, 0.32],
      [2.1, 0.24, 0.36, 0.22],
      [2.32, 0.53, 0.34, 0.22],
      [2.64, -0.54, 0.28, 0.172],
      [-0.58, 0.41, 0.367, 0.396],
      [-0.376, 0.7, 0.38, 0.244],
      [-0.122, -0.14, 0.31, 0.398],
      [-0.205, -0.565, 0.14, 0.24],
    ]
    for (const [lon, lat, w, h] of regions)
      for (let i = 0; i < 24; i++) {
        const t = i * 2.4,
          r = Math.sqrt(b.rand()),
          x = lon + w * r * Math.cos(t),
          y = lat + h * r * Math.sin(t)
        b.ball(
          lat === 0.15 && i % 4 === 0 ? sand : grass,
          [0.805 * Math.sin(x) * Math.cos(y), 0.805 * Math.sin(y), 0.805 * Math.cos(x) * Math.cos(y)],
          0.078 + b.rand() * 0.063,
          undefined,
          10,
        )
      }
    for (const s of [-1, 1]) b.ball(ice, [0, s * 0.75, 0], [0.385, 0.12, 0.351])
    for (let i = 0; i < 8; i++) {
      b.bone('Cloud line ' + i, body, p(0, 0, 0, 0, i * 45), 21, 6)
      b.ball(ice, [0, 0.3 * Math.sin(i * 74), 0.844], [0.19, 0.049, 0.035])
    }
  } else if (moon) {
    for (let i = 0; i < 36; i++) {
      const q = b.bone('Crater ' + i, body, p(0, 0, 0, b.rand() * 161 - 80, i * 137))
      b.at(q).ring(alloy, [0, 0, 0.833], 0.026 + b.rand() * 0.096, 0.016, [0, 0, 0])
    }
  } else if (sun) {
    for (let i = 0; i < 15; i++) {
      b.bone('Ray ' + i, body, p(0, 0, 0, 0, 0, i * 24), 16)
      b.tube(fire, [0, 1.046, 0], 0, 0.092, 0.239)
    }
  } else if (comet) {
    b.bone('Trail', b.root, p(0.598, 1.321, 0, 0, 0, -56), 22)
    b.tube(fire, [0, 1, 0], 0, 0.578, 2.66)
  } else {
    b.bone('Rings', b.root, p(0, 0.969, 0, 13, 0, -19), 16)
    for (let i = 0; i < 4; i++)
      b.ring(i % 2 ? brass : ice, identity, 1.04 + i * 0.112, 0.045, undefined, undefined, 64)
  }
}
// Forewings and hindwings share a hinge on each side of the thorax. The
// markings are local to the wing, so they follow every flap in 2D and 3D.
function butterfly(b: Builder) {
  const ink = b.mat('Ink', '#201f35', 'Gloss', 0.38),
    body = b.mat('Body', '#302746', 'Felt'),
    tips = b.mat('Tips', '#f5752e', 'Felt'),
    gold = b.mat('Gold', '#ffc553', 'Smooth'),
    cream = b.mat('Cream', '#fff3cf', 'Smooth'),
    light = b.mat('Catchlight', '#fffcf3', 'Light'),
    band = b.mat('Bands', '#72527d', 'Felt')
  const root = b.bone('Body', b.root, p(0, 0.805, 0), 2)
  b.ball(body, [0, -0.183, 0], [0.073, 0.291, 0.071])
  for (let i = 0; i < 4; i++) {
    b.ball(band, [0, -0.16 - i * 0.064, 0.002], [0.075 - i * 0.004, 0.022, 0.073 - i * 0.004])
  }
  b.ball(body, [0, 0.052, 0.035], [0.105, 0.187, 0.102])
  const head = b.bone('Head', root, p(0, 0.244, 0.096), 3)
  b.ball(body, identity, [0.185, 0.17, 0.16], identity, 24)
  b.line(
    ink,
    [
      [-0.039, -0.032, 0.154],
      [0, -0.054, 0.157],
      [0.039, -0.032, 0.154],
    ],
    0.009,
  )
  for (const s of [-1, 1]) {
    const eye = b.bone('Eye ' + s, head, p(s * 0.079, 0.019, 0.133), 5, s)
    b.at(eye).ball(cream, identity, [0.058, 0.07, 0.034])
    b.ball(ink, [s * 0.003, -0.005, 0.015], [0.045, 0.057, 0.036])
    b.ball(light, [-0.013, 0.017, 0.048], 0.014, identity, 10)
    b.at(head).line(
      ink,
      [
        [s * 0.066, 0.127, 0.009],
        [s * 0.111, 0.267, 0],
        [s * 0.211, 0.344, -0.01],
        [s * 0.241, 0.338, 0],
      ],
      0.013,
    )
    b.ball(body, [s * 0.241, 0.338, 0], 0.033)
    b.bone('Wing ' + s, root, p(s * 0.052, 0.016, -0.027), 28, s)
    // Dark edges around two broad lobes, a lighter center and eye spots.
    b.ball(ink, [s * 0.378, -0.235, -0.014], [0.351, 0.492, 0.059], [0, 0, s * 42], 28)
    b.ball(tips, [s * 0.365, -0.218, 0.001], [0.301, 0.433, 0.06], [0, 0, s * 42], 26)
    b.ball(gold, [s * 0.337, -0.236, 0.016], [0.231, 0.348, 0.051], [0, 0, s * 42])
    b.ball(ink, [s * 0.535, -0.36, 0.055], [0.121, 0.111, 0.025])
    b.ball(cream, [s * 0.539, -0.353, 0.066], [0.079, 0.074, 0.02])
    b.ball(body, [s * 0.558, -0.339, 0.078], [0.045, 0.044, 0.014])
    b.ball(ink, [s * 0.474, 0.282, 0.011], [0.367, 0.686, 0.068], [0, 0, -s * 52], 30)
    b.ball(tips, [s * 0.447, 0.265, 0.029], [0.316, 0.614, 0.064], [0, 0, -s * 52], 28)
    b.ball(gold, [s * 0.342, 0.197, 0.047], [0.217, 0.451, 0.055], [0, 0, -s * 55], 22)
    b.ball(cream, [s * 0.324, 0.182, 0.062], [0.104, 0.33, 0.044], [0, 0, -s * 55], 18)
    for (const [x, y, r] of [
      [0.69, 0.705, 0.036],
      [0.798, 0.693, 0.042],
      [0.893, 0.644, 0.049],
      [0.961, 0.563, 0.052],
      [0.992, 0.471, 0.033],
      [0.735, 0.402, 0.086],
      [0.828, 0.289, 0.05],
    ]) {
      b.ball(cream, [s * x, y, 0.074], [r, r, 0.019], identity, 12)
    }
    for (const [x, y] of [
      [0.271, -0.535],
      [0.36, -0.59],
      [0.46, -0.608],
      [0.556, -0.591],
      [0.637, -0.552],
    ]) {
      b.ball(cream, [s * x, y, 0.031], [0.023, 0.023, 0.015], identity, 10)
    }
  }
}
export function propAnimal(b: Builder, a: Actor) {
  if (a.kind === 'butterfly') return butterfly(b)
  const bee = a.kind === 'bee',
    whale = a.kind === 'whale',
    fish = a.kind === 'fish',
    dino = a.kind === 'dinosaur'
  const navy = b.mat('Ink', '#202031', 'Gloss', 0.31),
    cream = b.mat('Cream', '#fff0c9', 'Felt'),
    gold = b.mat('Gold', '#f6991b')
  const body = b.mat(
    'Body',
    whale ? '#3676ab' : bee ? '#ffc137' : dino ? '#6dab4a' : fish ? '#fa6f2b' : '#387dba',
    fish ? 'Gloss' : 'Felt',
  )
  const feather = b.mat('Tips', bee ? '#b4e4ee' : dino ? '#fdab47' : fish ? '#edd067' : '#21567c', 'Felt')
  const root = b.bone('Body', b.root, p(0, dino ? 0.72 : 0.694, 0), 2)
  b.ball(
    body,
    identity,
    whale ? [1.019, 0.551, 0.533] : dino ? [0.597, 0.427, 0.351] : [0.552, 0.381, 0.354],
    undefined,
    28,
  )
  if (bee) {
    for (let i = -1; i <= 1; i++)
      b.ring(navy, [i * 0.214 - 0.07, 0, 0], 0.346 - Math.abs(i) * 0.022, 0.043, [0, 90, 0])
  } else b.ball(cream, [0.055, -0.146, 0.019], whale ? [0.884, 0.431, 0.515] : [0.444, 0.263, 0.322])
  const head = b.bone('Head', root, p(dino ? 0.551 : whale ? 0.399 : 0.345, dino ? 0.567 : 0.125, 0.036), 3)
  if (!fish && !whale) b.ball(body, identity, dino ? 0.437 : 0.37)
  if (dino) b.ball(body, [0.195, -0.052, 0.075], [0.346, 0.227, 0.355])
  for (const s of [-1, 1]) {
    const eye = b.bone('Eye ' + s, head, p(0.175, 0.057, s * (whale ? 0.447 : dino ? 0.333 : 0.293)), 5, s)
    b.at(eye).ball(navy, identity, 0.069)
    b.ball(cream, [0.017, 0.021, 0.054 * s], 0.02, undefined, 9)
    if (bee) {
      b.at(head).line(
        navy,
        [
          [0, 0.283, s * 0.09],
          [0.088, 0.426, s * 0.182],
          [0.171, 0.493, s * 0.2],
        ],
        0.012,
      )
      b.ball(navy, [0.171, 0.493, s * 0.2], 0.032)
    }
    if (!dino) {
      const flap = bee || a.kind === 'bird'
      b.bone('Wing ' + s, root, p(0, 0.048, s * 0.237, 0, s * 34, s * 22), flap ? 19 : 22, s, 0)
      const size = 0.451
      b.ball(
        feather,
        [s * size * 0.33, flap ? 0.29 : -0.19, s * 0.162],
        [size * 0.52, size, 0.087],
        [s * 22, 0, -s * 38],
      )
    } else {
      const leg = b.bone('Leg ' + s, root, p(0, -0.124, s * 0.224), 11, s)
      b.capsule(body, [0, -0.18, 0], [0.289, 0.301, 0.291])
      b.bone('Foot ' + s, leg, p(0.112, -0.492, 0.031), 13, s)
      b.ball(body, identity, [0.232, 0.124, 0.181])
      b.bone('Arm ' + s, root, p(0.382, 0.155, 0.244 * s), 8, s)
      b.capsule(body, [0.061, -0.054, 0], [0.107, 0.173, 0.107], [0, 0, 32])
    }
  }
  if (!bee) {
    b.bone('Tail', root, p(whale ? -0.83 : -0.444, 0, 0), 7)
    b.tube(body, [-0.273, 0.057, 0], 0.031, whale ? 0.325 : 0.214, 0.763, [0, 0, 76])
    if (whale || fish) {
      for (const s of [-1, 1])
        b.ball(feather, [-0.536, 0.15 + s * 0.138, 0], [0.149, 0.351, 0.119], [0, 0, s * 38])
    } else if (!dino) b.at(head).tube(gold, [0.342, -0.017, 0], 0, 0.124, 0.313, [0, 0, -90])
  }
}
export function propVehicle(b: Builder, a: Actor) {
  const coral = b.mat('Paint', '#e84228', 'Gloss', 0.33),
    blue = b.mat('Windows', '#4a98b2', 'Gloss', 0.16),
    white = b.mat('Canvas', '#fff0d3', 'Woven')
  const ink = b.mat('Tires', '#28303b'),
    gold = b.mat('Brass', '#ffc549', 'Metal'),
    wood = b.mat('Wood', '#7b422c', 'Grain')
  if (a.kind === 'car') {
    b.box(coral, [0, 0.41, 0], [1.893, 0.481, 0.833], undefined, 0.19)
    b.box(coral, [-0.096, 0.763, 0], [1.107, 0.58, 0.786], undefined, 0.24)
    for (const s of [-1, 1])
      for (const j of [-1, 1]) {
        b.at(b.root).box(blue, [-0.089 + j * 0.23, 0.79, 0.362 * s], [0.411, 0.303, 0.101], undefined, 0.145)
        b.bone('Wheel ' + s + ' ' + j, b.root, p(j * 0.566, 0.269, s * 0.387), 24, -283)
        b.tube(ink, identity, 0.252, 0.252, 0.163, [90, 0, 0], 24)
        b.tube(gold, identity, 0.13, 0.13, 0.182, [90, 0, 0])
        b.box(white, [0.07, 0, s * 0.1], [0.074, 0.03, 0.029])
      }
    for (const s of [-1, 1]) b.at(b.root).ball(white, [0.92, 0.49, s * 0.235], [0.058, 0.116, 0.103])
  } else if (a.kind === 'boat') {
    b.loft(coral, [
      [0.018, 0.67, 0.224],
      [0.411, 0.983, 0.422],
      [0.412, 0, 0.001],
    ])
    b.tube(wood, [0, 1.188, 0], 0.034, 0.034, 1.723)
    b.bone('Sail', b.root, p(0, 0.52, 0), 16)
    b.plate(
      white,
      [
        [-0.794, 0],
        [-0.073, 1.457],
        [-0.073, 0],
      ],
      0.051,
    )
    b.plate(
      blue,
      [
        [0.06, 0],
        [0.06, 1.178],
        [0.737, 0],
      ],
      0.055,
    )
    b.plate(
      coral,
      [
        [0, 1.545],
        [0, 1.318],
        [0.365, 1.458],
      ],
      0.023,
    )
  } else if (a.kind === 'balloon') {
    b.box(wood, [0, 0.168, 0], [0.463, 0.314, 0.422], undefined, 0.09)
    b.bone('Envelope', b.root, p(0, 1.528, 0), 16)
    for (let i = 0; i < 10; i++) {
      const x = Math.sin(i * 0.6283),
        z = Math.cos(i * 0.6283)
      b.ball(i % 2 ? coral : white, [x * 0.336, 0, z * 0.336], [0.364, 0.893, 0.364])
      b.branch(wood, [x * 0.32, -0.645, z * 0.32], [x * 0.204, -1.275, z * 0.204], 0.009)
    }
  } else {
    b.ball(coral, [0, 0.51, 0], [1.086, 0.259, 0.256])
    b.ball(blue, [0.24, 0.696, 0], [0.296, 0.188, 0.21])
    b.box(gold, [0.112, 0.546, 0], [0.407, 0.092, 2.34], undefined, 0.267)
    b.box(coral, [-0.85, 0.694, 0], [0.336, 0.442, 0.116], undefined, 0.208)
    b.bone('Propeller', b.root, p(1.054, 0.526, 0), 18)
    b.ball(ink, identity, [0.06, 0.56, 0.062])
    b.ball(gold, identity, 0.109)
  }
}
