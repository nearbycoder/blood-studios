// Run from any directory with node /path/to/blood-studios/examples/make-short.mjs
// A minimal external client. Only the MCP server imports the studio's source.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const serverPath = fileURLToPath(new URL('../scripts/mcp.mjs', import.meta.url))
const blueprint = JSON.parse(readFileSync(new URL('agent-storyboard.json', import.meta.url), 'utf8'))
const client = new Client({ name: 'animation-example', version: '1.0.0' })
async function call(name, args) {
  const response = await client.callTool({ name: 'studio_' + name, arguments: args })
  const [text, image] = response.content
  if (response.isError) throw new Error(text.text)
  return { ...JSON.parse(text.text), png: image?.data }
}
try {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('BLOOD_')))
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverPath], env }))
  const { project } = await call('storyboard', { blueprint })
  const { id, revision } = project
  console.log('Created', id, project.title)
  const updated = await call('edit', {
    id,
    revision,
    operations: [
      { op: 'finish', id: 'luna', slot: 'Shell', texture: 'Gloss', color: '#79d4c4' },
      { op: 'set', path: '/captions/accent', value: '#ffcf64' },
    ],
  })
  const target = { id, revision: updated.revision }
  const frame = await call('preview', { ...target, time: 6.4, width: 540, sound: true })
  if (process.argv.includes('--open'))
    await call('live', { action: 'open', projectId: id, revision: target.revision })
  let job = await call('export', { ...target, format: 'mp4', size: 1080, wait: false })
  while (job.status === 'running') {
    console.log(Math.round(job.progress * 100) + '%', job.step)
    await delay(600)
    job = await call('job', { job: job.job })
  }
  if (job.status !== 'complete') throw new Error(job.error || job.status)
  const files = job.result.files.map((file) => file.path)
  const image = join(dirname(files[0]), 'preview.png')
  writeFileSync(image, Buffer.from(frame.png, 'base64'))
  console.log([image, ...files].join('\n'))
} finally {
  await client.close()
}
