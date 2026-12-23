import { type Project, ratioValue } from '../core/types'
import { useStudio } from './session'
import { Field, Select, Toggle } from './controls'
const resolution = (size: number, p: Project) => {
  const k = ratioValue(p.ratio)
  return k > 1 ? Math.round((size * k) / 2) * 2 + ' × ' + size : size + ' × ' + Math.round(size / k / 2) * 2
}

export function ExportOptions() {
  const e = useStudio(),
    p = e.p
  return (
    <>
      <Field label="Resolution">
        <Select label="Resolution" value={e.fileSize} change={(fileSize) => e.set({ fileSize })}>
          {[1080, 720, 540].map((size) => (
            <option key={size} value={size}>
              {resolution(size, p)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Aspect ratio">
        <Select
          label="Video aspect ratio"
          value={p.ratio}
          items={['9:16', '16:9', '1:1', '4:5'] as const}
          change={(v) => e.edit((p) => (p.ratio = v))}
        />
      </Field>
      <Field label="Frame rate">
        <Select label="Output frame rate" value={p.fps} change={(v) => e.edit((p) => (p.fps = v))}>
          {[12, 24, 25, 30, 60].map((fps) => (
            <option key={fps} value={fps}>
              {fps} fps
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Encoder">
        <Select label="Encoder" value={e.encoder} change={(encoder) => e.set({ encoder })}>
          <option value="auto">Auto · Prefer hardware</option>
          <option value="vaapi">VAAPI · GPU</option>
          <option value="x264">libx264 · CPU</option>
        </Select>
      </Field>
      <Field label="Captions">
        <Toggle
          label="Burn in captions"
          checked={p.captions.enabled}
          change={(v) => e.edit((p) => (p.captions.enabled = v))}
        />
      </Field>
    </>
  )
}
