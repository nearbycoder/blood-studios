import { cam, poses, project, random, shot, type Actor, type Ease, type Pose, type VectorPath } from './types'
import { newLayer } from '../graphics/art'

// Illustration coordinates are authored in a 1000 × 1778 portrait frame.
// The film is ordinary project data. There is no sample-specific playback code.
const unit = 0.002
const pi = Math.PI
const rect = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y} L${x + w} ${y} ${x + w} ${y + h} ${x} ${y + h} Z`
const oval = (x: number, y: number, w: number, h = w) => {
  const k = 0.5523,
    dx = w * k,
    dy = h * k
  return `M${x - w} ${y} C${x - w} ${y - dy} ${x - dx} ${y - h} ${x} ${y - h} C${x + dx} ${y - h} ${x + w} ${y - dy} ${x + w} ${y} C${x + w} ${y + dy} ${x + dx} ${y + h} ${x} ${y + h} C${x - dx} ${y + h} ${x - w} ${y + dy} ${x - w} ${y} Z`
}
const glint = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x + r * 0.12} ${y} ${x + r * 0.75} ${y} Q${x} ${y} ${x} ${y + r} Q${x - r * 0.1} ${y} ${x - r * 0.75} ${y} Q${x} ${y} ${x} ${y - r} Z`
const shape = (d: string, fill: string, end?: string): VectorPath => ({ d, fill, end })
const line = (d: string, stroke: string, width: number): VectorPath => ({ d, stroke, line: width })
function mirror(d: string, w: number) {
  let i = 0
  return d.replace(/-?\d*\.?\d+/g, (v) => (i++ % 2 ? v : String(w - Number(v))))
}
const pair = (d: string, w: number) => d + ' ' + mirror(d, w)
const navy = '#202340',
  plum = '#422445',
  teal = '#207a82',
  mint = '#75e0c6',
  gold = '#ffbf4e',
  white = '#ffefbf'
function skyline(seed: number, width: number, fg: boolean) {
  const rand = random(seed)
  let blocks = '',
    roofs = '',
    lights = '',
    shadows = '',
    trim = ''
  for (let x = -12; x < width;) {
    const w = Math.round((fg ? 105 : 65) + rand() * (fg ? 130 : 81))
    const h = Math.round(rand() * 174 + (fg ? 90 : 40))
    const peak = Math.round(45 + rand() * 84),
      chimney = Math.round(w * 0.21)
    blocks += rect(x, h + peak, w, 930)
    if (rand() < 0.69) {
      roofs += `M${x - 4} ${h + peak + 8} L${x + w * 0.46} ${h} ${x + w + 8} ${h + peak + 8} Z`
      trim += `M${x - 5} ${h + peak + 4} L${x + w * 0.46} ${h} ${x + w + 6} ${h + peak + 4} `
      blocks += rect(x + chimney, h + 14, 19, peak)
    } else {
      blocks += rect(x, h + 29, w, peak + 16) + rect(x + chimney, h, 27, peak + 5)
      roofs += rect(x - 3, h + 22, w + 6, 14)
    }
    for (let y = h + peak + 31; y < 743; y += fg ? 69 : 49) {
      for (let j = x + 19; j < x + w - 19; j += fg ? 52 : 37) {
        const lit = rand() < (fg ? 0.35 : 0.46)
        const d = rect(j, y, fg ? 21 : 14, fg ? 33 : 22)
        if (lit) lights += d
        else shadows += d
      }
    }
    x += w - 1
  }
  return [
    shape(blocks, fg ? '#312447' : '#685077', fg ? '#101a35' : '#34335b'),
    shape(roofs, fg ? '#1a1f40' : '#493b65'),
    shape(shadows, fg ? '#161e3d' : '#3c365a'),
    shape(lights, fg ? '#ffc072' : '#ffb682'),
    line(trim, fg ? '#ed7c62' : '#ad6677', fg ? 6 : 4),
  ]
}
export function nightMail() {
  const p = project('Night Mail', 'Studio', 73)
  p.id = 'night-mail'
  p.prompt =
    'A little owl carries the sunrise across a sleeping town. A paper-cut animation with a night sky, a red scarf, and a sealed letter.'
  p.actors = []
  p.audio.voice = 'amelia'
  p.audio.score = 'Wonder'
  p.audio.music = 0.32
  p.captions.accent = '#ffc044'
  p.captions.position = 0.806
  p.captions.size = 0.91
  function layer(
    id: string,
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    z: number,
    paths: VectorPath[],
    parent?: Actor,
    pivot: [number, number] = [0.5, 0.5],
  ) {
    const a = newLayer(
      'Vector',
      white,
      [(x - (parent ? 0 : 500)) * unit, ((parent ? 0 : 889) - y) * unit, z],
      w * unit,
      h * unit,
    )
    a.name = name
    a.id = id
    Object.assign(a.art!, { paths, viewBox: [w, h], pivot })
    if (parent) a.parent = parent.id
    p.actors.push(a)
    return a
  }
  function key(a: Actor, t: number, dx = 0, dy = 0, rz = 0, sx = 1, sy = sx, ease: Ease = 'Smooth') {
    const pos: Pose = poses(a.pose[0] + dx * unit, a.pose[1] - dy * unit, a.pose[2], 0, 0, rz, sx, sy, 1)
    ;(p.tracks[a.id] ??= []).push({ time: t, pose: pos, ease })
  }
  // Each moving piece has a separate editable pivot and a local key curve.
  const body = layer('nori', 'Nori', 500, 748, 298, 320, 0, [
    shape(
      'M149 8 C80 0 10 49 8 144 C1 244 66 309 149 314 C232 309 297 244 290 144 C288 49 218 0 149 8 Z',
      '#185b71',
      navy,
    ),
    shape(oval(149, 183, 111, 119), '#ffbe68', '#f7845c'),
    shape(oval(149, 160, 104, 124), '#fff5d1', '#ffc16d'),
    line(
      pair('M80 188 Q90 209 103 191 M108 224 Q119 246 131 226', 298) + ' M136 197 Q149 218 162 197',
      '#d88151',
      6,
    ),
  ])
  const head = layer(
    'head',
    'Head',
    0,
    -85,
    392,
    331,
    0.34,
    [
      shape(
        'M11 9 Q66 21 108 41 Q196 3 284 41 Q326 21 381 9 L363 104 C430 279 288 325 196 325 C104 325 -38 279 29 104 Z',
        teal,
        navy,
      ),
      shape(pair('M27 29 Q51 69 43 99 L79 63 Z', 392), mint),
      shape(
        'M196 131 C167 58 37 65 24 178 C12 302 138 304 196 317 C254 304 380 302 368 178 C355 65 225 58 196 131 Z',
        '#fff7cd',
        '#ffc87d',
      ),
      shape(pair(oval(103, 181, 78, 88), 392), '#fff8dc'),
      shape(pair(oval(70, 244, 24, 11), 392), '#ff9165'),
      shape(
        'M172 60 L196 76 220 60 Q198 114 172 60 Z M132 47 L151 57 162 44 Q158 77 132 47 Z M230 44 L242 57 260 47 Q234 77 230 44 Z',
        mint,
      ),
      shape('M170 216 Q195 186 222 216 Q209 244 196 252 Q179 240 170 216 Z', '#ffad3e', '#e95b29'),
      shape('M174 214 Q195 201 216 214 L196 224 Z', '#ffdb70'),
    ],
    body,
  )
  const eyes = layer(
    'eyes',
    'Blink',
    0,
    16,
    294,
    122,
    0.07,
    [
      shape(pair(oval(55, 62, 53, 59), 294), '#ad522d'),
      shape(pair(oval(55, 62, 51, 54), 294), '#ffb631'),
      shape(pair(oval(56, 60, 42, 48), 294), '#281a38', plum),
      shape(pair(oval(43, 43, 12, 14), 294) + ' ' + pair(oval(72, 70, 5), 294), '#fffdfa'),
    ],
    head,
  )
  const wings: Actor[] = []
  for (const side of [-1, 1]) {
    const w = 305
    const left = [
      shape(
        'M302 77 Q261 19 179 39 Q97 52 4 8 Q15 64 89 92 Q50 98 21 84 Q49 134 118 140 Q81 158 62 146 Q109 187 182 172 Q152 196 124 194 Q195 224 251 169 Q285 147 302 77 Z',
        '#288f93',
        '#202042',
      ),
      shape(
        'M301 85 Q262 24 179 43 Q95 53 9 15 C62 69 94 74 150 82 Q220 89 223 118 Q251 142 262 101 Q286 124 301 85 Z',
        '#65cfbc',
        teal,
      ),
      line('M105 96 Q151 120 203 113 M142 144 Q170 153 200 143 M176 76 Q197 66 213 80', mint, 6),
    ]
    wings.push(
      layer(
        side < 0 ? 'wing-l' : 'wing-r',
        side < 0 ? 'Left wing' : 'Right wing',
        side * 112,
        -11,
        w,
        222,
        -0.065,
        left.map((path) => (side < 0 ? path : { ...path, d: mirror(path.d, w) })),
        body,
        [side < 0 ? 0.94 : 0.06, 0.45],
      ),
    )
  }
  const scarf = layer(
    'ribbon',
    'Scarf tail',
    -93,
    40,
    309,
    162,
    -0.048,
    [
      shape(
        'M306 21 Q244 9 161 54 Q79 91 4 49 L38 101 13 141 Q116 175 193 107 Q251 65 306 88 Z',
        '#ff5743',
        '#c42b36',
      ),
      line('M72 79 L69 146 M91 81 L89 144', '#ffb04d', 9),
    ],
    body,
    [0.952, 0.31],
  )
  layer(
    'scarf',
    'Scarf',
    0,
    61,
    302,
    87,
    0.32,
    [
      shape('M14 5 Q151 39 288 5 C318 38 267 69 243 69 Q151 96 59 69 Q-16 46 14 5 Z', '#ff7048', '#d02b31'),
      line('M49 38 Q151 82 253 38', '#ff8863', 5),
    ],
    body,
  )
  const letter = layer(
    'letter',
    'The last letter',
    0,
    166,
    245,
    155,
    0.39,
    [
      shape(
        'M7 4 L238 4 Q244 4 244 12 L244 143 Q244 152 235 152 L8 152 Q1 152 1 143 L1 12 Q1 4 7 4 Z',
        '#ffecb4',
        '#ffcb72',
      ),
      shape('M4 150 L122 57 241 150 Z', '#fff0b9'),
      line('M5 149 L122 60 239 149', '#e59645', 3),
    ],
    body,
  )
  const flap = layer(
    'flap',
    'Envelope flap',
    0,
    -73,
    245,
    101,
    0.021,
    [shape('M3 6 L122 101 242 6 Z', '#eabe77'), shape('M3 1 L122 91 242 1 Z', '#fff7cd')],
    letter,
    [0.5, 0],
  )
  const seal = layer(
    'seal',
    'Sun seal',
    0,
    8,
    82,
    82,
    0.044,
    [
      shape(oval(41, 41, 40), '#e84a32', '#bc1e33'),
      shape(oval(41, 41, 16), gold),
      line(
        'M41 11 L41 19 M41 63 L41 71 M11 41 L19 41 M63 41 L71 41 M20 20 L25 25 M57 57 L62 62 M20 62 L25 57 M57 25 L62 20',
        '#ffd65d',
        4,
      ),
    ],
    letter,
  )
  for (const s of [-1, 1])
    layer(
      s < 0 ? 'talon-l' : 'talon-r',
      s < 0 ? 'Left talon' : 'Right talon',
      s * 72,
      101,
      61,
      44,
      0.48,
      [shape(oval(13, 22, 11, 18) + oval(31, 21, 11, 21) + oval(48, 22, 11, 18), '#ffce56', '#e77c2a')],
      body,
    )
  const rand = random(p.seed)
  layer('sky', 'Twilight', 500, 880, 4500, 3020, -6, [shape(rect(0, 0, 4500, 3020), '#090d32', '#674187')])
  const stars = Array.from({ length: 3 }, (_, i) => {
    let dots = '',
      bright = ''
    for (let n = 0; n < 135; n++) {
      const x = Math.round(rand() * 3400),
        y = Math.round(rand() * 1610)
      if (n % 8 === 0) bright += glint(x, y, 12 + Math.floor(rand() * 10))
      else dots += rect(x, y, 2 + i * 2, 2 + i * 2)
    }
    return layer('stars-' + i, 'Stars ' + (i + 1), 500, 568, 3400, 1630, -5.7 + i * 0.04, [
      shape(dots, ['#887cac', '#b9b3ff', '#ffbe8d'][i]),
      shape(bright, i === 0 ? '#ffbc75' : '#fff7cc'),
    ])
  })
  const moon = layer('moon', 'Crescent', 789, 292, 276, 262, -5.1, [
    shape(
      'M174 8 C83 20 70 171 202 183 Q238 184 265 159 C244 277 44 285 16 157 C-7 72 71 -4 174 8 Z',
      '#fffbda',
      '#ffbb62',
    ),
    shape(glint(193, 99, 32) + glint(243, 54, 14), '#fff2bc'),
  ])
  const dawn = layer('dawn', 'Daybreak', 500, 2790, 4500, 2600, -4.92, [
    shape('M0 1080 Q2250 -1080 4500 1080 L4500 2600 0 2600 Z', '#ac658b', '#ffb874'),
    shape('M0 1640 Q2250 -1260 4500 1640 L4500 2600 0 2600 Z', '#ff8b73', '#ffed9c'),
  ])
  const sun = layer('sun', 'The sunrise', 500, 1740, 860, 860, -4.77, [
    shape(oval(430, 430, 418), '#ff8361'),
    shape(oval(430, 430, 371), '#ffb356'),
    shape(oval(430, 430, 315), '#ffdc77'),
    shape(oval(430, 430, 260), '#fff6be'),
  ])
  const clouds = layer('clouds', 'Wisps', 530, 1034, 3360, 886, -4.1, [
    shape(
      'M95 412 Q147 331 410 367 Q523 260 753 325 Q859 308 907 347 Q1162 341 1192 433 Z M1822 482 Q1861 384 2126 388 Q2197 255 2439 336 Q2671 320 2690 389 Q2796 393 2928 469 Z',
      '#885989',
      '#fd917b',
    ),
    shape('M926 620 Q1012 587 1267 553 Q1442 487 1598 547 Q2053 551 2067 619 Z', '#be6c87'),
  ])
  const far = layer('far', 'Distant rooftops', 650, 1550, 3760, 940, -3.3, skyline(37, 3760, false))
  const town = layer('town', 'Sleeping town', 490, 1674, 3980, 970, -2.4, skyline(186, 3980, true))
  const near = layer('near', 'Chimneys', 500, 1972, 4220, 997, -1.4, skyline(203, 4220, true))
  const rays = layer(
    'burst',
    'First light',
    500,
    1112,
    890,
    890,
    -0.31,
    Array.from({ length: 18 }, (_, i) => {
      const ang = (i * pi) / 9,
        at = (r: number) => 445 + Math.round(Math.cos(ang) * r) + ' ' + (445 + Math.round(Math.sin(ang) * r))
      return line(
        'M' + at(82) + ' L' + at(225 + Math.floor(rand() * 202)),
        i % 2 ? '#ffe187' : '#ffab57',
        i % 2 ? 9 : 6,
      )
    }),
  )
  const view = (x: number, y: number, zoom: number, roll = 0) =>
    cam((x - 500) * unit, (889 - y) * unit, 0, 0, 0, 5.472 / zoom, 36, roll)
  p.shots = [
    shot(
      'The night shift',
      5.5,
      'Every night, Nori flew the last letter across the sleeping town.',
      view(500, 867, 0.94),
      view(498, 820, 1.07),
    ),
    shot(
      'No address',
      5.5,
      'This one had no address. Just a tiny sun pressed into the seal.',
      view(474, 768, 1.52, -3),
      view(523, 812, 1.74, 2),
    ),
    shot(
      'The wax cracks',
      5,
      'Above the darkest rooftop, the little seal cracked open.',
      view(510, 881, 1.11),
      view(500, 898, 0.97),
    ),
    shot(
      'Special delivery',
      7,
      'Out spilled the morning. For the first time, Nori watched her delivery wake a whole town.',
      view(512, 841, 1.04),
      view(500, 850, 0.91),
    ),
  ]
  for (const [i, s] of p.shots.entries()) {
    s.mode = '2D'
    s.id = 'mail-' + (i + 1)
  }
  // The body glides on a slower rhythm than the wings. Paired wings turn
  // around their own shoulders. Child blinks and scarf motion follow the head.
  for (let i = 0; i <= 46; i++) {
    const t = i * 0.5
    const fly = t <= 11 ? 0 : Math.min(1, (t - 11) / 3)
    const drift = t <= 16 ? 0 : Math.min(1, (t - 16) / 7)
    key(
      body,
      t,
      Math.sin(t * 1.18) * 39 - 81 * drift,
      Math.cos(t * 2 * pi) * 18 - 126 * fly + 123 * drift,
      Math.sin(1.46 * t) * 4.6,
      0.93 - 0.14 * fly + 0.19 * drift,
    )
    key(
      head,
      t,
      Math.sin(t * 1.1) * 9,
      Math.sin(2.11 * t) * 6,
      (t > 6 && t < 9 ? -12 : 0) + Math.cos(t * 1.2) * 5,
    )
    key(scarf, t, 0, 0, i % 2 ? 11 : -9)
  }
  for (const [i, w] of wings.entries())
    for (let j = 0; j <= 64; j++) {
      const angle = [-29, 7, 34, 3][j % 4]
      key(w, (j * 23) / 64, 0, 0, (i === 0 ? 1 : -1) * angle, 1, 1)
    }
  for (const t of [1.5, 4.3, 6.1, 9, 12.9, 15.4, 17.7, 21.1]) {
    key(eyes, t)
    key(eyes, t + 0.074, 0, 0, 0, 1, 0.045)
    key(eyes, t + 0.16)
  }
  key(letter, 11.5)
  key(letter, 12.8, 44, 155, -16)
  key(letter, 13.85, -8, 432, 6)
  key(letter, 14.25, 0, 465, 0, 1.24)
  key(letter, 14.54, 0, 477, 0, 0.001)
  key(seal, 13.41)
  key(seal, 13.91, 0, -13, -30, 1.17)
  key(seal, 14.18, 0, 0, 36, 0.001)
  key(flap, 13.91)
  key(flap, 14.31)
  p.tracks.flap[1].pose[3] = 87
  p.shots[1].hidden.push(moon.id)
  p.shots[3].hidden.push(letter.id, flap.id, seal.id, rays.id)
  key(rays, 14.21, 0, 0, 0, 0.001)
  key(rays, 14.65, 0, 0, 5, 1.07)
  key(rays, 15.36, 0, 0, 12, 0.001)
  key(dawn, 14.38)
  key(dawn, 20, 0, -1930)
  key(sun, 14.27, 0, -650, 0, 0.001)
  key(sun, 15.4, 0, -591, 0, 0.52)
  key(sun, 20.75, 149, -1080, 0, 1.29)
  key(moon, 0)
  key(moon, 11, -127, 10)
  key(moon, 16, -233, -580)
  for (const [i, a] of stars.entries()) {
    key(a, 0)
    key(a, 23, -102 * (i + 1), -38)
  }
  for (const [a, dx] of [
    [clouds, -370],
    [far, -515],
    [town, -820],
    [near, -1120],
  ] as const) {
    key(a, 0, -dx * 0.5, 0, 0, 1, 1, 'Linear')
    key(a, 23, dx * 0.5)
  }
  return p
}
