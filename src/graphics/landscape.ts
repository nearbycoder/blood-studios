import { Builder } from './builder'
import { flower, pine } from './orchard'
import { poses } from '../core/types'

export function world(b: Builder, env = b.p.set) {
  const night = env === 'Space' || env === 'Moon',
    water = env === 'Ocean',
    dune = env === 'Desert',
    ice = env === 'Snow',
    city = env === 'City',
    inside = env === 'Library',
    studio = env === 'Studio'
  const hillColors = night
    ? ['#625e81', '#897e91', '#bcb1c8']
    : ice
      ? ['#8fb7cf', '#c3deea', '#e6f5fc']
      : dune
        ? ['#cb6f46', '#eb9754', '#ffd282']
        : water
          ? ['#157ea5', '#58bbbc', '#b4f9cf']
          : ['#34786b', '#68a464', '#97b84b']
  const land = hillColors.map((col, i) => b.mat('Hills ' + (i + 1), col, 'Speckles', 0.92))
  const soil = night
    ? '#ac9e9a'
    : ice
      ? '#d6e6f1'
      : dune
        ? '#ebaa59'
        : city
          ? '#767793'
          : studio
            ? '#b6bfcb'
            : inside
              ? '#955334'
              : water
                ? '#2da4bc'
                : '#9ab844'
  const grass = b.mat(
    'Ground',
    soil,
    water
      ? 'Water'
      : inside
        ? 'Grain'
        : night || city
          ? 'Stone'
          : ice || dune || studio
            ? 'Speckles'
            : 'Meadow',
    0.84,
  )
  const rand = b.rand
  if (env !== 'Space') b.box(grass, [0, -0.278, 0], [102, 0.539, 102])
  if (inside) {
    const timber = b.mat('Cabinet', '#6a3021', 'Grain')
    b.box(timber, [0, 3.2, -3], [25, 8, 0.21])
    for (let i = 0; i < 8; i++) {
      b.bone('Shelf ' + (i + 1), b.root, poses(0, i * 0.756, -2.795))
      b.box(timber, [0, 0, 0], [24, 0.112, 0.61])
      for (let j = -35; j <= 35; j++) {
        const h = 0.44 + rand() * 0.236
        const n = Math.floor(rand() * 5)
        b.box(
          b.mat('Spine ' + n, ['#a74a32', '#284e54', '#547759', '#476374', '#ca813b'][n], 'Woven'),
          [j * 0.22, h * 0.5 + 0.05, 0],
          [0.203, h, 0.342],
        )
      }
    }
    return
  }
  if (studio || env === 'Space') return
  if (city) {
    for (let i = 0; i < 35; i++) {
      const x = ((i % 14) - 6.5) * 1.73,
        z = -5 - Math.floor(i / 14) * 2.42,
        h = 1.2 + rand() * 5
      b.bone('Building ' + (i + 1), b.root, poses(x, 0, z))
      b.box(land[i % 3], [0, h * 0.5, 0], [1.55, h, 1.63])
      for (let j = 0; j < h - 0.5; j += 0.68)
        for (let k = -1; k <= 1; k++) {
          b.box(b.mat('Glass', '#c2e2eb', 'Gloss'), [k * 0.391, 0.37 + j, 0.82], [0.266, 0.408, 0.058])
        }
    }
    return
  }
  const rural = !(water || night || dune || ice)
  const hills = b.bone('Horizon', b.root, poses())
  for (let i = 0; i < 30; i++) {
    const x = ((i % 10) - 4.5) * 5.41,
      z = -26 + Math.floor(i / 10) * 7.35
    const y = (night ? 2.15 + rand() * 1.05 : 3 + rand() * 4) * (1.12 - Math.floor(i / 10) * 0.31)
    b.ball(land[Math.floor(i / 10)], [x, -1.17, z], [5.3 + rand() * 3.7, y, 4.9], undefined, 13)
  }
  if (rural || ice) {
    b.at(hills)
    for (let i = 0; i < 37; i++) {
      const x = rand() * 27 - 13,
        z = -6.8 - rand() * 5.2
      pine(b, x, z, rand() * 1.17 + 0.48, 0.1)
    }
    if (env === 'Forest')
      for (let i = 0; i < 12; i++)
        pine(b, (i % 2 ? 1 : -1) * (2.5 + rand() * 3.9), -0.9 - rand() * 4, 1.55 + rand())
  }
  if (!night) {
    const cloud = b.mat('Clouds', '#fffbf1', 'Cloud')
    for (let i = 0; i < 14; i++) {
      const x = ((i % 7) - 3) * 6 + rand() * 2.83,
        z = -14 - rand() * 11,
        y = 5 + rand() * 6
      b.bone('Cloud ' + (i + 1), b.root, poses(x, y, z), 20, 1, i)
      for (let j = 0; j < 5; j++)
        b.ball(
          cloud,
          [j - 2, rand() * 0.48, rand()],
          [1.1 + rand() * 0.69, 0.5 + rand() * 1.12, 1.1],
          undefined,
          11,
        )
    }
  }
  b.at(b.root)
  if (rural) {
    const path = b.mat('Path', '#e7b369', 'Speckles', 0.94)
    b.ball(path, [0, -0.058, 0.07], [1.79, 0.078, 1.15], undefined, 34)
    b.ball(path, [-1.12, -0.028, 2.03], [0.69, 0.056, 2.17], [0, -28, 0], 23)
    b.ball(path, [1.23, -0.023, -2.17], [0.494, 0.052, 3.46], [0, -23, 0], 21)
    const blades = ['#769728', '#5d8a2b', '#a9bf32', '#bad04c'].map((color, i) =>
      b.mat('Grass ' + i, color, 'Leaves'),
    )
    for (let i = 0; i < 890; i++) {
      const x = rand() * 9 - 4.5,
        z = rand() * 8 - 5.33
      if ((x * x) / 3.03 + (z * z) / 1.32 < 1 || Math.abs(x + z * 0.53) < 0.44) continue
      const m = blades[i % 4],
        h = rand() * 0.151 + 0.064
      for (let j = 0; j < 3; j++)
        b.leaf(
          m,
          [x, -0.028, z],
          [0.062, h * (0.68 + rand() * 0.74), 0.071],
          [rand() * 35, rand() * 60, (j - 1) * 35 + rand() * 25],
          0.88 + rand() * 0.17,
        )
    }
    for (let i = 0; i < 91; i++) {
      const x = rand() * 6.64 - 3.32,
        z = rand() * 4.59 - 3.174
      if ((x * x) / 3.37 + (z * z) / 1.58 < 1) continue
      flower(b, x, 0, z, 0.144 + rand() * 0.284, i % 4)
    }
    const gold = b.mat('Pollen lights', '#ffda6a', 'Light', 0.15)
    for (let i = 0; i < 62; i++) {
      b.bone(
        'Mote ' + (i + 1),
        b.root,
        poses(rand() * 9 - 4.5, 0.44 + rand() * 3.6, rand() * 5 - 3.9),
        20,
        1,
        rand() * 6.28,
      )
      b.ball(gold, [0, 0, 0], rand() * 0.012 + 0.004, undefined, 6)
    }
  }
  if (!water) {
    b.at(b.root)
    for (let i = 0; i < 65; i++) {
      const x = rand() * 8 - 4,
        z = rand() * 5 - 3
      if (x * x + z * z < 0.61) continue
      const s = 0.017 + rand() ** 3 * (Math.abs(x) > 1.8 ? 0.16 : 0.041)
      b.stone(
        b.mat('Pebbles', night ? '#6c6282' : '#b58855', 'Stone'),
        [x, 0.014, z],
        [s * 1.46, s * 0.763, s],
        [rand() * 30, rand() * 195, rand() * 15],
      )
    }
  }
}
