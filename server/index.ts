import { mountHistory } from './history'
import { connectEditors } from './live'
import express from 'express'
import { createServer } from 'node:http'
import { readdirSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { randomUUID } from 'node:crypto'
import { spawn, type ChildProcess } from 'node:child_process'
import { agentConfig, listProjects, readProject, snapshot } from './projects'
import { parseProject, taskSchema } from '../src/core/validate'
import { installed, mixes, outputs, tasks, atomic } from './paths'

const app = express()
const server = createServer(app)
const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT ?? 5173)
type Job = {
  id: string
  status: 'running' | 'complete' | 'error' | 'cancelled'
  progress: number
  step: string
  start: number
  kind: string
  child?: ChildProcess
  error?: string
  result?: unknown
}
const jobs = new Map<string, Job>()
const view = ({ child, ...other }: Job) => other
app.disable('x-powered-by')
app.use((req, res, next) => {
  const host = req.hostname
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return res.status(403).send('Local access only.')
  if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
    return res.status(403).send('Invalid origin.')
  if (req.method === 'POST' && !req.is('application/json'))
    return res.status(415).json({ error: 'Expected JSON.' })
  res.setHeader('X-Content-Type-Options', 'nosniff')
  next()
})
app.use('/api', express.json({ limit: '16mb' }))
connectEditors(app, port)
app.get('/api/status', (_, res) => res.json({ ...installed(), version: '0.1.0' }))
app.get('/api/agents', (_, res) => res.json({ config: agentConfig() }))
app.get('/api/projects', (_, res) => res.json(listProjects()))
app.get('/api/projects/:id', (req, res) => res.json(readProject(req.params.id)))
app.post('/api/projects', (req, res) => res.status(201).json(snapshot(parseProject(req.body.project))))
mountHistory(app)
function cancel(job: Job) {
  if (job.status !== 'running') return
  job.status = 'cancelled'
  job.step = 'Cancelled'
  if (job.child?.pid)
    try {
      process.kill(-job.child.pid, 'SIGTERM')
    } catch {
      job.child.kill()
    }
}
app.post('/api/jobs', (req, res) => {
  const parsed = taskSchema.safeParse(req.body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return res.status(400).json({ error: issue.path.join('.') + ' ' + issue.message })
  }
  if ([...jobs.values()].filter((j) => j.status === 'running').length >= 6)
    return res.status(429).json({ error: 'Six tasks are running. Wait for one to finish.' })
  const task = parsed.data
  const id = randomUUID().slice(0, 12)
  const path = join(tasks, id + '.json')
  atomic(path, JSON.stringify(task))
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/worker.ts', '--job', path, id], {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const job: Job = {
    id,
    kind: task.kind,
    start: Date.now(),
    progress: 0.01,
    step: 'Starting',
    status: 'running',
    child,
  }
  jobs.set(id, job)
  let err = ''
  child.stderr.on('data', (d) => (err = (err + d).slice(-680)))
  const reader = createInterface({ input: child.stdout })
  reader.on('line', (line) => {
    if (job.status !== 'running') return
    try {
      const msg = JSON.parse(line)
      if (msg.result) {
        job.result = msg.result
        job.progress = 1
        job.status = 'complete'
        job.step = 'Complete'
      } else if (msg.error) {
        job.status = 'error'
        job.error = msg.error
      } else if (typeof msg.progress === 'number') {
        job.progress = msg.progress
        job.step = msg.step
      }
    } catch {
      err = (err + line).slice(-680)
    }
  })
  child.on('error', (e) => {
    job.status = 'error'
    job.error = e.message
  })
  child.on('close', () => {
    if (job.status === 'running') {
      job.status = 'error'
      job.error = err || 'Worker stopped unexpectedly.'
    }
    delete job.child
    rmSync(path, { force: true })
    if (job.status === 'cancelled' || job.status === 'error') {
      for (const name of readdirSync(outputs))
        if (name.endsWith('-' + id)) rmSync(join(outputs, name, '.video.part.mp4'), { force: true })
    }
    setTimeout(() => jobs.delete(id), 30 * 60 * 1000).unref()
  })
  res.status(202).json(view(job))
})
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id)
  if (!job) return res.status(404).json({ error: 'Task expired.' })
  res.json(view(job))
})
app.delete('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id)
  if (job) cancel(job)
  res.sendStatus(204)
})
app.use('/api', (_, res) => res.status(404).json({ error: 'Unknown endpoint.' }))
app.use('/mixes', express.static(mixes, { index: false }))
app.use('/exports', express.static(outputs, { index: false }))
if (dev) {
  const { createServer: makeVite } = await import('vite')
  const vite = await makeVite({
    server: {
      middlewareMode: true,
      ws: { server },
      fs: { deny: ['**/.env*', '**/.git/**', '**/.studio/**', '**/.models/**', '**/.tools/**'] },
    },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  if (!existsSync('dist/index.html')) throw Error('Run npm run build first.')
  app.use(express.static('dist'))
}
app.use(((e: Error, _req, res, _next) => {
  res.status(400).json({ error: e.message })
}) as express.ErrorRequestHandler)
server.listen(port, '127.0.0.1', () => console.log('Blood Studios • http://127.0.0.1:' + port))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    for (const job of jobs.values()) cancel(job)
    server.close()
    process.exit(0)
  })
