import { type Actor, poses as p } from '../core/types'
import { Builder } from './builder'

export function character(b: Builder, a: Actor) {
  const fox = a.kind === 'fox',
    cat = a.kind === 'cat',
    rabbit = a.kind === 'rabbit',
    robot = a.kind === 'robot',
    astronaut = a.kind === 'astronaut',
    human = a.kind === 'explorer'
  const wool = robot || astronaut ? 'Smooth' : 'Felt'
  const fur = b.mat(
    robot ? 'Shell' : human || astronaut ? 'Skin' : 'Fur',
    fox
      ? '#e86a26'
      : cat
        ? '#9d8d8e'
        : rabbit
          ? '#f4e4cb'
          : robot
            ? '#f8cf54'
            : human || astronaut
              ? '#bd7652'
              : '#aa6040',
    wool,
  )
  const white = b.mat('Cream', '#fff1cf', wool)
  const dark = b.mat('Paws', fox ? '#532d27' : robot ? '#2b3f52' : '#744031', wool)
  const pink = b.mat('Ear lining', '#f09377', 'Felt')
  const black = b.mat('Ink', '#241922', 'Smooth', 0.6)
  const glass = b.mat('Pupils', '#20131b', 'Gloss', 0.13)
  const glint = b.mat('Catch light', '#fffcf5', 'Light', 0.15)
  const iris = b.mat('Iris', '#7c4329', 'Gloss', 0.28)
  const shirt = b.mat('Shirt', astronaut ? '#eff1ec' : robot ? '#fdce6b' : '#f1ce89', 'Woven')
  const denim = b.mat(
    'Overalls',
    astronaut ? '#edf4f4' : robot ? '#3a5468' : '#24506a',
    robot || astronaut ? 'Smooth' : 'Woven',
    0.67,
    1.32,
  )
  const seam = b.mat('Binding', astronaut ? '#819099' : '#437991', 'Woven')
  const stitch = b.mat('Stitches', '#eeba7a', 'Smooth')
  const boot = b.mat('Boots', astronaut ? '#ece7e1' : '#793d26', 'Grain')
  const sole = b.mat('Soles', '#402621', 'Grain')
  const brass = b.mat('Brass', '#f5ad3e', 'Metal', 0.28)
  const scarf = b.mat('Bandana', fox ? '#158779' : rabbit ? '#ef6563' : '#d74930', 'Woven', 0.9, 1.5)
  const highlight = b.mat('Hem', fox ? '#71cc9e' : '#ffa673', 'Felt')
  const hips = b.bone('Hips', b.root, p(0, 0.73, 0), 1)
  b.ball(denim, [0, 0.045, 0], [0.361, 0.254, 0.3], undefined, 24)
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R'
    const leg = b.bone(
      'Thigh.' + label,
      hips,
      p(0.185 * side, -0.07, 0, side * 6, 9 * side, side * 7),
      11,
      side,
    )
    b.capsule(denim, [0, -0.085, 0], [0.304, 0.21, 0.32])
    const knee = b.bone('Shin.' + label, leg, p(0, -0.229, 0, -side * 6), 12, side)
    b.capsule(denim, [0, -0.053, 0], [0.275, 0.158, 0.291])
    b.tube(seam, [0, -0.096, 0], 0.149, 0.158, 0.073)
    b.ring(stitch, [0, -0.12, 0], 0.159, 0.005)
    b.bone('Foot.' + label, knee, p(0, -0.229, 0.024, 0, 0, -side * 7), 13, side)
    b.tube(boot, [0, 0.092, -0.012], 0.159, 0.157, 0.204)
    b.ring(sole, [0, 0.154, -0.012], 0.146, 0.016)
    b.ball(boot, [0, -0.014, 0.066], [0.176, 0.143, 0.247], undefined, 18)
    b.box(sole, [0, -0.127, 0.073], [0.358, 0.095, 0.477], [0, 0, 0], 0.25)
    b.ball(sole, [0, -0.126, 0.17], [0.179, 0.049, 0.155])
    for (const y of [0.046, 0.089])
      b.line(
        stitch,
        [
          [-0.095, y, 0.117],
          [0, y + 0.015, 0.164],
          [0.095, y, 0.117],
        ],
        0.011,
        6,
      )
  }
  if (!human && !robot && !astronaut) {
    const tail = b.bone('Tail', hips, p(-0.07, -0.014, -0.19, -33, -4, 109), 7)
    if (rabbit || a.kind === 'bear') b.ball(white, [0, 0.24, 0], 0.18)
    else {
      b.loft(
        fur,
        [
          [0, 0.075],
          [0.21, 0.14, 0.13, 0, -0.04],
          [0.48, 0.24, 0.23, 0.06, -0.11],
          [0.71, 0.268, 0.26, 0.21, -0.17],
          [0.87, 0.24, 0.21, 0.36, -0.21],
          [0.958, 0.2, 0.2, 0.47, -0.225],
        ],
        undefined,
        undefined,
        20,
      )
      b.bone('Tail tip', tail, p(0.45, 0.909, -0.22, 0, 0, -48), 7, -1, 0.5)
      b.loft(
        white,
        [
          [-0.194, 0.201, 0.194],
          [0.015, 0.225, 0.22],
          [0.16, 0.18, 0.182],
          [0.29, 0.09, 0.115, 0.027],
          [0.4, 0, 0.001, 0.094],
        ],
        undefined,
        undefined,
        18,
      )
    }
  }
  const spine = b.bone('Spine', hips, p(0, 0.086, 0), 2)
  b.loft(
    shirt,
    [
      [-0.058, 0.15],
      [0.037, 0.37, 0.28],
      [0.221, 0.351, 0.272],
      [0.419, 0.335, 0.254],
      [0.514, 0.276, 0.205],
      [0.58, 0.153, 0.15],
      [0.583, 0],
    ],
    undefined,
    undefined,
    28,
  )
  b.loft(
    denim,
    [
      [-0.254, 0.138, 0.115],
      [-0.17, 0.325, 0.246],
      [0.043, 0.391, 0.316],
      [0.153, 0.37, 0.294],
      [0.162, 0.336, 0.25],
    ],
    undefined,
    undefined,
    28,
  )
  b.ring(seam, [0, 0.135, 0], 0.362, 0.023, undefined, [1, 0.8, 1])
  b.box(denim, [0, 0.233, 0.232], [0.458, 0.335, 0.143], [0, 0, 0], 0.13)
  for (const side of [-1, 1]) {
    b.line(
      denim,
      [
        [side * 0.163, 0.329, 0.254],
        [side * 0.178, 0.462, 0.195],
        [side * 0.193, 0.515, 0.013],
        [side * 0.18, 0.415, -0.17],
        [side * 0.17, 0.113, -0.23],
      ],
      0.059,
    )
    b.ball(brass, [side * 0.171, 0.35, 0.307], [0.041, 0.041, 0.017])
    b.ball(boot, [side * 0.171, 0.35, 0.325], 0.009, undefined, 8)
  }
  b.plate(
    seam,
    [
      [-0.123, 0.065],
      [0.123, 0.065],
      [0.113, -0.043],
      [0, -0.098],
      [-0.113, -0.043],
    ],
    0.025,
    [0, 0.227, 0.317],
  )
  for (let i = -3; i <= 3; i++) b.box(stitch, [i * 0.031, 0.27, 0.337], [0.017, 0.005, 0.004])
  if (robot || astronaut) {
    b.box(denim, [0, 0.22, -0.297], [0.54, 0.55, 0.215], undefined, 0.15)
    b.box(dark, [0, 0.184, 0.322], [0.363, 0.216, 0.094], undefined, 0.18)
    for (let i = 0; i < 3; i++) b.ball(i === 1 ? scarf : brass, [i * 0.095 - 0.095, 0.184, 0.373], 0.035)
  }
  b.ring(scarf, [0, 0.501, 0], 0.291, 0.083, [86, 0, 0], [1, 0.9, 1])
  b.plate(
    scarf,
    [
      [-0.235, 0.05],
      [0.25, 0.05],
      [0.113, -0.046],
      [0, -0.134],
      [-0.12, -0.039],
    ],
    0.04,
    [0, 0.486, 0.265],
    [-12, 0, 0],
  )
  b.line(
    highlight,
    [
      [-0.12, 0.466, 0.313],
      [0, 0.388, 0.326],
      [0.138, 0.466, 0.309],
    ],
    0.008,
  )
  b.ball(scarf, [-0.319, 0.496, 0.09], [0.113, 0.083, 0.086])
  b.bone('Scarf knot', spine, p(-0.33, 0.508, 0.08, 0, 0, 119), 22)
  b.leaf(scarf, [0, 0, 0], [0.159, 0.353, 0.22], [24, 20, 15])
  b.leaf(scarf, [0, 0, 0], [0.141, 0.3, 0.225], [-17, 8, -19])
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'L' : 'R',
      hold = s > 0 && a.variant === 'woodcutter'
    const shoulder = b.bone(
      'Shoulder.' + l,
      spine,
      p(0.314 * s, 0.375, 0, hold ? -32 : -8, 0, hold ? 51 : 16 * s),
      8,
      s,
    )
    b.capsule(shirt, [0, -0.091, 0], [0.244, 0.164, 0.255])
    b.tube(shirt, [0, -0.176, 0], 0.127, 0.139, 0.115)
    b.tube(white, [0, -0.218, 0], 0.146, 0.145, 0.067)
    const elbow = b.bone('Elbow.' + l, shoulder, p(0, -0.249, 0, hold ? -18 : -19, 0, hold ? 42 : 0), 9, s)
    b.capsule(fur, [0, -0.077, 0], [0.195, 0.135, 0.185])
    b.tube(dark, [0, -0.14, 0], 0.099, 0.111, 0.081)
    b.bone('Paw.' + l, elbow, p(0, -0.225, 0, hold ? 34 : 0, hold ? -6 : 0, hold ? -102 : 0), 10, s)
    b.ball(dark, [0, 0, 0], [0.128, 0.148, 0.127])
    b.ball(dark, [-s * 0.071, 0.034, 0.087], [0.068, 0.08, 0.072])
    for (let k = 0; k < 3; k++)
      b.ball(dark, [0.068 * (k - 1), -0.038, 0.073], [0.049, 0.079, 0.061], undefined, 10)
  }
  const head = b.bone('Head', spine, p(0, 0.942, 0.035, 0, fox ? -8 : 0, fox ? -4 : 0), 3)
  if (robot) {
    b.box(fur, [0, 0.027, 0], [1.012, 0.81, 0.73], undefined, 0.26)
    b.box(black, [0, 0.042, 0.28], [0.854, 0.53, 0.22], undefined, 0.28)
    b.tube(dark, [0, 0.522, 0], 0.021, 0.04, 0.3)
    b.ball(scarf, [0, 0.713, 0], 0.094)
  } else {
    b.loft(
      fur,
      [
        [-0.401, 0],
        [-0.383, 0.201, 0.229, 0, 0.033],
        [-0.326, 0.376, 0.319, 0, 0.038],
        [-0.241, 0.523, 0.408, 0, 0.036],
        [-0.113, 0.591, 0.45, 0, 0.01],
        [0.028, 0.569, 0.456],
        [0.211, 0.5, 0.417],
        [0.349, 0.396, 0.34],
        [0.429, 0.24, 0.243],
        [0.459, 0.108, 0.117],
        [0.466, 0],
      ],
      undefined,
      undefined,
      38,
      0.94,
    )
    if (!human && !astronaut) {
      for (const s of [-1, 1]) {
        b.ball(white, [s * 0.203, -0.196, 0.291], [0.32, 0.173, 0.151], [0, s * 17, s * 11], 26)
        b.ball(white, [s * 0.113, -0.163, 0.409], [0.18, 0.122, 0.111], [0, s * 11, s * 12], 20)
        if (fox || cat) {
          for (let k = 0; k < 2; k++) {
            b.loft(
              k ? white : fur,
              [
                [-0.06, 0],
                [0, 0.125, 0.13],
                [0.155, 0.093, 0.103],
                [0.285, 0, 0.001, -s * 0.04],
              ],
              [s * 0.42, -0.059 - k * 0.09, 0.126],
              [27, 0, -s * (65 + k * 31)],
              14,
            )
          }
        }
        for (let k = 0; k < 3; k++)
          b.ball(
            boot,
            [s * (0.266 + k * 0.041), -0.16 - (k % 2) * 0.031, 0.447 - k * 0.009],
            0.012,
            undefined,
            8,
          )
      }
      b.ball(white, [0, -0.282, 0.342], [0.2, 0.104, 0.102])
      b.ball(glass, [0, -0.106, 0.52], [0.105, 0.077, 0.071], undefined, 24)
      b.ball(glint, [-0.029, -0.075, 0.581], [0.023, 0.01, 0.009])
      b.line(
        black,
        [
          [0, -0.153, 0.53],
          [0, -0.204, 0.519],
          [0.069, -0.23, 0.508],
          [0.133, -0.206, 0.496],
        ],
        0.011,
      )
      b.line(
        black,
        [
          [0, -0.204, 0.519],
          [-0.07, -0.23, 0.507],
          [-0.133, -0.206, 0.496],
        ],
        0.011,
      )
      if (fox || cat)
        for (const s of [-1, 1])
          for (let i = 0; i < 2; i++) {
            b.line(
              dark,
              [
                [0.345 * s, -0.205 + i * 0.048, 0.416],
                [s * 0.497, -0.212 + i * 0.081, 0.372],
                [s * 0.64, -0.245 + i * 0.119, 0.33],
              ],
              0.0048,
              8,
              4,
            )
          }
      for (let k = 0; k < 3; k++)
        b.leaf(fur, [-0.152 + k * 0.076, 0.372, 0.053], [0.169, 0.212 - k * 0.02, 0.31], [25, 0, -29 + k * 4])
    } else {
      b.ball(fur, [0, -0.088, 0.46], [0.085, 0.063, 0.071])
      if (!astronaut) {
        b.ball(dark, [0, 0.271, -0.032], [0.543, 0.238, 0.449])
        for (let k = 0; k < 5; k++)
          b.ball(dark, [-0.371 + k * 0.18, 0.267 + Math.sin(k) * 0.039, 0.3], [0.133, 0.126, 0.103])
        b.tube(boot, [0, 0.484, 0], 0.326, 0.419, 0.33, undefined, 32)
        b.ball(boot, [0, 0.375, 0], [0.67, 0.053, 0.65])
        b.tube(dark, [0, 0.452, 0], 0.408, 0.431, 0.071)
      } else {
        b.ring(shirt, [0, 0.027, 0.12], 0.535, 0.105, [0, 0, 0], [1, 0.964, 1])
        b.ball(shirt, [0, 0.05, -0.119], [0.64, 0.611, 0.506])
        b.ring(dark, [0, 0.027, 0.212], 0.498, 0.037, [0, 0, 0], [1, 0.96, 1])
      }
    }
  }
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'L' : 'R'
    b.bone('Ear.' + l, head, p(s * 0.338, 0.264, -0.045, -9, 0, -s * 21), 4, s, s)
    if (robot || astronaut) {
      b.box(denim, [s * 0.157, -0.254, 0.026], [0.143, 0.322, 0.29], undefined, 0.25)
    } else if (fox || cat) {
      b.loft(
        fur,
        [
          [-0.103, 0.12, 0.09],
          [0.036, 0.209, 0.143],
          [0.186, 0.176, 0.115],
          [0.334, 0.114, 0.079],
          [0.442, 0.054, 0.042],
          [0.483, 0],
        ],
        undefined,
        undefined,
        24,
      )
      b.loft(
        dark,
        [
          [0.333, 0.116, 0.082],
          [0.43, 0.074, 0.053],
          [0.483, 0.038, 0.03],
          [0.492, 0],
        ],
        undefined,
        undefined,
        18,
      )
      b.loft(
        pink,
        [
          [0.02, 0.028, 0.023],
          [0.075, 0.122, 0.062],
          [0.199, 0.102, 0.047],
          [0.325, 0.047, 0.03],
          [0.391, 0],
        ],
        [0, 0, 0.084],
        [-5, 0, 0],
        18,
      )
      b.ball(white, [0, 0.09, 0.125], [0.088, 0.063, 0.042])
    } else if (rabbit) {
      b.ball(fur, [0, 0.401, 0], [0.178, 0.54, 0.133])
      b.ball(pink, [0, 0.42, 0.069], [0.112, 0.432, 0.081])
    } else if (!human) {
      b.ball(fur, [0, 0.116, 0], [0.198, 0.19, 0.122])
      b.ball(pink, [0, 0.115, 0.063], [0.118, 0.115, 0.083])
    } else b.ball(fur, [0.14 * s, -0.301, 0.15], [0.096, 0.134, 0.092])
    b.at(head)
    if (!robot) b.ball(dark, [s * 0.235, 0.202, 0.391], [0.089, 0.025, 0.021], [-15, s * 22, -s * 9])
    b.bone('Eye.' + l, head, p(s * 0.235, 0.036, robot ? 0.398 : 0.417, 0, robot ? 0 : s * 15), 5, s)
    if (robot) b.ball(glint, [0, 0, 0], [0.052, 0.092, 0.026])
    else {
      b.ball(black, [0, 0.002, -0.004], [0.099, 0.126, 0.047], undefined, 24)
      b.ball(iris, [0, -0.01, 0.006], [0.093, 0.114, 0.054], undefined, 24)
      b.ball(glass, [0.006, 0.008, 0.016], [0.077, 0.098, 0.06], undefined, 24)
      b.ball(glint, [-0.024, 0.053, 0.068], [0.029, 0.032, 0.014], undefined, 14)
      b.ball(glint, [0.047, -0.013, 0.068], 0.011, undefined, 8)
    }
  }
  b.bone('Mouth', head, p(0, robot ? -0.106 : -0.242, robot ? 0.407 : human || astronaut ? 0.407 : 0.49), 6)
  b.ball(robot ? glint : black, [0, 0, 0], [0.053, 0.014, 0.013], undefined, 14)
}
