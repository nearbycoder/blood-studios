import path from 'node:path'
import { mkdirSync, existsSync, renameSync, writeFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'

export const root = process.cwd()
export const local = path.resolve(process.env.BLOOD_DATA_DIR || path.join(root, '.studio'))
export const clips = path.join(local, 'takes')
export const mixes = path.join(local, 'mixes')
export const outputs = path.resolve(process.env.BLOOD_EXPORT_DIR || path.join(root, 'exports'))
export const tasks = path.join(local, 'tasks')
for (const dir of [clips, mixes, outputs, tasks]) mkdirSync(dir, { recursive: true })
export const digest = (data: unknown) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 24)
export const py = process.env.BLOOD_PYTHON || path.join(root, '.tools/audio/bin/python')
export const model = process.env.BLOOD_WRITER || path.join(root, '.models/qwen.gguf')
export const llama =
  process.env.BLOOD_LLAMA ||
  (existsSync('.tools/llama/llama-completion')
    ? path.join(root, '.tools/llama/llama-completion')
    : 'llama-completion')
export const installed = () => ({
  neutts:
    existsSync('.models/neutts/neutts-decoder-q8_0.gguf') &&
    existsSync('.models/neutts/neutts-backbone-q8_0.gguf'),
  japanese: existsSync('.models/neutts/japanese/sys.dic'),
  kokoro: existsSync('.models/kokoro/kokoro-v1.0.fp16.onnx') && existsSync('.models/kokoro/voices-v1.0.bin'),
  writer: existsSync(model),
  blood: existsSync('public/engine.wasm'),
})
export function atomic(dest: string, data: Buffer | string) {
  const tmp = dest + '.' + randomUUID() + '.part'
  writeFileSync(tmp, data)
  renameSync(tmp, dest)
}
export type Update = (progress: number, step: string) => void
