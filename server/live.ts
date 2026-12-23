import type { Express, Response } from 'express'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { local } from './paths'
import { liveRequest, type LiveRequest } from '../src/core/live'

const runtime = join(local, 'editor.json')
export function connectEditors(app: Express, port: number) {
  const key = randomUUID()
  const available = new Map<string, Response>()
  const pending = new Map<string, { editor: string; complete: (value: unknown) => void }>()
  const tmp = runtime + '.' + key + '.tmp'
  writeFileSync(tmp, JSON.stringify({ port, key }), { mode: 0o600 })
  renameSync(tmp, runtime)
  app.get('/api/live/stream', (_req, res) => {
    if (process.env.BLOOD_LIVE === '0') return res.sendStatus(204)
    const editor = randomUUID().slice(0, 12)
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()
    res.write('data: ' + JSON.stringify({ editor }) + '\n\n')
    available.set(editor, res)
    const beat = setInterval(() => res.write(': keepalive\n\n'), 15000)
    res.on('close', () => {
      clearInterval(beat)
      available.delete(editor)
    })
  })
  app.post('/api/live/reply/:id', (req, res) => {
    const task = pending.get(req.params.id)
    if (!task || task.editor !== req.body.editor) return res.sendStatus(404)
    task.complete(req.body)
    res.sendStatus(204)
  })
  app.get('/api/live/editors', (req, res) => {
    if (req.headers.authorization !== 'Bearer ' + key) return res.sendStatus(403)
    res.json([...available.keys()])
  })
  app.post('/api/live/request', (req, res) => {
    if (req.headers.authorization !== 'Bearer ' + key) return res.sendStatus(403)
    const body = liveRequest.parse(req.body.command)
    if (!req.body.editor && available.size > 1)
      return res.status(409).json({ error: 'Multiple open editors. Pass the desired editor ID.' })
    const editor = req.body.editor || [...available.keys()][0]
    const client = available.get(editor)
    if (!client)
      return res.status(404).json({
        error:
          'No live editor found. Start Blood Studios and open its local URL, or choose a shared project.',
      })
    const id = randomUUID()
    const limit = setTimeout(() => {
      pending.delete(id)
      res.status(504).json({ error: 'The editor did not respond. Check its current state before retrying.' })
    }, 10000)
    pending.set(id, {
      editor,
      complete: (data) => {
        clearTimeout(limit)
        pending.delete(id)
        res.json(data)
      },
    })
    client.write('data: ' + JSON.stringify({ id, command: body }) + '\n\n')
  })
}
async function rpc(path: string, data?: object) {
  let config: { port: number; key: string }
  try {
    config = JSON.parse(readFileSync(runtime, 'utf8'))
  } catch {
    throw Error('No editor server. Use a saved project or launch Blood Studios.')
  }
  const res = await fetch('http://127.0.0.1:' + Number(config.port) + '/api/live/' + path, {
    method: data ? 'POST' : 'GET',
    signal: AbortSignal.timeout(14000),
    redirect: 'error',
    headers: { authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('Live editor unavailable. Restart the studio server.')
  const reply = await res.json()
  if (!res.ok || reply.error) throw Error(reply.error ?? 'The editor is offline.')
  return reply
}
export async function editors(): Promise<string[]> {
  try {
    return await rpc('editors')
  } catch {
    return []
  }
}
export async function live<T>(command: LiveRequest, editor?: string): Promise<T> {
  return (await rpc('request', { command, editor })).result
}
