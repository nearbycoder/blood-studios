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
  env: {
    ...Object.fromEntries(
      Object.entries(local.env).filter((kv): kv is [string, string] => typeof kv[1] === 'string'),
    ),
    // Script and structured commands must work on a new install as well.
    BLOOD_WRITER: join(local.dir, 'no-writer.gguf'),
  },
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
  const movie = (await call('exports')).find((x: { id: string }) => x.id === id)
  assert.equal(movie.watch, status.result.watch)
  assert.equal(movie.exportName, status.result.exportName)
  assert.equal(movie.download, status.result.download)
  assert.equal(movie.files[0], status.result.files[0].path)
  if (ui) {
    const player = await fetch(ui.base + movie.watch)
    assert.equal(player.status, 200)
    assert.ok((await player.text()).includes('Download MP4'))
    const response = await fetch(ui.base + movie.download, { headers: { range: 'bytes=0-2047' } })
    assert.equal(response.status, 206)
    assert.match(response.headers.get('content-disposition') ?? '', /attachment.*luna\.mp4/)
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      readFileSync(movie.files[0]).subarray(0, 2048),
    )
  }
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
    const watched = await call('live', { action: 'watch', exportName: movie.exportName, editor })
    assert.equal(watched.modal, 'Files')
    assert.equal(watched.download, movie.download)
    const download = ui.page.getByRole('link', { name: 'Download MP4' })
    await download.waitFor()
    assert.equal(await download.getAttribute('href'), movie.download)
    const brief = { prompt: 'Make a film about a dancing robot.', medium: '2D', seconds: 22, look: 'Clay' }
    const review = await call('live', {
      action: 'controls',
      editor,
      controls: { modal: null, mode: 'Storyboard', prompting: 'New short', brief },
    })
    assert.equal(review.brief.seconds, 22)
    assert.equal(await ui.page.getByLabel('Director prompt', { exact: true }).inputValue(), brief.prompt)
    assert.equal(review.title, 'The Apple Tree')
    await call('live', { action: 'open', projectId: id, editor })
    const opened = await call('read', { id: 'live', editor })
    assert.equal(opened.project.title, 'Luna')
    assert.equal((await call('live', { action: 'watch', editor })).exportName, movie.exportName)
    await call('live', { action: 'controls', controls: { modal: null }, editor })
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
  const script = 'The robot turns into a golden butterfly.'
  const produced = await call('generate', {
    format: 'Script',
    prompt: script,
    seconds: 7,
    medium: '2D',
    engine: 'silent',
    exportVideo: true,
    options: { size: 540 },
  })
  assert.equal(produced.status, 'complete', produced.error)
  const result = produced.result
  const film = await call('read', { id: result.project.id, path: '' })
  assert.equal(film.revision, result.project.revision)
  assert.equal(film.project.shots.map((s: { text: string }) => s.text).join(' '), script)
  assert.ok(film.project.shots.every((s: { mode: string }) => s.mode === '2D'))
  assert.equal(result.report.frames, 168)
  assert.ok((await call('exports')).some((x: { watch: string }) => x.watch === result.watch))
  console.log('One-call script to editable project, MP4 and download links verified.')
} finally {
  await client.close()
  if (ui) await ui.done()
  else if ('clean' in local) local.clean()
}
