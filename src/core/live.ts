import { z } from 'zod'
import { briefSchema, camera, color, projectSchema } from './validate'
import { operations } from './commands'

export const liveControls = z
  .object({
    mode: z.enum(['Storyboard', 'Advanced']).optional(),
    prompting: z.enum(['New short', 'Edit scene']).optional(),
    promptTarget: z.enum(['Short', 'Object']).optional(),
    brief: briefSchema
      .partial()
      .extend({ prompt: z.string().max(4200).optional() })
      .strict()
      .optional(),
    revisionPrompt: z.string().max(850).optional(),
    objectPrompt: z.string().max(800).optional(),
    onlyScene: z.boolean().optional(),
    model: z.boolean().optional(),
    modal: z
      .enum([
        'Projects',
        'New',
        'Generate',
        'Asset',
        'Export',
        'Settings',
        'Shortcuts',
        'History',
        'Add',
        'About',
        'Agents',
      ])
      .nullable()
      .optional(),
    pane: z
      .enum([
        'Object',
        'Rig',
        'Material',
        'Camera',
        'Scene',
        'Lights',
        'Sound',
        'Captions',
        'Output',
        'Viewport',
      ])
      .optional(),
    panel: z.enum(['Scene', 'Assets']).optional(),
    workspace: z.enum(['Timeline', 'Script']).optional(),
    tool: z
      .enum([
        'Select',
        'Move',
        'Rotate',
        'Scale',
        'Rig',
        'Pan',
        'Orbit',
        'Pen',
        'Rectangle',
        'Ellipse',
        'Triangle',
      ])
      .optional(),
    selected: z.string().max(90).optional(),
    material: z.string().max(90).optional(),
    scene: z.number().int().positive().optional(),
    time: z.number().min(0).max(600).optional(),
    camera: camera.optional(),
    cameraView: z.boolean().optional(),
    frameSelection: z.boolean().optional(),
    recordCamera: z.enum(['from', 'to', 'both']).optional(),
    playback: z.boolean().optional(),
    muted: z.boolean().optional(),
    loop: z.boolean().optional(),
    speed: z.number().min(0.25).max(2).optional(),
    zoom: z.number().min(1).max(10).optional(),
    resolution: z.number().min(0.5).max(2).optional(),
    display: z.union([z.literal(0), z.literal(2), z.literal(3)]).optional(),
    maximize: z.boolean().optional(),
    grid: z.boolean().optional(),
    guides: z.boolean().optional(),
    quick: z.boolean().optional(),
    quality: z.boolean().optional(),
    autoKey: z.boolean().optional(),
    linked: z.boolean().optional(),
    showRig: z.boolean().optional(),
    snapGrid: z.boolean().optional(),
    onlyHere: z.boolean().optional(),
    color: color.optional(),
    penWidth: z.number().min(0.008).max(0.22).optional(),
    fileSize: z.union([z.literal(540), z.literal(720), z.literal(1080)]).optional(),
    encoder: z.enum(['auto', 'vaapi', 'x264']).optional(),
  })
  .strict()
export type LiveOptions = z.infer<typeof liveControls>
export const liveRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('state') }),
  z.object({ action: z.literal('read') }),
  z.object({ action: z.literal('frame') }),
  z.object({
    action: z.literal('watch'),
    exportName: z
      .string()
      .regex(/^[a-z0-9][-a-z0-9]{0,119}$/)
      .optional(),
  }),
  z.object({ action: z.literal('undo') }),
  z.object({ action: z.literal('redo') }),
  z.object({ action: z.literal('save') }),
  z.object({ action: z.literal('controls'), controls: liveControls }),
  z.object({ action: z.literal('apply'), revision: z.string(), operations }),
  z.object({ action: z.literal('replace'), revision: z.string(), project: projectSchema }),
  z.object({ action: z.literal('open'), project: projectSchema }),
])
export type LiveRequest = z.infer<typeof liveRequest>
