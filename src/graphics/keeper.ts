import { type Actor, type V3, poses as p } from '../core/types'
import { Builder } from './builder'

// Silas Bell, an original orchard keeper. The head, glasses, periwig-style
// curls, gaiters, brass fasteners and linen collar are all real geometry.
export function keeper(b: Builder, a: Actor) {
  const skin = b.mat('Skin', '#f4b17e', 'Smooth', 0.76),
    blush = b.mat('Cheeks', '#e98765', 'Smooth', 0.72)
  const hair = b.mat('Curls', '#c8c5bd', 'Felt', 0.77, 1.3),
    silver = b.mat('Silver', '#ede7d8', 'Felt', 0.76)
  const grey = b.mat('Sideburns', '#878689', 'Felt')
  const brow = b.mat('Eyebrows', '#67636a', 'Felt'),
    eyes = b.mat('Eyes', '#251923', 'Gloss', 0.15)
  const iris = b.mat('Iris', '#435e59', 'Gloss', 0.29),
    white = b.mat('Linen', '#fff0cf', 'Woven', 0.77, 1.37)
  const bright = b.mat('Highlights', '#fff8dd', 'Light')
  const brass = b.mat('Brass', '#edb253', 'Metal', 0.27),
    wire = b.mat('Spectacles', '#573624', 'Metal', 0.36)
  const vest = b.mat('Waistcoat', '#9b3426', 'Woven', 0.73, 1.3),
    trim = b.mat('Braid', '#d58943', 'Grain')
  const trouser = b.mat('Breeches', '#344c4e', 'Woven')
  const leather = b.mat('Shoes', '#643626', 'Grain'),
    soles = b.mat('Soles', '#311e1c', 'Grain')
  const tie = b.mat('Neckerchief', '#1d6665', 'Woven')
  const hips = b.bone('Hips', b.root, p(0, 0.748, 0), 1)
  b.ball(trouser, [0, 0.017, 0], [0.358, 0.23, 0.303], undefined, 24)
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'L' : 'R'
    const thigh = b.bone('Thigh.' + l, hips, p(s * 0.164, -0.046, 0, 6 * s, 8 * s, 9 * s), 11, s)
    b.loft(trouser, [
      [-0.317, 0],
      [-0.29, 0.118, 0.135],
      [-0.222, 0.152, 0.168],
      [-0.103, 0.169, 0.184],
      [0.081, 0.153, 0.153],
      [0.11, 0],
    ])
    b.ring(trouser, [0, -0.253, 0], 0.129, 0.022)
    b.ball(brass, [0.112 * s, -0.261, 0.097], 0.021, undefined, 10)
    const knee = b.bone('Shin.' + l, thigh, p(0, -0.268, 0, -6 * s), 12, s)
    b.capsule(white, [0, -0.113, 0], [0.211, 0.22, 0.223])
    b.ring(white, [0, -0.038, 0], 0.104, 0.017)
    b.bone('Foot.' + l, knee, p(0, -0.278, 0.02, 0, 0, -9 * s), 13, s)
    b.ball(leather, [0, 0, -0.032], [0.147, 0.127, 0.174])
    b.ball(leather, [0, -0.021, 0.079], [0.172, 0.113, 0.261], undefined, 21)
    b.box(soles, [0, -0.112, 0.056], [0.342, 0.087, 0.487], undefined, 0.306)
    b.ball(soles, [0, -0.109, 0.168], [0.166, 0.043, 0.183])
    b.box(leather, [0, 0.046, 0.142], [0.214, 0.103, 0.108], [-30, 0, 0], 0.16)
    b.box(brass, [0, 0.079, 0.178], [0.127, 0.057, 0.077], [32, 0, 0], 0.084)
    b.box(soles, [0, 0.092, 0.192], [0.088, 0.032, 0.061], [32, 0, 0])
    b.box(brass, [0, 0.104, 0.206], [0.015, 0.019, 0.048], [32, 0, 0])
  }
  const spine = b.bone('Spine', hips, p(0, 0.071, 0), 2)
  b.loft(
    vest,
    [
      [-0.192, 0.17, 0.16],
      [-0.145, 0.351, 0.303, 0, 0.022],
      [-0.036, 0.394, 0.359, 0, 0.034],
      [0.115, 0.398, 0.36, 0, 0.031],
      [0.309, 0.379, 0.315, 0, 0.012],
      [0.447, 0.343, 0.26],
      [0.557, 0.276, 0.179],
      [0.57, 0],
    ],
    undefined,
    undefined,
    28,
  )
  b.ring(trim, [0, -0.104, 0.03], 0.366, 0.011, undefined, [1, 0.883, 1])
  b.line(
    trim,
    [
      [0, -0.141, 0.346],
      [0.008, -0.043, 0.401],
      [0.01, 0.096, 0.402],
      [0.012, 0.248, 0.361],
      [0.009, 0.369, 0.307],
      [0, 0.468, 0.244],
    ],
    0.008,
    17,
  )
  for (const side of [-1, 1]) {
    b.line(
      trim,
      [
        [0.09 * side, -0.111, 0.33],
        [side * 0.214, -0.133, 0.289],
        [side * 0.316, -0.108, 0.208],
      ],
      0.01,
    )
    b.box(vest, [side * 0.209, 0.028, 0.342], [0.192, 0.068, 0.032], [0, side * 27, side * 5], 0.086)
    b.box(trim, [side * 0.211, 0.056, 0.359], [0.177, 0.009, 0.009], [0, side * 27, side * 5])
    b.plate(
      vest,
      [
        [0, 0],
        [0.127 * side, 0.162],
        [0.096 * side, 0.227],
        [0.146 * side, 0.277],
        [0.076 * side, 0.357],
        [-0.022 * side, 0.231],
      ],
      0.054,
      [side * 0.056, 0.19, 0.365],
      [-23, side * 7, 0],
    )
  }
  for (let i = 0; i < 5; i++) {
    const y = i * 0.098 - 0.048
    b.ball(brass, [0.047, y, 0.402 - Math.pow(y - 0.047, 2) * 0.91], [0.025, 0.026, 0.014])
  }
  for (let i = 0; i < 17; i++) {
    const t = i / 16
    b.ball(
      brass,
      [-0.236 + 0.277 * t, 0.042 - 0.123 * Math.sin(t * Math.PI) + 0.078 * t, 0.356 + 0.055 * t],
      0.009,
      undefined,
      7,
    )
  }
  b.ball(white, [0, 0.471, 0.138], [0.181, 0.164, 0.134])
  b.ring(tie, [0, 0.525, 0], 0.262, 0.067, [84, 0, 0], [1, 0.928, 1])
  b.plate(
    tie,
    [
      [-0.142, 0.043],
      [0.12, 0.048],
      [0.047, -0.084],
      [0.094, -0.198],
      [-0.022, -0.161],
      [-0.104, -0.193],
      [-0.07, -0.08],
    ],
    0.05,
    [0, 0.49, 0.281],
    [-24, 0, 0],
  )
  b.ball(tie, [0, 0.471, 0.326], [0.098, 0.059, 0.057])
  b.ball(brass, [0, 0.477, 0.379], 0.021)
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'L' : 'R',
      hold = s === 1 && a.variant === 'woodcutter'
    const shoulder = b.bone(
      'Shoulder.' + l,
      spine,
      p(s * 0.309, 0.374, 0, hold ? -32 : -9, 0, hold ? 51 : s * 15),
      8,
      s,
    )
    b.capsule(white, [0, -0.083, 0], [0.286, 0.188, 0.278])
    for (let k = 0; k < 3; k++) b.ring(white, [0, -0.133 - k * 0.046, 0], 0.123, 0.026, [-4, 0, s * 7])
    b.ball(brass, [s * 0.072, -0.175, 0.128], 0.022)
    const elbow = b.bone('Elbow.' + l, shoulder, p(0, -0.249, 0, hold ? -18 : -25, 0, hold ? 42 : 0), 9, s)
    b.capsule(skin, [0, -0.089, 0], [0.19, 0.148, 0.184])
    b.bone('Hand.' + l, elbow, p(0, -0.225, 0, hold ? 34 : 0, hold ? -6 : 0, hold ? -102 : 0), 10, s)
    b.ball(skin, [0, -0.007, 0], [0.119, 0.144, 0.092])
    for (let i = 0; i < 4; i++)
      b.ball(
        skin,
        hold ? [0.033, (i - 1.5) * 0.058, 0.069] : [(i - 1.5) * 0.05, -0.082, 0.038],
        hold ? [0.08, 0.039, 0.05] : [0.035, 0.082, 0.056],
        [0, 0, hold ? -5 : 7],
        12,
        0.98,
      )
    b.ball(
      skin,
      hold ? [-0.061, 0.041, 0.113] : [-s * 0.082, 0.011, 0.075],
      [0.046, 0.081, 0.049],
      [5, 5, hold ? 39 : s * 23],
    )
  }
  const head = b.bone('Head', spine, p(0, 0.966, 0.024, 0, -8, -4), 3)
  b.loft(
    skin,
    [
      [-0.456, 0],
      [-0.437, 0.139, 0.157, 0, 0.067],
      [-0.382, 0.302, 0.283, 0, 0.074],
      [-0.29, 0.411, 0.354, 0, 0.043],
      [-0.159, 0.486, 0.409, 0, 0.041],
      [0.023, 0.498, 0.438],
      [0.175, 0.483, 0.429],
      [0.315, 0.423, 0.378],
      [0.426, 0.253, 0.271],
      [0.479, 0],
    ],
    undefined,
    undefined,
    36,
    0.907,
  )
  b.ball(hair, [0, 0.101, -0.146], [0.541, 0.514, 0.454], undefined, 24)
  // Pin curls and a part above the brow. Each curl is three nested locks.
  for (let i = 0; i < 15; i++) {
    const t = (i / 15) * Math.PI * 2
    const x = Math.sin(t),
      z = Math.cos(t)
    const y = 0.165 + 0.254 * Math.max(z, 0) + 0.034 * Math.sin(5 * t)
    const size = 0.153 + 0.025 * Math.cos(t * 7)
    b.ball(
      i % 3 ? hair : silver,
      [x * 0.441, y, z * 0.311 - 0.044],
      [size, size * 1.082, size],
      undefined,
      15,
    )
    if (z < 0.22) b.ball(grey, [x * 0.448, y - 0.213, z * 0.353 - 0.047], [0.128, 0.177, 0.163])
  }
  for (let k = -2; k <= 2; k++) {
    b.ball(
      k < 1 ? hair : silver,
      [k * 0.135 - 0.031, 0.441 + 0.056 * Math.cos(k * 1.53), 0.044],
      [0.184, 0.149, 0.236],
      [-20, k * 14, -20],
      18,
    )
  }
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'L' : 'R'
    b.at(head)
    for (let i = 0; i < 3; i++) {
      const pos: V3 = [s * (0.432 + 0.049 * Math.sin(i * 1.324)), 0.232 - i * 0.145, 0.147 - i * 0.014]
      b.ball(i === 2 ? grey : hair, pos, [0.137, 0.154, 0.138], undefined, 16)
      b.ring(
        i === 2 ? hair : silver,
        [pos[0], pos[1] + 0.011, pos[2] + 0.099],
        0.077,
        0.028,
        [1, s * 34, 0],
        [1, 1, 1],
        18,
      )
    }
    b.ball(blush, [s * 0.297, -0.165, 0.36], [0.138, 0.079, 0.049], [-8, s * 27, s * 6], undefined, 0.984)
    b.ball(skin, [s * 0.334, -0.204, 0.326], [0.12, 0.095, 0.077], [0, s * 30, 0])
    b.line(
      wire,
      [
        [s * 0.349, -0.057, 0.444],
        [s * 0.439, -0.028, 0.319],
        [s * 0.49, -0.029, 0.152],
      ],
      0.014,
    )
    b.ring(wire, [s * 0.203, -0.058, 0.445], 0.153, 0.015, [-9, s * 9, 0], undefined, 38)
    b.ring(brass, [s * 0.203, -0.058, 0.454], 0.153, 0.007, [-9, s * 9, 0], undefined, 38)
    b.ball(brass, [s * 0.361, -0.052, 0.431], 0.02)
    b.bone('Ear.' + l, head, p(s * 0.494, -0.112, 0.062), 4, s)
    b.ball(skin, [0, 0, 0], [0.102, 0.143, 0.094])
    b.ball(blush, [s * 0.028, -0.006, 0.043], [0.056, 0.083, 0.055])
    b.bone('Eyebrow.' + l, head, p(s * 0.203, 0.167, 0.414, 0, 18 * s, 0))
    b.line(
      brow,
      [
        [-0.106 * s, 0.012, 0],
        [-0.031 * s, 0.038, 0],
        [0.062 * s, 0.033, 0],
        [0.115 * s, 0.007, -0.011],
      ],
      0.033,
      11,
      9,
    )
    b.ball(brow, [-0.102 * s, 0.018, 0], 0.033)
    b.bone('Eye.' + l, head, p(s * 0.203, 0.018, 0.415, 0, 14 * s, 0), 5, s)
    b.ball(white, [0, 0, 0], [0.109, 0.122, 0.043], undefined, 22)
    b.ball(iris, [0.014, 0.002, 0.023], [0.084, 0.104, 0.047], undefined, 22)
    b.ball(eyes, [0.021, 0.009, 0.038], [0.066, 0.084, 0.05], undefined, 24)
    b.ball(bright, [-0.004, 0.048, 0.079], [0.024, 0.025, 0.012])
    b.ball(bright, [0.05, -0.019, 0.084], 0.009, undefined, 8)
  }
  b.at(head)
  b.line(
    wire,
    [
      [-0.052, -0.044, 0.465],
      [0, -0.01, 0.474],
      [0.052, -0.044, 0.465],
    ],
    0.012,
  )
  b.ball(skin, [0, -0.074, 0.448], [0.09, 0.128, 0.097])
  b.ball(blush, [0, -0.118, 0.51], [0.127, 0.094, 0.106], undefined, 22)
  b.ball(hair, [0, -0.387, 0.3], [0.185, 0.104, 0.108], undefined, 20)
  b.ball(silver, [0, -0.419, 0.323], [0.126, 0.103, 0.084])
  b.bone('Mouth', head, p(0, -0.29, 0.418), 6)
  b.ball(eyes, [0, 0, 0], [0.109, 0.03, 0.017])
  b.line(
    wire,
    [
      [-0.167, 0.038, -0.02],
      [-0.103, 0.009, 0.005],
      [0, -0.012, 0.004],
      [0.102, 0.009, 0.005],
      [0.174, 0.036, -0.028],
    ],
    0.012,
  )
  b.ball(blush, [0, -0.018, 0.015], [0.056, 0.011, 0.008])
  for (const s of [-1, 1]) {
    b.bone('Moustache.' + (s < 0 ? 'L' : 'R'), head, p(0.02 * s, -0.201, 0.47, 0, 0, -s * 18), 4, s)
    b.ball(silver, [s * 0.103, 0, -0.006], [0.151, 0.067, 0.063], [0, s * 12, 0], 20)
    b.line(
      silver,
      [
        [s * 0.137, 0.005, -0.014],
        [s * 0.224, 0, -0.039],
        [s * 0.292, 0.059, -0.067],
        [s * 0.273, 0.091, -0.078],
      ],
      0.029,
      13,
      8,
    )
  }
}
