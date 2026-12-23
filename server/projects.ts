import { mkdirSync, readFileSync, readdirSync, rmSync, openSync, closeSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { type Project, total, uid } from '../src/core/types'
import { parseProject } from '../src/core/validate'
import { atomic, digest, local, root } from './paths'

export const shared = join(local, 'projects')
mkdirSync(shared, { recursive: true })
export const projectId = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
export const revision = z.string().regex(/^[a-f0-9]{24}$/)
type Source = 'browser' | 'agent' | 'cli'
function dirOf(id: string) {
  return join(shared, projectId.parse(id))
}
function summary(p: Project, author: Source, revision: string) {
  return {
    id: p.id,
    revision,
    title: p.title,
    scenes: p.shots.length,
    seconds: total(p),
    updated: Date.now(),
    author,
  }
}
export type ProjectHead = ReturnType<typeof summary>
export function listProjects() {
  return readdirSync(shared, { withFileTypes: true })
    .filter((x) => x.isDirectory() && projectId.safeParse(x.name).success)
    .flatMap((d) => {
      try {
        return JSON.parse(readFileSync(join(dirOf(d.name), 'latest.json'), 'utf8')) as ProjectHead
      } catch {
        return []
      }
    })
    .sort((a, b) => b.updated - a.updated)
}
export function readProject(id: string, rev?: string) {
  const dir = dirOf(id)
  if (!existsSync(join(dir, 'latest.json')))
    throw Error('Unknown project ID. List the shared projects to see available IDs.')
  const latest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8')) as ProjectHead
  const version = revision.parse(rev ?? latest.revision)
  const project = parseProject(JSON.parse(readFileSync(join(dir, version + '.json'), 'utf8')))
  return { project, revision: version, latest: latest.revision }
}
// Writes immutable revisions. A short exclusive lock covers the comparison
// and head update even when a browser and multiple stdio servers are open.
export function writeProject(p: Project, author: Source = 'agent', expected?: string) {
  const project = parseProject(p)
  const dir = dirOf(project.id)
  mkdirSync(dir, { recursive: true })
  const lock = join(dir, 'writing')
  let fd: number
  try {
    fd = openSync(lock, 'wx')
  } catch {
    throw Error('Another editor is saving. Read the project again and retry.')
  }
  try {
    const head = join(dir, 'latest.json')
    const current = existsSync(head) ? (JSON.parse(readFileSync(head, 'utf8')) as ProjectHead) : undefined
    if (current?.revision !== expected)
      throw Error('Project revision changed. Read the latest revision before applying edits.')
    const data = JSON.stringify(project)
    if (Buffer.byteLength(data) > 15 * 1024 * 1024)
      throw Error('Project file exceeds 15 MB. Reduce the number or size of images.')
    const version = digest(project)
    const info = summary(project, author, version)
    if (!existsSync(join(dir, version + '.json'))) atomic(join(dir, version + '.json'), data)
    atomic(head, JSON.stringify(info))
    return info
  } finally {
    closeSync(fd)
    rmSync(lock, { force: true })
  }
}
export function snapshot(project: Project, author: Source = 'browser') {
  return writeProject({ ...project, id: uid() }, author)
}
export function agentConfig() {
  return {
    mcpServers: { 'blood-studios': { command: process.execPath, args: [join(root, 'scripts', 'mcp.mjs')] } },
  }
}
