import { spawnSync } from 'node:child_process'
import { installed, llama, py } from '../server/paths'
import { loadBlood } from '../src/core/engine'
import { readFileSync } from 'node:fs'
import { actor, project } from '../src/core/types'
import { hardwareVideo } from '../server/export'

function check(name: string, value: string | false, required = false) {
  if (!value && required) process.exitCode = 1
  console.log(
    (value ? '✓ ' : required ? '✗ ' : '· ') +
      name +
      ' — ' +
      (value || (required ? 'unavailable' : 'optional component missing')),
  )
}
const command = (program: string, args: string[]) => {
  const r = spawnSync(program, args, {
    encoding: 'utf8',
    timeout: 12000,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: process.cwd() + '/.tools/llama:' + (process.env.LD_LIBRARY_PATH ?? ''),
    },
  })
  return r.status === 0 && (r.stdout || r.stderr).trim().split('\n')[0].slice(0, 120)
}
const models = installed()
check('Node', process.version)
try {
  await loadBlood(readFileSync('public/engine.wasm'))
  check('Blood', 'compiled the WebAssembly kernel')
} catch {
  check('Blood', false, true)
}
check('FFmpeg', command('ffmpeg', ['-version']), true)
check('FFprobe', command('ffprobe', ['-version']), true)
try {
  const { startStage } = await import('../server/offline')
  const p = project('Check', 'Studio')
  p.actors.unshift(actor('robot'))
  const stage = await startStage(p, 135, 240)
  try {
    check('Native stage', stage.still(0).toBuffer('image/png').length > 300 && stage.env.renderer, true)
  } finally {
    stage.close()
  }
} catch (err) {
  check('Native stage', false, true)
  console.error((err as Error).message)
}
check('VAAPI', hardwareVideo() ? 'hardware H.264 encoding' : 'using the libx264 fallback')
check('Writer', models.writer && command(llama, ['--version']))
check('Kokoro', models.kokoro && command(py, ['-c', 'import kokoro_onnx; print("installed")']))
check(
  'NeuTTS Mini 1',
  models.neutts && command(py, ['-c', 'from neutts import NeuTTSMini; print("installed")']),
)
