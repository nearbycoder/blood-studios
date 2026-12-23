import { nightMail } from '../src/core/night-mail'
import { retime } from '../src/core/types'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { cpus, platform, arch } from 'node:os'
import { parseArgs } from 'node:util'
import { defaultBrief } from '../src/core/director'
import { orchard } from '../src/core/sample'
import { parseProject, parseBrief, exportSchema } from '../src/core/validate'
import { type Project, type Output, type Report } from '../src/core/types'
import { execute } from './worker'
import { installed, outputs } from './paths'

const {
  values: arg,
  positionals: [cmd, ...topic],
} = parseArgs({
  allowPositionals: true,
  options: {
    prompt: { type: 'string' },
    seconds: { type: 'string' },
    size: { type: 'string' },
    medium: { type: 'string' },
    format: { type: 'string' },
    seed: { type: 'string' },
    look: { type: 'string' },
    ratio: { type: 'string' },
    fps: { type: 'string' },
    engine: { type: 'string' },
    voice: { type: 'string' },
    encoder: { type: 'string' },
    input: { type: 'string' },
    sample: { type: 'string' },
    runs: { type: 'string' },
    out: { type: 'string' },
    cold: { type: 'boolean' },
    time: { type: 'string' },
    help: { type: 'boolean' },
  },
})
const stamp = () =>
  new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '-' + randomUUID().slice(0, 4)
const samples = [
  {
    prompt:
      'A small red fox finds a lantern in the forest and follows its light to help a lost rabbit. Give the ending a surprising twist.',
    seconds: 90,
    format: 'Story',
    medium: '3D',
  },
  {
    prompt:
      'A little robot and a honeybee try to grow the first sunflower on the Moon. Tell a story with an unexpected ending.',
    seconds: 120,
    format: 'Story',
    medium: 'Mixed',
  },
]
const prompt = arg.prompt ?? topic.join(' ')
const brief = (sample = samples[0]) =>
  parseBrief({
    ...defaultBrief,
    ...sample,
    ...(prompt ? { prompt } : {}),
    seconds: Number(arg.seconds ?? sample.seconds),
    format: arg.format ?? sample.format,
    medium: arg.medium ?? sample.medium,
    engine: arg.engine ?? 'auto',
    voice: arg.voice ?? 'auto',
    seed: Number(arg.seed ?? 41),
    fps: Number(arg.fps ?? 24),
    ratio: arg.ratio ?? '9:16',
    look: arg.look ?? 'Storybook',
  })
const settings = exportSchema.parse({
  size: Number(arg.size ?? 1080),
  encoder: arg.encoder ?? 'auto',
  cold: arg.cold ?? cmd === 'bench',
})
let mark = -100
const progress = (n: number, label: string) => {
  if (n * 100 - mark >= 4 || n > 0.978 || n * 100 < mark) {
    mark = n * 100
    console.error(Math.round(n * 100) + '%  ' + label)
  }
}
function log(result: { files?: Output[]; report?: Report }) {
  if (result.report) console.log(JSON.stringify(result.report, null, 2))
  for (const file of result.files ?? []) console.log(join(outputs, file.url.slice('/exports/'.length)))
}

async function run() {
  if (!cmd || cmd === 'help' || arg.help) {
    console.log(`Blood Studios • local animation tools

npm run studio -- status
npm run studio -- generate "topic" --out story.blood.json
npm run studio -- produce "topic" --seconds 90 --medium Mixed
npm run studio -- render [--input story.blood.json]
npm run studio -- render --sample night-mail
npm run studio -- glb [--input story.blood.json]
npm run studio -- still --time 10 --out frame.png
npm run bench -- --runs 3 --out timings.json

Choose --medium 3D|2D|Mixed, --format Auto|Story|Explainer|Script,
--ratio 9:16|16:9|1:1|4:5, --look Storybook|Clay|Woodcut|Pastel|Noir,
--fps 12|24|25|30|60, --size 540|720|1080, --encoder auto|vaapi|x264,
--engine auto|neutts|kokoro|silent, --voice auto|amelia|oscar, --seed 41.
Use --cold to bypass speech caches. With no input, render, still and glb
use the orchard short. Benchmark runs generate two new films from prompts.`)
    return
  }
  if (cmd === 'status') {
    console.log(installed())
    return
  }
  if (cmd === 'bench') {
    const runs = Number(arg.runs ?? 1)
    if (!Number.isInteger(runs) || runs < 1 || runs > 10) throw Error('Choose 1 to 10 benchmark runs.')
    const reports = []
    const file = arg.out ?? join(outputs, 'benchmark-' + stamp() + '.json')
    for (let run = 1; run <= runs; run++) {
      for (const example of arg.seconds ? [samples[0]] : samples) {
        const b = brief(example)
        console.log('Run ' + run + '/' + runs + ' · ' + b.seconds + ' s · ' + b.prompt)
        const start = performance.now()
        const result = (await execute(
          { kind: 'produce', brief: b, options: settings },
          stamp(),
          progress,
        )) as {
          report: Report
          project: Project
          files: Output[]
        }
        const wall = (performance.now() - start) / 1000
        log(result)
        console.log(wall.toFixed(2) + ' s total • ' + (wall <= 180 ? 'within' : 'above') + ' three minutes')
        reports.push({
          run,
          title: result.project.title,
          brief: b,
          wall,
          options: settings,
          report: result.report,
          scenes: result.project.shots.length,
          words: result.project.shots.reduce((count, s) => count + s.text.split(/\s+/).length, 0),
          hardware: {
            cpu: cpus()[0].model,
            threads: cpus().length,
            os: platform(),
            arch: arch(),
            node: process.version,
          },
        })
        writeFileSync(file, JSON.stringify(reports, null, 2) + '\n')
      }
    }
    for (const duration of new Set(reports.map((r) => r.brief.seconds))) {
      const times = reports
        .filter((r) => r.brief.seconds === duration)
        .map((r) => r.wall)
        .sort((a, b) => a - b)
      const mid = (times.length - 1) / 2
      const median = (times[Math.floor(mid)] + times[Math.ceil(mid)]) / 2
      console.log(
        duration +
          ' s • median ' +
          median.toFixed(2) +
          ' s • slowest ' +
          times.at(-1)!.toFixed(2) +
          ' s • ' +
          times.filter((t) => t <= 180).length +
          '/' +
          times.length +
          ' within target',
      )
    }
    console.log(file)
    return
  }
  if (cmd === 'generate' || cmd === 'produce') {
    if (!prompt.trim()) throw Error('Supply a topic or script.')
    const result = (await execute(
      { kind: cmd, brief: brief({ ...samples[0], format: 'Auto' }), options: settings },
      stamp(),
      progress,
    )) as { project: Project; files?: Output[]; report?: Report }
    if (cmd === 'generate' || arg.out)
      writeFileSync(
        arg.out ?? 'story.blood.json',
        JSON.stringify(parseProject(result.project), null, 2) + '\n',
      )
    log(result)
    return
  }
  if (arg.sample && !['orchard', 'night-mail'].includes(arg.sample))
    throw Error('Choose orchard or night-mail.')
  const p = parseProject(
    arg.input
      ? JSON.parse(readFileSync(arg.input, 'utf8'))
      : arg.sample === 'night-mail'
        ? arg.seconds
          ? retime(nightMail(), Number(arg.seconds))
          : nightMail()
        : orchard(Number(arg.seconds ?? 90)),
  )
  if (arg.engine || arg.voice)
    Object.assign(p.audio, { engine: arg.engine ?? p.audio.engine, voice: arg.voice ?? p.audio.voice })
  if (arg.voice) for (const s of p.shots) delete s.voice
  if (arg.fps) p.fps = Number(arg.fps)
  if (arg.ratio) p.ratio = arg.ratio as Project['ratio']
  if (arg.medium === '2D' || arg.medium === '3D') for (const s of p.shots) s.mode = arg.medium
  parseProject(p)
  if (cmd === 'still') {
    const { startStage } = await import('./offline'),
      { dimensions } = await import('./export')
    const [w, h] = dimensions(p, settings.size)
    const stage = await startStage(p, w, h)
    try {
      writeFileSync(arg.out ?? 'frame.png', stage.still(Number(arg.time ?? 0)).toBuffer('image/png'))
    } finally {
      stage.close()
    }
    return
  }
  if (cmd !== 'render' && cmd !== 'glb') throw Error('Unknown command. Try npm run studio -- help.')
  const result = (await execute({ kind: cmd, project: p, options: settings }, stamp(), progress)) as {
    files: Output[]
    report?: Report
  }
  log(result)
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
