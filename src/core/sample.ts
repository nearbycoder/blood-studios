import {
  project,
  actor,
  poses as p,
  shot,
  cam,
  retime,
  shotStart,
  type Pose,
  type Key,
  type Camera,
  type Motion,
} from './types'
import { newLayer } from '../graphics/art'

function print(id: string, text: string, x: number, y: number, w: number, h: number, color: string) {
  const a = newLayer('Text', color, [x, y, 1], w, h)
  a.id = id
  a.name = text
  a.art!.text = text
  return a
}

// Based on Mount Vernon's Digital Encyclopedia, "Cherry Tree Myth".
// Our fictional storyteller never represents the historical subject.
export function orchard(seconds = 90) {
  const film = project('The Apple Tree', 'Orchard')
  film.id = 'orchard'
  film.prompt =
    'Tell the story behind the Washington cherry tree legend, opening in an apple orchard with Silas Bell, a fictional orchard keeper.'
  const env = film.actors[0]
  const home = p(-0.63, 0, 0.21, 0, 24)
  const silas = actor('keeper', 'Silas Bell', home, 'Idle', 'silas')
  silas.variant = 'woodcutter'
  const axe = actor('axe', 'Hatchet', p(0.015, 0, 0.068, 0, -7, -34), 'Idle', 'axe')
  axe.parent = 'silas/Hand.R'
  const tree = actor('appleTree', 'Apple Tree', p(1.16, 0, -0.265), 'Idle', 'tree')
  const apple = actor('apple', 'Fallen Apple', p(0.47, 0.024, 0.76, 0, 30, -19), 'Idle', 'fruit')
  const fence = actor('fence', 'Split-rail Fence', p(0, 0, -2.44, 0, -6), 'Idle', 'fence')
  const house = actor('cottage', 'Orchard Cottage', p(-4.04, 0, -5.38, 0, 22, 0, 0.82), 'Idle', 'house')
  const book = actor('book', 'The Biography', p(0, 0.51, 0, 0, 0, 0, 1.04), 'Float', 'book')
  const cherries = actor('cherries', 'Cherries', p(0, 1.01, 0.4, 0, 0, 0, 1.54), 'Float', 'cherries')
  const clock = actor('clock', 'Timepiece', p(0, 0.698, 0, 0, 0, 0, 1.15), 'Idle', 'clock')
  const paper = newLayer('Rectangle', '#ffe6b1', [0, 1, -1], 45, 36)
  paper.id = 'paper'
  paper.name = 'Parchment'
  const labels = [
    print('date', '1806', 0, 2.83, 1.39, 0.555, '#a33d27'),
    print('page', 'FIFTH EDITION', 0, 2.436, 1.2, 0.16, '#522e28'),
    print('first', '1800', 0, 2.79, 1.28, 0.49, '#236359'),
    print('truth', 'A LEGEND', 0, 2.846, 1.83, 0.339, '#97442c'),
  ]
  const border = newLayer('Pen', '#b78745', [0, 1.57, -0.7], 2.16, 3.86)
  border.id = 'border'
  border.name = 'Gilt border'
  border.art!.line = 0.019
  border.art!.points = [
    [1.08, 0.04],
    [1.96, 0.04],
    [1.96, 0.19],
    [2.12, 0.19],
    [2.12, 3.67],
    [1.96, 3.67],
    [1.96, 3.82],
    [0.2, 3.82],
    [0.2, 3.67],
    [0.04, 3.67],
    [0.04, 0.19],
    [0.2, 0.19],
    [0.2, 0.04],
    [1.08, 0.04],
  ]
  const inserts = [book, cherries, clock, paper, border, ...labels]
  const outside = [silas, axe, tree, apple, fence, house, env]
  film.actors = [...outside, ...inserts]
  const set = (
    name: string,
    sec: number,
    text: string,
    from: Camera,
    to: Camera,
    action: Motion = 'Idle',
    hide: string[] = [],
  ) => shot(name, sec, text, from, to, { silas: action }, [...inserts.map((a) => a.id), ...hide])
  const plate = (name: string, sec: number, text: string, visible: string[], zoom = 1) => {
    const s = shot(
      name,
      sec,
      text,
      cam(0, 1.57, 0, 0, 0, 6.86 * zoom),
      cam(0, 1.57, 0, 0, 0, 6.28 * zoom),
      {},
      film.actors
        .filter((a) => !visible.includes(a.id) && a.id !== 'paper' && a.id !== 'border')
        .map((a) => a.id),
    )
    s.mode = '2D'
    return s
  }
  const wide = cam(0.05, 1.62, 0, 4, 4, 8.98)
  const portrait = cam(-0.531, 1.594, 0.18, 13, 2, 4.78)
  const noAxe = ['axe']
  film.shots = [
    set(
      'The orchard',
      6,
      'Picture the tree in that old story about George Washington. What fruit do you see?',
      wide,
      cam(-0.03, 1.55, 0, 8, 5, 7.91),
      'Look up',
    ),
    set(
      'A closer look',
      5,
      'Apples? Look again. The legend says cherries. And there’s a bigger twist.',
      cam(0.503, 0.311, 0.67, -13, 19, 2.55),
      cam(0.434, 0.245, 0.669, 12, 13, 1.77),
    ),
    set(
      'Meet Silas',
      6,
      'I’m Silas Bell. I tend this make-believe orchard. Look at my apple tree.',
      portrait,
      cam(-0.527, 1.682, 0.18, 7, 1, 3.955),
    ),
    set(
      'Storm damage',
      6,
      'See that crack? The storm split the trunk, right beside the path home.',
      cam(0.951, 1.48, -0.14, -23, 10, 3.55),
      cam(1.077, 1.63, -0.11, -7, 4, 2.3),
      'Look up',
    ),
    set(
      'The cut',
      6.6,
      'Silas waits for the path to clear. Then he gets to work.',
      cam(0.24, 1.183, 0, 17, 9, 6.74),
      cam(0.366, 1.19, 0, 7, 4, 5.95),
      'Chop',
    ),
    set(
      'Timber',
      5.4,
      'That explains this tree. But what about the healthy one in the legend?',
      cam(0.34, 1.597, -0.32, 31, 6, 10.22),
      cam(1.004, 1.174, -0.3, 53, 12, 10.329),
      'Look up',
    ),
    set(
      'The gift',
      7,
      'In the tale, a six-year-old gets a new hatchet. Naturally, he wants to try it.',
      cam(0.115, 1.35, 0.36, 22, 2, 2.94),
      cam(0.17, 1.436, 0.398, 1, 4, 2.275),
      'Idle',
      ['tree'],
    ),
    plate('The cherry tree', 6, 'He damages his father’s prized cherry tree. His father is furious.', [
      'cherries',
    ]),
    set(
      'A hard choice',
      6,
      'When asked who did it, the boy admits it. His father hugs him.',
      cam(-0.54, 1.748, 0.21, 5, 1, 4.077),
      cam(-0.55, 1.709, 0.224, 17, 1, 3.631),
      'Nod',
      noAxe,
    ),
    set(
      'The lesson',
      5,
      'To his father, honesty is worth more than any tree.',
      cam(-0.38, 1.337, 0, 0, 6, 7.582),
      cam(-0.314, 1.363, 0, -4, 4, 6.804),
      'Explain',
      noAxe,
    ),
    plate('Fact or fable?', 6, 'Here’s the twist. There’s no reliable evidence that this ever happened.', [
      'book',
      'truth',
    ]),
    plate(
      'The biography',
      7,
      'In eighteen hundred, a bookseller named Mason Locke Weems published a biography of Washington.',
      ['first', 'clock'],
    ),
    plate(
      'The fifth edition',
      6,
      'The cherry tree didn’t appear until the fifth edition, in eighteen oh six.',
      ['date', 'page', 'book'],
    ),
    set(
      'Why it stuck',
      7,
      'Weems wanted young readers to see how one small choice could reveal a person’s character.',
      cam(-0.523, 1.579, 0.09, 27, 6, 4.051),
      portrait,
      'Idle',
      noAxe,
    ),
    set(
      'The takeaway',
      7,
      'So remember the cherries. And remember, even a story about telling the truth deserves a fact check.',
      cam(-0.561, 1.689, 0.11, 15, 3, 4.944),
      cam(-0.184, 1.368, 0.08, -2, 5, 7.373),
      'Wave',
      noAxe,
    ),
  ]
  film.shots.forEach((s, i) => {
    s.id = 's' + (i + 1)
  })
  film.shots[4].actions.tree = 'Chop'
  for (const i of [2, 8, 9, 13, 14]) {
    film.shots[i].speaker = 'silas'
    film.shots[i].voice = 'oscar'
  }
  const at = (i: number) => shotStart(film, i)
  const key = (time: number, pose: Pose, ease: Key['ease'] = 'Smooth'): Key => ({ time, pose, ease })
  const chop = p(-0.244, 0, -0.03, 0, 47)
  const rest = p(0, 0.64, 0)
  film.tracks = {
    silas: [
      key(0, home),
      key(at(1), p(-0.625, 0, 0.206, 0, 33)),
      key(at(2), home),
      key(at(3), home),
      key(at(4) - 1.15, home),
      key(at(4), chop),
      key(at(5), chop),
      key(at(5) + 2, p(-0.74, 0, 0.32, 0, 52)),
      key(at(6), home),
      key(at(8), home),
      key(at(10), p(-0.63, 0, 0.21, 0, 7)),
      key(at(13), p(-0.63, 0, 0.21, 0, 17)),
      key(at(15), home),
    ],
    'silas/Shoulder.R': [
      key(at(7), p(0.309, 0.374, 0, -32, 0, 51)),
      key(at(7) + 1, p(0.309, 0.374, 0, -9, 0, 15)),
    ],
    'silas/Elbow.R': [key(at(7), p(0, -0.249, 0, -18, 0, 42)), key(at(7) + 1, p(0, -0.249, 0, -25))],
    'silas/Hand.R': [key(at(7), p(0, -0.225, 0, 34, -6, -102)), key(at(7) + 1, p(0, -0.225, 0))],
    'tree/Fall pivot': [
      key(0, rest, 'Hold'),
      key(at(5), rest),
      key(at(5) + 0.48, p(0, 0.64, 0, 0, 0, -6), 'Ease in'),
      key(at(5) + 2.21, p(0, 0.64, 0, 0, 0, -80)),
      key(at(5) + 2.44, p(0, 0.64, 0, 0, 0, -73)),
      key(at(5) + 2.93, p(0, 0.64, 0, 0, 0, -78)),
    ],
    fruit: [
      key(0, apple.pose),
      key(at(5) + 2.2, apple.pose),
      key(at(5) + 2.44, p(0.38, 0.225, 0.81, 0, 0, 19)),
      key(at(5) + 2.72, p(0.288, 0.04, 0.87, 0, 18, 61)),
      key(at(5) + 3.366, p(0.2, 0.063, 0.939, 0, 34, 93)),
    ],
    book: [
      key(at(10), p(0, 0.52, 0, 0, -18, -7, 0.81)),
      key(at(11), p(0, 0.48, 0, 0, 8, 4, 1.05)),
      key(at(12), p(0, 0.647, 0, 0, 7, -7, 0.83)),
      key(at(13), p(0, 0.55, 0, 0, 0, 5, 1.03)),
    ],
    cherries: [
      key(at(7), p(0, 0.674, 0.17, 0, -13, 11, 1.62)),
      key(at(8), p(0, 0.817, 0.23, 0, 18, -11, 1.98)),
    ],
  }
  return retime(film, seconds)
}
