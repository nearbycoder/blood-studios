import { tracePath } from './paths'
import { z } from 'zod'
import {
  library,
  textures,
  motions,
  sets,
  easings,
  scores,
  looks,
  shapes,
  partBehaviors,
  total,
  type Project,
} from './types'
import { voices } from './sound'
const safeKey = z
  .string()
  .min(1)
  .max(90)
  .refine((s) => !s.split('/').some((k) => ['__proto__', 'prototype', 'constructor'].includes(k)))
export const id = safeKey.refine((s) => /^[a-z0-9_-]+$/i.test(s))
const value = z.number().min(-10000).max(10000)
const scale = z.number().min(0.0001).max(500)
export const color = z.string().regex(/^#[a-fA-F0-9]{6}$/)
export const pose = z.tuple([value, value, value, value, value, value, scale, scale, scale])
export const camera = z.tuple([
  value,
  value,
  value,
  value,
  z.number().min(-89).max(89),
  z.number().min(0.12).max(200),
  z.number().min(8).max(110),
  value,
])
export const voice = z.enum(Object.keys(voices) as [string, ...string[]])
export const fps = z.union([z.literal(12), z.literal(24), z.literal(25), z.literal(30), z.literal(60)])
export const ratio = z.enum(['9:16', '16:9', '1:1', '4:5'])
export const engine = z.enum(['auto', 'neutts', 'kokoro', 'silent'])
const mix = z.number().min(0).max(1.5)
const label = z.string().trim().min(1).max(100)
const dict = <T extends z.ZodType>(schema: T) => z.record(safeKey, schema)
export const part = z.object({
  name: safeKey,
  parent: z.number().int().min(-1).max(80),
  shape: z.enum(shapes),
  pose,
  color,
  texture: z.enum(textures),
  behavior: z.enum(partBehaviors),
  offset: z.tuple([value, value, value]).optional(),
})
export const format = z.enum(['Auto', 'Story', 'Explainer', 'Script'])
export const seed = z.number().int().min(0).max(4294967295)
export const briefSchema = z.object({
  prompt: z.string().trim().min(1).max(4200),
  seconds: z.number().int().min(5).max(180),
  medium: z.enum(['2D', '3D', 'Mixed']),
  look: z.enum(looks),
  format,
  voice,
  engine,
  seed,
  ratio,
  fps,
})
export const art = z.object({
  tool: z.enum(['Pen', 'Rectangle', 'Ellipse', 'Triangle', 'Text', 'Image', 'Vector']),
  width: scale,
  height: scale,
  color,
  paths: z
    .array(
      z.object({
        d: z
          .string()
          .max(60000)
          .refine((v) => tracePath(v), 'Use absolute M, L, Q, C and Z path commands.'),
        fill: color.optional(),
        end: color.optional(),
        stroke: color.optional(),
        line: scale.optional(),
      }),
    )
    .min(1)
    .max(500)
    .optional(),
  viewBox: z.tuple([z.number().min(1).max(10000), z.number().min(1).max(10000)]).optional(),
  points: z
    .array(z.tuple([value, value]))
    .max(20000)
    .optional(),
  line: scale.optional(),
  text: z.string().max(180).optional(),
  png: z
    .string()
    .max(4000000)
    .regex(/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/)
    .optional(),
  pivot: z.tuple([value, value]),
})
export const actorSchema = z.object({
  id,
  kind: z.enum(Object.keys(library) as [keyof typeof library, ...(keyof typeof library)[]]),
  name: label,
  pose,
  motion: z.enum(motions),
  intensity: z.number().min(0).max(3),
  speed: z.number().min(0.05).max(8),
  hidden: z.boolean(),
  locked: z.boolean(),
  parent: safeKey.optional(),
  joints: dict(pose),
  parts: z.array(part).max(80).optional(),
  art: art.optional(),
  finishes: dict(
    z.object({ color, texture: z.enum(textures), roughness: mix, detail: z.number().min(0.05).max(15) }),
  ),
  finishHint: z.object({ color: color.optional(), texture: z.enum(textures).optional() }).optional(),
  variant: z.string().max(64).optional(),
})
const lighting = z.object({
  yaw: value,
  elevation: z.number().min(1).max(89),
  energy: z.number().min(0).max(10),
  ambient: z.number().min(0).max(10),
  haze: z.number().min(0).max(10),
  focus: z.number().min(0).max(10),
  tint: color,
})
export const projectData = z.object({
  version: z.literal(1),
  id,
  title: label,
  prompt: z.string().max(4200),
  seed,
  fps,
  ratio,
  set: z.enum(sets),
  look: z.enum(looks),
  light: lighting,
  actors: z.array(actorSchema).min(1).max(90),
  shots: z
    .array(
      z.object({
        id,
        light: lighting.partial().optional(),
        finishes: dict(actorSchema.shape.finishes).optional(),
        look: z.enum(looks).optional(),
        name: label,
        text: z.string().max(1000),
        seconds: z.number().min(0.15).max(180),
        from: camera,
        to: camera,
        ease: z.enum(easings),
        actions: dict(z.enum(motions)),
        hidden: z.array(id).max(90),
        mode: z.enum(['2D', '3D']).optional(),
        speaker: id.optional(),
        voice: voice.optional(),
        label: z.string().max(160).optional(),
      }),
    )
    .min(1)
    .max(100),
  tracks: dict(
    z.array(z.object({ time: z.number().min(0).max(1200), pose, ease: z.enum(easings) })).max(10000),
  ),
  audio: z.object({
    engine,
    voice,
    rate: z.number().min(0.55).max(2),
    gain: mix,
    music: mix,
    effects: mix,
    score: z.enum(scores),
  }),
  captions: z.object({
    enabled: z.boolean(),
    accent: color,
    size: z.number().min(0.45).max(2.1),
    position: z.number().min(0.05).max(0.95),
    mode: z.enum(['Highlight', 'Classic', 'Clean']),
  }),
})
export const projectSchema = projectData
  .transform((a) => a as Project)
  .superRefine((p, ctx) => {
    const bad = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (total(p) > 600.0001) bad('This edit exceeds ten minutes.')
    if (Object.values(p.tracks).reduce((n, x) => n + x.length, 0) > 80000)
      bad('The project exceeds 80,000 keys.')
    if (p.actors.filter((a) => a.kind === 'art').length > 48) bad('At most 48 image layers per project.')
    const map = new Map(p.actors.map((a) => [a.id, a]))
    if (map.size !== p.actors.length || new Set(p.shots.map((s) => s.id)).size !== p.shots.length)
      bad('Duplicate object or shot ID.')
    for (const a of p.actors) {
      if (a.kind === 'art' && !a.art) bad('Missing layer data.')
      if (a.parts?.some((part, i) => part.parent >= i || part.name.includes('/')))
        bad('Part parents must precede their children. Names cannot contain slashes.')
      if (a.art?.tool === 'Vector' && !a.art.paths?.length) bad('A vector layer needs at least one path.')
      if (a.art?.png) {
        const raw = a.art.png.split(',')[1]
        let head = ''
        try {
          head = atob(raw.slice(0, 32))
        } catch {
          bad('Invalid PNG encoding.')
        }
        const u32 = (i: number) =>
          head.charCodeAt(i) * 16777216 +
          head.charCodeAt(i + 1) * 65536 +
          head.charCodeAt(i + 2) * 256 +
          head.charCodeAt(i + 3)
        if (
          head.length !== 24 ||
          head.slice(1, 4) !== 'PNG' ||
          head.slice(12, 16) !== 'IHDR' ||
          u32(16) > 4096 ||
          u32(20) > 4096
        )
          bad('Invalid or oversized PNG. Use an image up to 4096 pixels on a side.')
      }
      if (a.kind === 'custom' && !a.parts?.length) bad('Missing model parts.')
      if (a.parts && new Set(a.parts.map((x) => x.name)).size !== a.parts.length)
        bad('Part names must be unique.')
      const seen = new Set<string>([a.id])
      let parent = a.parent?.split('/')[0]
      while (parent) {
        if (seen.has(parent) || !map.has(parent)) {
          bad('Missing parent or circular attachment.')
          break
        }
        seen.add(parent)
        parent = map.get(parent)?.parent?.split('/')[0]
      }
    }
    for (const track of Object.values(p.tracks))
      if (track.some((k, i) => i && k.time < track[i - 1].time)) bad('Keyframes must be in timeline order.')
  })
export function parseProject(data: unknown) {
  return projectSchema.parse(data)
}
export function parseBrief(data: unknown) {
  return briefSchema.parse(data)
}
export const exportSchema = z.object({
  size: z.union([z.literal(540), z.literal(720), z.literal(1080)]),
  encoder: z.enum(['auto', 'vaapi', 'x264']).optional(),
  cold: z.boolean().optional(),
})
export const taskSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('revise'),
    project: projectSchema,
    index: z.number().int().min(0).max(99),
    prompt: z.string().trim().min(1).max(850),
  }),
  z.object({ kind: z.literal('generate'), brief: briefSchema }),
  z.object({ kind: z.literal('asset'), prompt: z.string().trim().min(1).max(800), seed, model: z.boolean() }),
  z.object({ kind: z.literal('produce'), brief: briefSchema, options: exportSchema }),
  z.object({ kind: z.literal('render'), project: projectSchema, options: exportSchema }),
  z.object({ kind: z.literal('glb'), project: projectSchema }),
  z.object({ kind: z.literal('frames'), project: projectSchema }),
  z.object({ kind: z.literal('audio'), project: projectSchema }),
])
export type Task = z.infer<typeof taskSchema>
