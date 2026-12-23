import { revise } from './revise'
import { readFileSync } from 'node:fs'
import { type Task } from '../src/core/validate'
import { createAsset, findKind } from '../src/core/director'
import { designObject, writeProject } from './director'
import { soundtrack } from './audio'
import { type Update } from './paths'

export async function execute(task: Task, stamp: string, update: Update) {
  switch (task.kind) {
    case 'revise':
      return revise(task.project, task.index, task.prompt, update)
    case 'asset': {
      const k = task.model ? undefined : findKind(task.prompt)
      update(0.1, k ? 'Preparing the rig' : 'Designing a new model')
      return { actor: k ? createAsset(k, task.prompt) : designObject(task.prompt, task.seed) }
    }
    case 'frames':
      return { frames: await (await import('./offline')).storyboard(task.project) }
    case 'audio':
      return { audio: soundtrack(task.project, update) }
    case 'generate':
      return writeProject(task.brief, update)
    case 'produce': {
      const { render } = await import('./export')
      const plan = writeProject(task.brief, (v, t) => update(v * 0.47, t))
      const result = await render(plan.project, stamp, { ...task.options, planning: plan.elapsed }, (v, t) =>
        update(0.47 + 0.53 * v, t),
      )
      return { ...plan, ...result }
    }
    case 'render':
      return (await import('./export')).render(task.project, stamp, task.options, update)
    case 'glb':
      return (await import('./glb')).glb(task.project, stamp, update)
  }
}
if (process.argv[2] === '--job') {
  const json = (v: unknown) => console.log(JSON.stringify(v))
  execute(JSON.parse(readFileSync(process.argv[3], 'utf8')), process.argv[4], (progress, step) =>
    json({ progress, step }),
  )
    .then((result) => json({ result }))
    .catch((e) => {
      json({ error: (e as Error).message })
      process.exitCode = 1
    })
}
