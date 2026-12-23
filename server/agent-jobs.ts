import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { atomic, local, root, outputs } from './paths'
import { taskSchema } from '../src/core/validate'
import { type Output, type Project, type Report, type Actor, type Soundtrack } from '../src/core/types'
import { writeProject } from './projects'

const dir = join(local, 'agent-jobs')
mkdirSync(dir, { recursive: true })
const destination = (id: string) => {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid job ID.')
  return join(dir, id)
}
type RecordResult = {
  files?: Output[]
  report?: Report
  project?: Project
  notes?: string[]
  elapsed?: number
  actor?: Actor
  audio?: Soundtrack
}
type State = {
  job: string
  kind: string
  status: 'running' | 'complete' | 'failed' | 'cancelled'
  started: number
  progress: number
  step: string
  elapsed?: number
  result?: unknown
  error?: string
}

export function jobState(id: string): State {
  const p = destination(id) + '.json'
  if (!existsSync(p)) throw Error('No such agent job.')
  const data = JSON.parse(readFileSync(p, 'utf8')) as State
  return data
}
export function cancelJob(id: string) {
  const state = jobState(id)
  if (state.status === 'running') atomic(destination(id) + '.cancel', 'cancel')
  return state
}

export async function submit(input: unknown, wait = true, signal?: AbortSignal) {
  const task = taskSchema.parse(input)
  const id = randomUUID()
  const file = destination(id)
  const state: State = {
    job: id,
    kind: task.kind,
    status: 'running',
    started: Date.now(),
    progress: 0,
    step: 'Starting',
  }
  atomic(file + '.input', JSON.stringify(task))
  atomic(file + '.json', JSON.stringify(state))
  const proc = spawn(process.execPath, ['--import', 'tsx', 'server/agent-jobs.ts', '--work', id], {
    cwd: root,
    stdio: 'ignore',
    detached: true,
  })
  const finish = new Promise<void>((resolve) => {
    proc.on('error', (e) => {
      atomic(file + '.json', JSON.stringify({ ...state, status: 'failed', error: e.message }))
      resolve()
    })
    proc.on('close', (code) => {
      if (code !== 0 && jobState(id).status === 'running')
        atomic(
          file + '.json',
          JSON.stringify({ ...state, status: 'failed', error: 'Agent worker exited with ' + code }),
        )
      resolve()
    })
  })
  if (!wait) {
    proc.unref()
    return state
  }
  const abort = () => cancelJob(id)
  signal?.addEventListener('abort', abort, { once: true })
  try {
    await finish
    return jobState(id)
  } finally {
    signal?.removeEventListener('abort', abort)
  }
}

function summarize(result: RecordResult) {
  const { files, project, audio, ...other } = result
  const saved = project ? writeProject(project, 'agent') : undefined
  const paths = files?.map((f) => ({ ...f, path: join(outputs, f.url.slice('/exports/'.length)) }))
  const sound = audio
    ? {
        engine: audio.engine,
        voices: audio.voices,
        seconds: audio.seconds,
        elapsed: audio.elapsed,
        notes: audio.notes,
        wav: join(local, 'mixes', audio.id + '.wav'),
        timings: join(local, 'mixes', audio.id + '.json'),
      }
    : undefined
  const name = files?.[0]?.url.split('/')[2]
  return {
    ...other,
    files: paths,
    project: saved,
    audio: sound,
    exportName: name,
    watch: result.report && name ? '/watch/' + name : undefined,
    download: name ? '/download/' + name : undefined,
  }
}
async function work(id: string) {
  const path = destination(id)
  let state = jobState(id)
  const update = (patch: Partial<State>) => {
    state = { ...state, ...patch }
    atomic(path + '.json', JSON.stringify(state))
  }
  // Isolate CPU-heavy work and its descendants in a process group. Never
  // accept process IDs or file paths from agent requests.
  const worker = spawn(
    process.execPath,
    ['--import', 'tsx', 'server/worker.ts', '--job', path + '.input', id.slice(0, 12)],
    { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let stderr = '',
    pending = '',
    received = false
  worker.stderr.on('data', (b) => (stderr = (stderr + b).slice(-800)))
  worker.stdout.setEncoding('utf8')
  worker.stdout.on('data', (chunk) => {
    pending += chunk
    let end
    while ((end = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, end)
      pending = pending.slice(end + 1)
      if (state.status !== 'running') continue
      try {
        const msg = JSON.parse(line)
        if (msg.result) {
          received = true
          update({
            status: 'complete',
            progress: 1,
            step: 'Complete',
            elapsed: (Date.now() - state.started) / 1000,
            result: summarize(msg.result),
          })
        } else if (msg.error) update({ status: 'failed', error: msg.error })
        else if (typeof msg.progress === 'number') update({ step: msg.step, progress: msg.progress })
      } catch (e) {
        if (received) update({ status: 'failed', error: (e as Error).message })
      }
    }
  })
  const check = setInterval(() => {
    if (existsSync(path + '.cancel') && state.status === 'running') {
      update({ status: 'cancelled', step: 'Cancelled' })
      if (worker.pid)
        try {
          process.kill(-worker.pid, 'SIGTERM')
        } catch {
          worker.kill()
        }
    }
  }, 180)
  await new Promise<void>((resolve) => {
    worker.on('error', (e) => {
      stderr = e.message
      resolve()
    })
    worker.on('close', () => resolve())
  })
  clearInterval(check)
  if (state.status === 'running') update({ status: 'failed', error: stderr || 'Job ended without a result.' })
  rmSync(path + '.input', { force: true })
  rmSync(path + '.cancel', { force: true })
  if (state.status !== 'complete') {
    for (const name of readdirSync(outputs))
      if (name.endsWith('-' + id.slice(0, 12)))
        rmSync(join(outputs, name, '.video.part.mp4'), { force: true })
  }
}
if (process.argv[2] === '--work') await work(process.argv[3])
