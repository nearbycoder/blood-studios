import { type Project } from '../src/core/types'
import { parseProject } from '../src/core/validate'
import { compile } from '../src/graphics/scene'

export function checked(p: Project) {
  const project = parseProject(p)
  const scene = compile(project)
  function joint(id: string) {
    if (!scene.lookup.has(id)) throw Error('No object or bone named ' + id)
  }
  for (const a of project.actors) {
    if (a.parent) joint(a.parent)
    for (const key of Object.keys(a.joints)) joint(a.id + '/' + key)
    for (const slot of Object.keys(a.finishes))
      if (!scene.materials.some((m) => m.owner === a.id && m.name === slot))
        throw Error('Unknown material ' + a.name + ' / ' + slot)
  }
  for (const id of Object.keys(project.tracks)) joint(id)
  for (const s of project.shots) {
    for (const id of [...s.hidden, ...Object.keys(s.actions)]) joint(id)
    if (s.speaker) joint(s.speaker)
  }
  return { project, scene }
}
