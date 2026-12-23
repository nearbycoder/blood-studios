import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { fixture, temp } from './fixture'
import { setTimeout as delay } from 'node:timers/promises'

const ui = process.argv.includes('--live') ? await fixture() : null
const local = ui ?? temp()
const client = new Client({ name: 'blood-integration-test', version: '1.0.0' })
const t = new StdioClientTransport({
  command: process.execPath,
  args: [join(process.cwd(), 'scripts/mcp.mjs')],
  cwd: local.dir,
  env: Object.fromEntries(
    Object.entries(local.env).filter((kv): kv is [string, string] => typeof kv[1] === 'string'),
  ),
})
const call = async (name: string, args: Record<string, unknown> = {}, fail = false) => {
  const response = await client.callTool({ name: 'studio_' + name, arguments: args })
  const [first, second] = response.content as { type: string; text: string; data: string }[]
  if (fail) {
    assert.ok(response.isError, first.text.slice(0, 200))
    return first.text
  }
  assert.ok(!response.isError, name + ' failed: ' + first.text.slice(0, 200))
  if (second?.type === 'image')
    assert.equal(Buffer.from(second.data, 'base64').toString('ascii', 1, 4), 'PNG')
  return JSON.parse(first.text)
}
try {
  await client.connect(t)
  const { tools } = await client.listTools()
  assert.ok(tools.length >= 16)
  assert.ok((await call('catalog')).assets.keeper)
  assert.ok((await call('catalog', { schema: 'project' })).properties.shots)
  const { project } = await call('storyboard', {
    blueprint: {
      title: 'Luna',
      engine: 'silent',
      set: 'Moon',
      cast: [
        { id: 'luna', kind: 'robot', motion: 'Wave' },
        { id: 'orb', kind: 'sphere', position: [1, 1, 0], scale: 0.47 },
      ],
      scenes: [
        { name: 'Hello', text: 'Hello there.', seconds: 4 },
        { name: 'Goodbye', text: 'Watch the stars.', seconds: 3, mode: '2D' },
      ],
    },
  })
  const { id, revision } = project
  const changed = await call('edit', {
    id,
    revision,
    operations: [
      { op: 'set', path: '/shots/1/mode', value: '3D' },
      { op: 'finish', id: 'luna', slot: 'Shell', color: '#54ccb2', texture: 'Gloss' },
      { op: 'key', target: 'luna', pose: [0, 0, 0, 0, 24, 0, 1, 1, 1], time: 1 },
      { op: 'key', target: 'luna', pose: [0, 0, 0, 0, -23, 0, 1, 1, 1], time: 3 },
    ],
  })
  assert.ok(changed.revision !== revision)
  await call('edit', { id, revision, operations: [{ op: 'set', path: '/title', value: 'Stale' }] }, true)
  assert.equal((await call('read', { id, revision, path: '/shots/1/mode' })).project, '2D')
  assert.equal((await call('read', { id, path: '/shots/1/mode' })).project, '3D')
  const r = await call('rig', { id, actor: 'luna', time: 1 })
  assert.equal(r.bones[0].keyed[4], 24)
  assert.ok(r.bones.some((b: { id: string }) => b.id === 'luna/Head'))
  assert.ok((await call('preview', { id, scene: 1, width: 270 })).height === 480)
  const copy = await call('copy', { id, title: 'New branch' })
  const revised = await call('revise', {
    id: copy.id,
    revision: copy.revision,
    scene: 1,
    prompt: 'A warm camera push in 2D. Have the robot wave.',
  })
  assert.equal((await call('read', { id: copy.id, path: '/shots/0/mode' })).project, '2D')
  assert.ok(
    (
      await call('asset', {
        id: copy.id,
        revision: revised.project.revision,
        prompt: 'a blue robot',
        scene: 1,
      })
    ).actor.id,
  )
  const file = await call('export', { id, format: 'json' })
  assert.equal(JSON.parse(readFileSync(file.path, 'utf8')).title, 'Luna')
  const asyncJob = await call('export', { id, format: 'mp4', size: 540, wait: false })
  let status = asyncJob
  const end = Date.now() + 90000
  while (status.status === 'running' && Date.now() < end) {
    await delay(300)
    status = await call('job', { job: asyncJob.job })
  }
  assert.equal(status.status, 'complete', JSON.stringify(status))
  assert.equal(status.result.report.frames, 168)
  assert.ok(status.result.files.every((f: { path: string }) => existsSync(f.path)))
  const out = await call('export', { id, format: 'glb' })
  assert.ok(statSync(out.result.files[0].path).size > 50000)
  assert.ok((await call('exports')).length)
  assert.equal((await call('projects')).projects.length, 2)
  const { project: mail } = await call('create', { template: 'night-mail' })
  assert.equal((await call('read', { id: mail.id, path: '/actors/@flap/parent' })).project, 'letter')
  assert.equal((await call('preview', { id: mail.id, time: 14.2, width: 270 })).height, 480)
  const cancel = await call('export', { id: mail.id, format: 'mp4', wait: false })
  let stopped = await call('job', { job: cancel.job, cancel: true })
  const cancelBy = Date.now() + 10000
  while (stopped.status === 'running' && Date.now() < cancelBy) {
    await delay(250)
    stopped = await call('job', { job: cancel.job })
  }
  assert.equal(stopped.status, 'cancelled')
  console.log(
    'Agent created and branched projects, checked conflicts, edited keyframes, inspected the rig, previewed a PNG, and exported MP4, JSON and GLB.',
  )
  if (ui) {
    const editors = (await call('projects')).editors
    assert.equal(editors.length, 1)
    const editor = editors[0]
    const original = await call('read', { id: 'live', editor })
    assert.equal(original.project.title, 'The Apple Tree')
    await call('live', { action: 'open', projectId: id, editor })
    const opened = await call('read', { id: 'live', editor })
    assert.equal(opened.project.title, 'Luna')
    const next = await call('edit', {
      id: 'live',
      editor,
      revision: opened.revision,
      operations: [{ op: 'set', path: '/title', value: 'Live test' }],
    })
    assert.equal(next.title, 'Live test')
    await ui.page.getByText('Live test', { exact: true }).waitFor()
    const settings = {
      mode: 'Advanced',
      selected: 'luna/Head',
      pane: 'Rig',
      showRig: true,
      time: 1.5,
      grid: true,
      autoKey: true,
    }
    const state = await call('live', { action: 'controls', controls: settings, editor })
    assert.equal(state.time, 1.5)
    assert.equal(state.selected, settings.selected)
    await ui.page.getByLabel('Selected joint', { exact: true }).waitFor()
    assert.equal(await ui.page.getByLabel('Selected joint', { exact: true }).inputValue(), 'luna/Head')
    assert.equal((await call('live', { action: 'frame', editor })).title, 'Live test')
    assert.equal((await call('live', { action: 'undo', editor })).title, 'Luna')
    assert.equal((await call('live', { action: 'redo', editor })).title, 'Live test')
    await call('live', { action: 'save', editor })
    await call('live', { action: 'snapshot', editor })
    assert.equal((await call('projects')).projects.length, 4)
    assert.deepEqual(ui.errors, [])
    console.log('Live MCP editor changes, stage capture and snapshots verified.')
  }
} finally {
  await client.close()
  if (ui) await ui.done()
  else if ('clean' in local) local.clean()
}
