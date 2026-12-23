import { sets } from '../core/types'
import { keeper } from './keeper'
import { type Actor, type Project, poses } from '../core/types'
import { Builder } from './builder'
import { apple, cottage, fence, flower, hatchet, pine, tree } from './orchard'
import { character } from './characters'
import { world } from './landscape'
import { prop } from './props'

export function compile(p: Project) {
  const b = new Builder(p)
  const pending = new Map(p.actors.map((a) => [a.id, a]))
  const add = (a: Actor) => {
    pending.delete(a.id)
    if (a.parent) {
      const parent = pending.get(a.parent.split('/')[0])
      if (parent) add(parent)
    }
    b.start(a)
    switch (a.kind) {
      case 'keeper':
        keeper(b, a)
        break
      case 'fox':
      case 'bear':
      case 'rabbit':
      case 'robot':
      case 'astronaut':
      case 'explorer':
      case 'cat':
        character(b, a)
        break
      case 'appleTree':
        tree(b)
        break
      case 'apple':
        apple(b)
        break
      case 'axe':
        hatchet(b)
        break
      case 'cottage':
        cottage(b)
        break
      case 'fence':
        fence(b)
        break
      case 'pine':
        b.bone('Trunk', b.root, poses(), 16)
        pine(b)
        break
      case 'flower':
        b.bone('Stem', b.root, poses(), 16)
        flower(b, 0, 0, 0, 1.55, 1)
        break
      case 'art':
        b.addArt(a)
        break
      case 'world':
        world(
          b,
          sets.find((name) => name === a.variant),
        )
        break
      default:
        prop(b, a)
    }
    b.finish()
  }
  for (const a of pending.values()) add(a)
  return b
}
export const geometryKey = (p: Project) =>
  JSON.stringify([p.set, p.seed, p.actors.map((a) => [a.id, a.kind, a.variant, a.parts, a.parent, a.art])])
