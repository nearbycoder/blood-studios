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
    : city
      ? ['#4e557c', '#6985ae', '#9074a6']
      : env === 'Forest'
        ? ['#144456', '#21645c', '#397357']
        : env === 'Field'
          ? ['#618675', '#a6b762', '#dfb546']
          : env === 'Sunset'
            ? ['#704c82', '#ad607f', '#e98d57']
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
          ? '#7c839f'
          : studio
            ? '#b6bfcb'
            : inside
              ? '#955334'
              : water
                ? '#2da4bc'
                : env === 'Field'
                  ? '#d6b74b'
                  : env === 'Forest'
                    ? '#648e45'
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
      b.box(land[i % 3], [0, h + 0.12, 0], [0.73, 0.25, 0.65])
      if (i % 3 === 1) {
        b.tube(land[0], [0.15, h + 0.56, 0], 0.022, 0.055, 0.86)
        b.ball(b.mat('Roof lights', '#ff6844', 'Light'), [0.15, h + 0.99, 0], 0.063)
      }
      for (let j = 0; j < h - 0.5; j += 0.68)
        for (let k = -1; k <= 1; k++) {
          const light = (i * 7 + k + Math.floor(j * 3)) % 5 === 0
          b.box(
            light ? b.mat('Windows', '#ffe491', 'Light') : b.mat('Glass', '#afd6e5', 'Gloss'),
            [k * 0.391, 0.37 + j, 0.82],
            [0.266, 0.408, 0.058],
          )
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
  if (env === 'Field') {
    const stems = b.mat('Wheat', '#c4852b', 'Grain'),
      straw = b.mat('Grain heads', '#ffe49b', 'Woven')
    for (let row = 0; row < 3; row++) {
      b.bone('Wheat ' + (row + 1), b.root, poses(0, 0, -3.5 - 1.75 * row))
      for (let i = 0; i < 105; i++) {
        const x = i * 0.162 - 8.4,
          h = 0.32 + row * 0.21 + rand() * 0.42,
          z = -rand() * 0.97
        b.tube(stems, [x, h / 2, z], 0.014, 0.023, h, undefined, 5)
        b.ball(straw, [x, h, z], [0.074, 0.15, 0.049], [0, 0, -14 - rand() * 13], 6)
      }
    }
    b.bone('Pasture fence', b.root, poses(0, 0, -8))
    const rail = b.mat('Fence timber', '#975027', 'Grain')
    for (let i = -9; i <= 9; i++) b.box(rail, [i * 1.44, 0.765, 0], [0.16, 1.53, 0.16])
    for (const h of [0.69, 1.27]) b.box(rail, [0, h, 0.03], [26, 0.12, 0.13])
  } else if (rural || ice) {
    b.at(hills)
    for (let i = 0; i < 37; i++) {
      const x = rand() * 27 - 13,
        z = -6.8 - rand() * 5.2
      pine(b, x, z, rand() * 1.17 + (env === 'Forest' ? 1.28 : 0.48), 0.1)
    }
    if (env === 'Orchard' && !b.p.actors.some((a) => a.kind === 'appleTree')) {
      const bark = b.mat('Orchard bark', '#995733', 'Bark'),
        fruit = b.mat('Fruit', '#e54530', 'Gloss')
      const leaves = [b.mat('Canopy', '#79a947', 'Leaves'), b.mat('Spring leaves', '#97bc3d', 'Leaves')]
      for (let i = -5; i <= 5; i++) {
        b.bone('Orchard tree ' + (i + 6), b.root, poses(i * 2.83 + 0.52, 0.04, -4.6 - Math.cos(i) * 1.08))
        b.tube(bark, [0, 0.82, 0], 0.098, 0.192, 1.64, undefined, 9)
        for (const side of [-1, 1, 0]) {
          const dx = side * 0.59,
            y = side === 0 ? 2.22 : 1.81
          b.ball(leaves[Number(!side)], [dx, y, 0], [0.784, 0.746, 0.622], undefined, 12)
          for (let j = 0; j < 3; j++)
            b.ball(
              fruit,
              [dx + (j - 1) * 0.338, y - 0.28 + 0.27 * Math.sin(i * 2 + j * 3 + side), 0.57],
              0.126,
              undefined,
              9,
            )
        }
      }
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
