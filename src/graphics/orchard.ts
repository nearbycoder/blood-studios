import { type V3, poses as p } from '../core/types'
import { Builder } from './builder'

export function apple(b: Builder, at: V3 = [0, 0.145, 0], s = 1, angle = 0, detail = 18) {
  const red = b.mat('Apple skin', '#e93227', 'Gloss', 0.36),
    stem = b.mat('Stem', '#6d391e', 'Bark')
  const leaf = b.mat('Apple leaf', '#80ac33', 'Leaves')
  const v = (x: number, y: number, z: number): V3 => [at[0] + s * x, at[1] + s * y, at[2] + s * z]
  b.ball(red, at, [0.129 * s, 0.136 * s, 0.13 * s], [angle * 6, 0, angle * 10], detail)
  for (const k of [-1, 1])
    b.ball(red, v(k * 0.044, 0.039, 0), [0.097 * s, 0.101 * s, 0.125 * s], undefined, Math.max(8, detail - 4))
  b.branch(stem, v(0, 0.086, 0), v(angle * 0.05, 0.209, 0), 0.014 * s, 0.009 * s)
  b.leaf(
    leaf,
    v(angle * 0.028, 0.172, 0),
    [0.1 * s, 0.159 * s, 0.19 * s],
    [39, angle * 33, angle > 0 ? 66 : -53],
  )
}

export function hatchet(b: Builder) {
  const wood = b.mat('Hickory', '#a45727', 'Grain'),
    leather = b.mat('Grip', '#663523', 'Bark')
  const iron = b.mat('Forged steel', '#556173', 'Metal', 0.45),
    edge = b.mat('Honed edge', '#c7d4d5', 'Metal', 0.23)
  b.loft(
    wood,
    [
      [-0.27, 0.021, 0.032, 0.005],
      [-0.255, 0.061, 0.042, 0.006],
      [-0.224, 0.066, 0.045, 0.003],
      [-0.19, 0.049, 0.041],
      [0.0, 0.048, 0.042],
      [0.25, 0.042, 0.039, -0.013],
      [0.51, 0.059, 0.048],
      [0.724, 0.061, 0.045],
      [0.729, 0],
    ],
    undefined,
    undefined,
    16,
    0.82,
  )
  for (let i = 0; i < 9; i++)
    b.ring(leather, [0, -0.196 + i * 0.031, 0], 0.046, 0.008, [-0, 0, 0], [1, 0.91, 1], 16)
  b.bone('Axe head', b.root, p(0, 0.574, 0), 14)
  b.plate(
    iron,
    [
      [-0.12, 0.112],
      [0.082, 0.107],
      [0.253, 0.162],
      [0.284, -0.155],
      [0.121, -0.055],
      [0.032, -0.092],
      [-0.12, -0.084],
    ],
    0.093,
    undefined,
    undefined,
    0.015,
  )
  b.plate(
    edge,
    [
      [0.247, 0.17],
      [0.314, 0.194],
      [0.344, 0.06],
      [0.347, -0.064],
      [0.332, -0.199],
      [0.263, -0.165],
      [0.274, -0.011],
    ],
    0.064,
  )
  b.box(iron, [-0.01, 0.012, 0], [0.179, 0.225, 0.14], undefined, 0.15)
  b.ball(edge, [0, 0.016, 0.07], [0.022, 0.022, 0.009])
}

export function tree(b: Builder) {
  const wood = b.mat('Trunk', '#844526', 'Bark', 0.82, 1.2)
  const bark = b.mat('Bark ridges', '#5a2d21', 'Bark')
  const ring = b.mat('Heartwood', '#ffbd67', 'Grain')
  const greens = ['#6d9b26', '#92b331', '#46792b', '#b5c543', '#54872e'].map((c, i) =>
    b.mat('Foliage ' + (i + 1), c, 'Leaves', 0.93),
  )
  const loose = b.mat('Sunlit leaves', '#b6cd42', 'Leaves')
  const cut = 0.64
  b.loft(
    wood,
    [
      [-0.1, 0.385, 0.317],
      [0.029, 0.34, 0.281],
      [0.193, 0.254, 0.229, -0.018],
      [0.43, 0.219, 0.212, -0.009],
      [cut, 0.197, 0.211],
      [cut + 0.012, 0],
    ],
    undefined,
    undefined,
    18,
  )
  b.tube(ring, [0, cut + 0.004, 0], 0.179, 0.196, 0.016)
  for (let i = 0; i < 7; i++) {
    const t = i * 2.4
    b.branch(wood, [0, 0.23, 0], [0.5 * Math.cos(t), -0.018, 0.49 * Math.sin(t)], 0.159, 0.048, 9)
  }
  const hinge = b.bone('Fall pivot', b.root, p(0, cut, 0), 15)
  b.loft(
    wood,
    [
      [0, 0.201, 0.207],
      [0.27, 0.211, 0.214, 0.007],
      [0.57, 0.19, 0.179, 0.059],
      [1.02, 0.198, 0.171, 0.036],
      [1.34, 0.149, 0.167, -0.042],
      [1.65, 0.137, 0.134, -0.077],
      [2.17, 0.08, 0.084, 0.025],
      [2.65, 0.029],
    ],
    undefined,
    undefined,
    19,
  )
  for (let i = 0; i < 7; i++) {
    const t = i * 0.88,
      rx = Math.sin(t),
      rz = Math.cos(t)
    b.line(
      bark,
      [
        [0.192 * rx, 0.018, 0.2 * rz],
        [0.221 * rx + 0.013, 0.25, 0.202 * rz],
        [0.188 * rx + 0.055, 0.59, 0.169 * rz],
        [0.185 * rx + 0.038, 1.1, 0.156 * rz],
      ],
      0.009,
      11,
      5,
    )
  }
  b.plate(
    ring,
    [
      [-0.127, 0.49],
      [-0.052, 0.295],
      [-0.064, 0.17],
      [0.019, 0.005],
      [-0.031, 0.178],
      [0.024, 0.293],
    ],
    0.009,
    [0, 0.69, 0.191],
    [0, 0, -3],
  )
  b.ball(bark, [0.039, 0.735, 0.162], [0.063, 0.104, 0.013])
  b.ball(wood, [0.044, 0.736, 0.171], [0.044, 0.077, 0.009])
  b.ball(bark, [0.047, 0.746, 0.18], [0.024, 0.044, 0.006])
  const branches: V3[] = [
    [-0.8, 2.685, 0.02],
    [0.93, 2.29, -0.04],
    [-0.22, 2.37, -0.83],
    [0.225, 2.68, 0.52],
    [0.35, 3.16, -0.15],
    [-0.39, 3.06, 0.04],
  ]
  branches.forEach(([x, y, z], k) => {
    const h = k < 3 ? 1.54 + k * 0.14 : 1.95
    const branch = b.bone('Bough ' + (k + 1), hinge, p(0.018, h - cut, 0), 16, 1, k)
    const q: V3 = [x * 0.61, (y - h) * 0.35, z * 0.58],
      v: V3 = [x, y + 0.205 - h, z]
    b.branch(wood, [0, 0, 0], q, 0.136, 0.093, 12)
    b.branch(wood, q, v, 0.096, 0.048, 12)
    b.ball(wood, q, 0.097)
    b.branch(wood, q, [x * 0.48, y - h, z + 0.255], 0.068, 0.035)
    for (let l = 0; l < 6; l++) {
      const theta = l * 2.399 + k
      const cx = x + (l === 0 ? 0 : 0.388 * Math.sin(theta))
      const cy = y - h + (l === 0 ? 0.416 : 0.194 + 0.285 * b.rand()),
        cz = z + 0.407 * Math.cos(theta)
      const r = l === 0 ? 0.674 : 0.385 + b.rand() * 0.153
      b.ball(greens[(k + l) % 5], [cx, cy, cz], [r, r * 0.85, r * 0.92], [b.rand() * 18, k * 28, l * 16], 12)
      for (let j = 0; j < 9; j++) {
        const phi = b.rand() * 6.28,
          lat = (b.rand() - 0.5) * 2.47
        const x0 = cx + Math.cos(phi) * r * 0.89 * Math.cos(lat),
          y0 = cy + Math.sin(lat) * r * 0.8,
          z0 = cz + Math.sin(phi) * r * 0.88 * Math.cos(lat)
        b.leaf(
          greens[Math.floor(b.rand() * greens.length)],
          [x0, y0, z0],
          [0.123 + b.rand() * 0.12, 0.18 + b.rand() * 0.119, 0.16],
          [b.rand() * 98, b.rand() * 163, b.rand() * 241],
          0.86 + b.rand() * 0.28,
        )
      }
    }
    for (let i = 0; i < 3; i++) {
      const ax = x + (i - 1) * 0.342,
        az = z + (i === 1 ? 0.475 : 0.279) + b.rand() * 0.125,
        ay = y - h - 0.13 + b.rand() * 0.16
      b.at(branch).branch(bark, [ax + 0.018, ay + 0.342, az - 0.05], [ax, ay + 0.108, az], 0.015, 0.009, 6)
      b.leaf(loose, [ax, ay + 0.15, az], [0.17, 0.24, 0.245], [59, k * 31, i % 2 ? 77 : -64])
      b.bone('Apple ' + (k * 3 + i + 1), branch, p(ax, ay, az), 17, ay + h, b.rand() * 6)
      apple(b, [0, 0, 0], 1.02 + b.rand() * 0.22, b.rand() - 0.5, 14)
    }
  })
  for (let i = 0; i < 14; i++) {
    b.bone('Wood chip ' + (i + 1), b.root, p(-0.208, 0.72, 0.07), 23, b.rand() * 2.2 - 1.1, b.rand() * 6)
    b.gem(ring, [0, 0, 0], [0.042, 0.014, 0.028], [0, b.rand() * 64, b.rand() * 126])
  }
}
export function fence(b: Builder) {
  const rails = b.mat('Rails', '#d09250', 'Grain', 0.94)
  const posts = b.mat('Posts', '#b97242', 'Bark')
  const pegs = b.mat('Nails', '#564034', 'Metal')
  for (let i = -3; i <= 3; i++) {
    b.bone('Post ' + (i + 4), b.root, p(i * 1.54, 0, 0, 0, 0, Math.sin(i) * 4))
    b.box(posts, [0, 0.442, 0], [0.137, 0.986, 0.138], undefined, 0.047)
    b.tube(rails, [0, 0.957, 0], 0.055, 0.105, 0.101, [0, 45, 0], 4)
    for (const y of [0.287, 0.706]) {
      b.ball(pegs, [0, y, 0.078], 0.022, undefined, 7)
      if (i !== 3)
        b.box(rails, [0.77, y, -0.075], [1.602, 0.163, 0.093], [0, 0, Math.sin(i + 0.62) * 4], 0.029)
    }
  }
}
export function cottage(b: Builder) {
  const wall = b.mat('Limewash', '#ffe4ad', 'Speckles'),
    beam = b.mat('Beams', '#78422a', 'Grain')
  const red = b.mat('Terracotta', '#bc4025', 'Stripes'),
    warm = b.mat('Window glow', '#ffba4b', 'Light')
  b.box(wall, [0, 0.86, 0], [2.7, 1.78, 1.93])
  b.plate(
    wall,
    [
      [-1.35, 0],
      [0, 1.29],
      [1.35, 0],
    ],
    1.93,
    [0, 1.718, 0],
  )
  for (const s of [-1, 1]) {
    b.box(red, [s * 0.73, 2.281, 0], [2.278, 0.177, 2.387], [0, 0, -s * 43], 0.05)
    b.box(beam, [s * 1.31, 0.86, 0.976], [0.102, 1.757, 0.131])
    b.box(beam, [s * 0.781, 1.046, 0.979], [0.591, 0.714, 0.117], undefined, 0.06)
    b.box(warm, [s * 0.781, 1.046, 1.04], [0.5, 0.612, 0.05])
    b.box(beam, [s * 0.781, 1.046, 1.076], [0.043, 0.66, 0.035])
    b.box(beam, [s * 0.781, 1.046, 1.076], [0.53, 0.042, 0.034])
  }
  b.box(beam, [0.751, 2.56, -0.398], [0.293, 1.08, 0.308])
  b.box(red, [0.751, 3.087, -0.398], [0.357, 0.154, 0.36])
  b.bone('Door', b.root, p(-0.291, 0, 0.987))
  b.box(beam, [0.291, 0.561, 0], [0.586, 1.134, 0.083], undefined, 0.047)
  b.ball(warm, [0.468, 0.563, 0.058], 0.046)
}
export function pine(b: Builder, x = 0, z = 0, s = 1, y = 0) {
  const greens = ['#2b5d48', '#407e50', '#6d994a']
  b.tube(
    b.mat('Pinewood', '#754730', 'Bark'),
    [x, y + 0.4 * s, z],
    s * 0.063,
    s * 0.118,
    s * 0.931,
    undefined,
    7,
  )
  greens.forEach((g, i) =>
    b.tube(
      b.mat('Needles ' + i, g, 'Leaves'),
      [x, y + (1.03 + i * 0.47) * s, z],
      0.012 * s,
      s * (0.67 - i * 0.085),
      s * 1.34,
      undefined,
      10,
    ),
  )
}
export function flower(b: Builder, x = 0, y = 0, z = 0, s = 1, which = 0) {
  const green = b.mat('Shoots', '#659539', 'Leaves')
  const gold = b.mat('Pollen', '#f89f18')
  const petals = b.mat('Petals ' + which, ['#fff8de', '#ffc032', '#fe8b56', '#d384e2'][which], 'Smooth')
  b.branch(green, [x, y, z], [x, y + s * 0.8, z], 0.016 * s, 0.01 * s, 5)
  b.leaf(green, [x, y + 0.375 * s, z], [0.189 * s, 0.286 * s, 0.226 * s], [20, 26, -56])
  for (let i = 0; i < 7; i++) {
    const angle = (i * 2 * Math.PI) / 7
    b.ball(
      petals,
      [
        x + Math.sin(angle) * 0.099 * s,
        y + (0.8 + 0.08 * Math.cos(angle)) * s,
        z - 0.052 * Math.cos(angle) * s,
      ],
      [0.055 * s, 0.105 * s, 0.039 * s],
      [-25, 0, (-i * 360) / 7],
      7,
    )
  }
  b.ball(gold, [x, y + 0.806 * s, z + 0.032 * s], [0.081 * s, 0.08 * s, 0.044 * s], [-25, 0, 0], 8)
}
