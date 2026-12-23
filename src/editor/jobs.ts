import type { Actor, Project, Report, Output, Soundtrack } from '../core/types'
export type Status = {
  blood: boolean
  neutts: boolean
  kokoro: boolean
  writer: boolean
  japanese: boolean
  version: string
}
export type Result = {
  project?: Project
  files?: Output[]
  report?: Report
  actor?: Actor
  audio?: Soundtrack
  frames?: string[]
  notes?: string[]
  elapsed?: number
}
export type Job = {
  id: string
  kind: string
  status: 'running' | 'complete' | 'error' | 'cancelled'
  progress: number
  start: number
  step: string
  result?: Result
  error?: string
}
export async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init)
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('Could not connect to the local studio. Check the server.')
  const body = await res.json()
  if (!res.ok) throw Error(body.error || res.statusText)
  return body
}
export async function run(input: unknown, signal: AbortSignal, notify?: (job: Job) => void) {
  let job = await json<Job>('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const url = '/api/jobs/' + job.id
  const stop = () => {
    fetch(url, { method: 'DELETE' }).catch(() => {})
  }
  if (signal.aborted) {
    stop()
    signal.throwIfAborted()
  }
  signal.addEventListener('abort', stop, { once: true })
  try {
    while (job.status === 'running') {
      notify?.(job)
      await new Promise((r) => setTimeout(r, job.kind === 'audio' || job.kind === 'frames' ? 160 : 350))
      job = await json<Job>(url, { signal })
    }
    if (job.status !== 'complete' || !job.result) throw Error(job.error || 'The job was cancelled.')
    return job.result
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
