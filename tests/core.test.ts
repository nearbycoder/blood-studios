import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3, Matrix4, Euler, Quaternion } from 'three'
import { loadBlood, Rig } from '../src/core/engine'
import {
  actor,
  project,
  poses,
  cam,
  total,
  locate,
  shotStart,
  library,
  type Kind,
  type Pose,
  snap,
} from '../src/core/types'
import { orchard } from '../src/core/sample'
import { nightMail } from '../src/core/night-mail'
import { tracePath } from '../src/core/paths'
import { parseProject, taskSchema } from '../src/core/validate'
import { compile } from '../src/graphics/scene'
import { putKey, cloneActor, removeActor, splitShot, canAttach, arrange, activeSet } from '../src/core/edit'
import { applyOps, blueprint, fromBlueprint, operations, readPath } from '../src/core/commands'
import { checked } from '../server/check'
import { proceduralModel } from '../server/assemble'
import { defaultBrief } from '../src/core/director'
import { buildFilm, type Plan } from '../server/staging'
import { resolveCast, stockActor, settingFor, nextSetting, onScreenChange } from '../server/cast'
import { cameraFor } from '../src/graphics/render'
import { stride } from '../src/graphics/builder'
import { revise } from '../server/revise'
import { scriptLines, alignShots } from '../server/director'
import { audioKey, chooseVoice, groups, cueAt, textTrack } from '../src/core/sound'
import { dimensions } from '../server/export'
import { newLayer } from '../src/graphics/art'

await loadBlood(readFileSync('public/engine.wasm'))
const near = (n: number, expected: number, tol = 1e-4) =>
  assert.ok(Math.abs(n - expected) < tol, n + ' differs from ' + expected)
test('absolute vector paths consume every command and reject incomplete coordinates', () => {
  assert.equal(tracePath('M 0,1 3 2 L -3.2 .1 Q 1 2 3 4 C 5 6 7 8 9 10 Z M0 0L9 9'), true)
  for (const d of [
    '',
    'M',
    'Q1 2 3 4',
    'M 0 0 L 4',
    'M0 . 0',
    'M0 0,',
    'M0 0 Z 1 2',
    'M 0 0 A 5 5',
    'M0 0 L100001 1',
    'M0 0 <path/>',
  ])
    assert.equal(tracePath(d), false, d)
})
test('Night Mail has editable vector artwork, hierarchy, eyelids and an independent envelope hinge', () => {
  const { project: p, scene } = checked(nightMail())
  assert.equal(total(p), 23)
  assert.ok(p.shots.every((s) => s.mode === '2D'))
  assert.equal(p.actors.length, 24)
  assert.ok(p.actors.every((a) => a.art?.tool === 'Vector' && a.art.paths?.length))
  const flap = p.actors.find((a) => a.id === 'flap')!
  assert.equal(flap.parent, 'letter')
  assert.deepEqual(flap.art!.pivot, [0.5, 0])
  assert.ok(p.tracks.eyes.some((key) => key.pose[7] < 0.05))
  const rig = new Rig(scene.joints, p)
  const sample = (t: number) => {
    rig.sample(t)
    const offset = (scene.lookup.get('flap')! + 1) * 16
    return Math.hypot(...rig.world.slice(offset + 4, offset + 7))
  }
  assert.ok(sample(12) > 0.5)
  assert.equal(sample(18), 0)
  const edited = applyOps(p, [{ op: 'set', path: '/actors/@flap/art/paths/0/fill', value: '#169ce3' }])
  assert.notEqual(flap.art!.paths![0].fill, '#169ce3')
  assert.equal(readPath(edited, '/actors/@flap/art/paths/0/fill'), '#169ce3')
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/actors/@flap/art/paths/0/d', value: 'M100' }]))
})
test('Blood composes local transforms after their parents, in ZYX order', () => {
  const p = project('Attachment')
  const root = actor('cube', 'Root', poses(-1, 0.5, 3, 15, 32, -57, 1.7, 0.81, 0.6), 'Still', 'a')
  const child = actor('sphere', 'Child', poses(0.7, 0.4, -0.5, 5, 45, 0, 0.4), 'Still', 'b')
  child.parent = root.id
  p.actors = [child, root]
  const scene = compile(p),
    rig = new Rig(scene.joints, p)
  rig.sample(0)
  const matrix = (v: Pose) =>
    new Matrix4().compose(
      new Vector3(...v.slice(0, 3)),
      new Quaternion().setFromEuler(
        new Euler(...(v.slice(3, 6).map((x) => (x * Math.PI) / 180) as [number, number, number]), 'ZYX'),
      ),
      new Vector3(...v.slice(6, 9)),
    )
  const result = matrix(root.pose).multiply(matrix(child.pose))
  const n = scene.lookup.get('b')!
  result.elements.forEach((v, i) => near(rig.world[(n + 1) * 16 + i], v))
  assert.equal(canAttach(p, 'a', 'b'), false)
  p.shots[0].hidden = ['a']
  rig.update(p)
  rig.sample(1)
  for (let i = 0; i < 12; i++) near(rig.world[(n + 1) * 16 + i], 0)
})
test('Blood interpolates curves with endpoint clamping and camera easing', () => {
  const p = project('Keys')
  p.actors = [actor('cube', 'Cube', poses(), 'Still', 'box')]
  p.shots[0].seconds = 8
  p.shots[0].from = cam(0)
  p.shots[0].to = cam(8)
  putKey(p, 'box', 4, poses(8), 'Hold')
  putKey(p, 'box', 2, poses(0))
  putKey(p, 'box', 6, poses(3))
  const scene = compile(p),
    rig = new Rig(scene.joints, p)
  for (const [t, expected] of [
    [0, 0],
    [2, 0],
    [2.5, 1.25],
    [3, 4],
    [5.99, 8],
    [6, 3],
    [8, 3],
  ]) {
    rig.sample(t)
    near(rig.position(0)[0], expected)
    near(rig.keyPose(0, t)[0], expected)
  }
  near(rig.sample(2)[0], 1.25)
  for (let i = 0; i < 1000; i++) putKey(p, 'box', i / 24, poses(i / 24))
  rig.update(p)
  rig.sample(1)
  near(rig.position(0)[0], 1)
})
test('sample lasts exactly 90 or 120 seconds with synchronized action and a separate explanatory sequence', () => {
  for (const length of [90, 120]) {
    const p = parseProject(orchard(length))
    assert.equal(total(p), length)
    assert.equal(p.actors.find((a) => a.id === 'silas')?.kind, 'keeper')
    assert.equal(p.actors.find((a) => a.id === 'axe')?.parent, 'silas/Hand.R')
    assert.equal(p.shots.filter((s) => s.mode === '2D').length, 4)
    const { scene } = checked(p)
    const rig = new Rig(scene.joints, p),
      arm = scene.lookup.get('silas/Hand.R')!
    const cut = shotStart(p, 4)
    assert.equal(locate(p, cut).index, 4)
    rig.sample(cut + 0.7)
    const a = rig.position(arm)
    rig.sample(cut + 1.221)
    const b = rig.position(arm)
    assert.ok(a[1] > b[1] + 0.15)
    assert.equal(locate(p, length).index, 14)
    assert.equal(locate(p, length).u, 1)
  }
})
test('wave and explain use a free hand and respect visibility at the cut', () => {
  const p = orchard()
  p.shots[0].actions.silas = 'Wave'
  p.shots[1].actions.silas = 'Explain'
  p.shots[1].hidden.push('axe')
  p.shots[2].actions.silas = 'Wave'
  const prop = actor('apple')
  prop.parent = 'silas/Hand.L'
  p.actors.push(prop)
  p.shots[0].hidden.push(prop.id)
  const scene = compile(p),
    rig = new Rig(scene.joints, p)
  const angle = (side: string) => rig.local[scene.lookup.get('silas/Shoulder.' + side)! * 9 + 5]
  rig.sample(1)
  assert.ok(angle('L') < -90 && angle('R') < 55)
  rig.sample(shotStart(p, 1))
  assert.ok(angle('L') > -20 && angle('R') > 135)
  rig.sample(shotStart(p, 2))
  assert.ok(angle('L') > -20 && angle('R') < 55)
})
test('custom rigs place moving limbs on a fixed hierarchy and apply root motion once', () => {
  const p = project('A sea creature', 'Ocean')
  const a = proceduralModel('A turquoise octopus')!
  p.actors = [a]
  const { scene } = checked(p),
    rig = new Rig(scene.joints, p)
  assert.equal(a.parts?.filter((x) => x.behavior === 'Bend').length, 32)
  const mantle = scene.lookup.get(a.id + '/Mantle')!
  const foot = scene.lookup.get(a.id + '/Arm 1 · 4')!
  const child = scene.lookup.get(a.id + '/Arm 1 · 4 · shape')!
  rig.sample(0.75)
  near(rig.local[mantle * 9 + 1], 0.88)
  assert.equal(scene.joints[child].parent, foot)
  const old = rig.local[foot * 9 + 5]
  rig.sample(1.15)
  assert.notEqual(rig.local[foot * 9 + 5], old)
  a.motion = 'Hover'
  rig.update(p)
  rig.sample(16)
  assert.ok(Math.abs(rig.local[4]) <= 7)
  a.intensity = 0
  rig.update(p)
  rig.sample(16)
  near(rig.local[4], 0)
  assert.ok(rig.world.every(Number.isFinite))
})
test('all stock assets have compilable geometry and unique rig joint names', () => {
  const p = project('Library')
  for (const k of Object.keys(library) as Kind[]) {
    if (['art', 'custom', 'world'].includes(k)) continue
    p.actors = [actor(k)]
    const scene = compile(p)
    assert.ok(scene.indexData.length > 5, k)
    assert.equal(scene.lookup.size, scene.joints.length, k)
    const rig = new Rig(scene.joints, p)
    rig.sample(1.2)
    assert.ok(rig.world.every(Number.isFinite))
  }
})
test('edits, retiming and undo sources stay distinct', () => {
  const source = orchard(),
    old = JSON.stringify(source)
  const p = applyOps(
    source,
    operations.parse([
      { op: 'set', path: '/shots/@s1/text', value: 'A different line.' },
      { op: 'merge', path: '/audio', value: { music: 0.12 } },
      { op: 'motion', scene: 1, id: 'silas', motion: 'Wave' },
      { op: 'key', target: 'silas/Head', time: 1, pose: poses(0, 0.96, 0, 0, -12) },
      { op: 'duration', scene: 1, seconds: 12 },
    ]),
  )
  assert.equal(JSON.stringify(source), old)
  assert.equal(p.shots[0].actions.silas, 'Wave')
  assert.equal(readPath(p, '/shots/@s1/text'), 'A different line.')
  assert.equal(p.audio.music, 0.12)
  assert.equal(p.shots[0].seconds, 12)
  const key = readPath(p, '/tracks/silas~1Head/0/time')
  assert.equal(key, snap(12 / source.shots[0].seconds, p.fps))
  const id = cloneActor(p, 'silas')!
  assert.equal(p.shots[0].actions[id], 'Wave')
  assert.ok(p.tracks[id + '/Head'].length)
  removeActor(p, id)
  assert.equal(p.tracks[id], undefined)
  const before = total(p)
  assert.equal(splitShot(p, 3, cam()), true)
  assert.equal(total(p), before)
  const order = [...p.shots]
  order.splice(1, 0, order.pop()!)
  arrange(p, order)
  assert.ok(p.tracks.silas.every((k, i, a) => !i || k.time > a[i - 1].time))
  checked(p)
})
test('rejects unknown IDs, cyclic rigs, invalid pose data and unsafe paths', () => {
  const p = orchard()
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/actors/@silas/parent', value: 'axe' }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/actors/0/pose/6', value: -1 }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/actors/0/ghost', value: 3 }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/title/value', value: 'test' }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/__proto__/x', value: 1 }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/actors/@missing', value: {} }]))
  assert.throws(() => checked(applyOps(p, [{ op: 'attach', id: 'axe', parent: 'silas/Other' }])))
  assert.throws(() => applyOps(p, [{ op: 'duration', scene: 150, seconds: 4 }]))
  assert.throws(() => applyOps(p, [{ op: 'set', path: '/version', value: 0 }]))
  assert.throws(() => parseProject({ ...p, actors: [p.actors[0], p.actors[0]] }))
  const img = newLayer('Image', '#ffffff')
  img.art!.png = 'data:image/png;base64,AAAA'
  assert.throws(() => parseProject({ ...p, actors: [img] }))
})
test('agent storyboard accepts nested parts, 2D art, object keys and per-scene visibility', () => {
  const p = fromBlueprint(
    blueprint.parse({
      title: 'Simple rig',
      engine: 'silent',
      cast: [
        {
          id: 'lamp',
          kind: 'custom',
          parts: [
            {
              name: 'Stand',
              parent: -1,
              shape: 'cylinder',
              pose: poses(0, 0.5, 0, 0, 0, 0, 0.1, 1, 0.1),
              color: '#228811',
              texture: 'Metal',
              behavior: 'Rigid',
            },
            {
              name: 'Shade',
              parent: 0,
              shape: 'cone',
              pose: poses(0, 0.51, 0, 0, 0, 0, 0.42, 0.4, 0.45),
              color: '#ffaa55',
              texture: 'Felt',
              behavior: 'Sway',
            },
          ],
        },
        { kind: 'art', id: 'label', position: [0, 2, 0], art: newLayer('Text', '#221e1e').art },
      ],
      scenes: [
        { name: 'A', seconds: 4, visible: ['lamp'] },
        { name: 'B', mode: '2D', seconds: 8 },
      ],
      keys: [{ target: 'lamp/Shade', pose: poses(0, 0.51, 0, 0, 20), time: 2 }],
    }),
  )
  assert.ok(p.shots[0].hidden.includes('label'))
  const { scene } = checked(p)
  assert.equal(scene.joints[scene.lookup.get('lamp/Shade')!].parent, scene.lookup.get('lamp/Stand'))
  const changed = applyOps(p, [{ op: 'add_scene', after: 1, scene: { name: 'New' } }])
  assert.equal(total(changed), 18)
  assert.equal(changed.shots[1].name, 'New')
})
test('natural language changes apply to one scene', () => {
  const p = orchard()
  const { project: q } = revise(
    p,
    0,
    'Make Silas wave in a 2D shot in the forest, a slow camera push, a blue waistcoat and warm lighting for 7 seconds.',
    undefined,
    false,
  )
  const s = q.shots[0]
  assert.equal(s.mode, '2D')
  assert.equal(s.actions.silas, 'Wave')
  assert.ok(s.to[5] < s.from[5])
  assert.equal(s.seconds, 7)
  assert.equal(activeSet(q, s), 'Forest')
  assert.equal(activeSet(q, q.shots[1]), 'Orchard')
  assert.equal(s.finishes?.silas.Waistcoat.color, '#367ae0')
  assert.equal(q.shots[1].finishes, undefined)
  assert.equal(q.shots[1].light, undefined)
  checked(q)
})
test('director grounds recurring subjects and avoids literalizing mid-flight as an airplane', () => {
  const b = { ...defaultBrief, prompt: 'A robot and honeybee on the Moon', seconds: 90 }
  const subjects = resolveCast(b, ['robot|robot', 'honeybee|bee', 'moon|moon', 'airplane|plane'], b.prompt)
  assert.deepEqual(
    subjects.map((a) => a.kind),
    ['robot', 'bee'],
  )
  const plan: Plan = {
    title: 'Moon',
    set: settingFor(b.prompt),
    score: 'Orbit',
    voice: 'amelia',
    cast: subjects.map(stockActor),
    beats: alignShots(
      [
        { focus: 0, partner: 0, action: 'Launch', lens: 'wide', text: 'The honeybee stopped in mid-flight.' },
        { focus: 0, partner: 1, action: 'Nod', lens: 'wide', text: 'The robot watched her.' },
      ],
      subjects,
    ),
  }
  assert.equal(plan.beats[0].focus, 1)
  const p = buildFilm(b, plan)
  assert.equal(p.set, 'Moon')
  assert.equal(total(p), 90)
  assert.deepEqual(p.actors.map((a) => a.kind).sort(), ['bee', 'robot', 'world'])
  assert.equal(p.shots[0].hidden.length, 0)
  for (const [i, a] of plan.cast.entries()) {
    const keys = p.tracks[a.id]
    assert.equal(keys.length, 4)
    assert.ok(keys.every((k) => Math.sign(k.pose[0]) === (i === 0 ? -1 : 1)))
    assert.ok(keys.every((k) => k.pose[6] === keys[0].pose[6]))
  }
  checked(p)
})
test('separate named models retain requested materials and off-catalog subjects', () => {
  const prompt = 'A red felt robot and a blue metal robot find an origami crane in a library.'
  const cast = resolveCast(
    { ...defaultBrief, prompt },
    [
      'red felt robot|robot',
      'blue metal robot|robot',
      'origami crane|bird',
      'library|book',
      'treasure chest|chest',
    ],
    prompt,
  )
  assert.deepEqual(
    cast.map((a) => a.kind),
    ['robot', 'robot', 'custom'],
  )
  const [red, blue] = cast.slice(0, 2).map(stockActor)
  assert.deepEqual(red.finishHint, { color: '#d54330', texture: 'Felt' })
  assert.deepEqual(blue.finishHint, { color: '#367ae0', texture: 'Metal' })
  assert.notEqual(red.id, blue.id)
  assert.equal(settingFor(prompt), 'Library')
})
test('moving wings remain inside a portrait close-up in both camera projections', () => {
  for (const medium of ['2D', '3D'] as const) {
    const a = stockActor({ kind: 'butterfly', label: 'Golden butterfly', appearance: 'golden' })
    const p = buildFilm(
      { ...defaultBrief, medium, seconds: 6 },
      {
        title: 'In flight',
        set: 'Sunset',
        score: 'Wonder',
        voice: 'auto',
        cast: [a],
        beats: [{ focus: 0, action: 'Float', lens: 'close', text: 'The butterfly flies.' }],
      },
    )
    const { scene } = checked(p)
    const rig = new Rig(scene.joints, p)
    const vertices = scene.vertexData
    const wing = scene.lookup.get(a.id + '/Wing 1')!
    const other = scene.lookup.get(a.id + '/Wing -1')!
    const cloud = new Vector3()
    let widest = 0,
      highest = 0,
      sweep = 0
    const indices: number[] = []
    for (let k = 0; k < vertices.length; k += stride)
      if (scene.joints[vertices[k + 6] - 1].owner === a.id) indices.push(k)
    for (let f = 0; f < 144; f += 4) {
      const c = rig.sample(f / 24)
      const camera = cameraFor(c, 9 / 16, medium === '2D')
      near(rig.local[wing * 9 + 4], -rig.local[other * 9 + 4])
      sweep = Math.max(sweep, rig.local[wing * 9 + 4])
      const world = scene.joints.map((_, i) => new Matrix4().fromArray(rig.world, (i + 1) * 16))
      for (const k of indices) {
        cloud
          .fromArray(vertices, k)
          .applyMatrix4(world[vertices[k + 6] - 1])
          .project(camera)
        widest = Math.max(widest, Math.abs(cloud.x))
        highest = Math.max(highest, Math.abs(cloud.y))
      }
    }
    assert.ok(sweep > 48, 'the wing should open and fold')
    assert.ok(widest > 0.62 && widest < 0.99, medium + ' horizontal extrema ' + widest)
    assert.ok(highest < 0.98, medium + ' vertical extrema ' + highest)
  }
})
test('narrated reveals add a rig only at the relevant cut and animate both sides of a change', () => {
  assert.equal(onScreenChange('The fox did not find the lost coin.', 'Forest'), undefined)
  assert.equal(onScreenChange('He held his breath beside the tree.', 'Forest'), undefined)
  assert.equal(onScreenChange('She found a silver coin near the well.', 'Forest')?.kind, 'coin')
  const brief = { ...defaultBrief, prompt: 'A mint green robot walks across the meadow.', seconds: 12 }
  const cast = resolveCast(brief, ['mint green robot|robot'], brief.prompt)
  const beats = alignShots(
    [
      { focus: 0, action: 'Walk', lens: 'wide', text: 'A robot walks across the meadow.' },
      { focus: 0, action: 'Pop in', lens: 'close', text: 'Then the robot turns into a golden flower.' },
    ],
    cast,
    'Field',
  )
  assert.equal(cast.length, 2)
  const p = buildFilm(brief, {
    title: 'In bloom',
    set: 'Field',
    score: 'Meadow',
    voice: 'amelia',
    cast: cast.map(stockActor),
    beats,
  })
  const [robot, flower] = p.actors
  assert.equal(robot.finishHint?.color, '#76dcb7')
  assert.equal(flower.kind, 'flower')
  assert.ok(p.shots[0].hidden.includes(flower.id))
  assert.ok(!p.shots[1].hidden.includes(flower.id))
  const { scene } = checked(p)
  const rig = new Rig(scene.joints, p)
  const width = (id: string, t: number) => rig.keyPose(scene.lookup.get(id)!, t)[6]
  assert.ok(width(robot.id, 7) > 0.2 && width(flower.id, 7) < 0.001)
  assert.ok(width(robot.id, 11.99) < 0.001 && width(flower.id, 11.99) > 0.2)
  assert.ok(p.tracks[flower.id].every((k) => k.time * brief.fps === Math.round(k.time * brief.fps)))
})
test('movement between places and size adjectives carry through the shot list', () => {
  const blue = stockActor({ label: 'Blue robot', kind: 'robot', appearance: 'blue' })
  const gold = stockActor({ label: 'Tiny gold robot', kind: 'robot', appearance: 'gold' })
  const p = buildFilm(
    { ...defaultBrief, seconds: 24, prompt: 'A trip to space' },
    {
      title: 'A trip',
      set: 'City',
      score: 'Orbit',
      voice: 'auto',
      cast: [blue, gold],
      beats: [
        { focus: 0, partner: 1, action: 'Idle', lens: 'wide', text: 'They looked at the stars.' },
        { focus: 1, partner: 0, action: 'Wave', lens: 'pull', text: 'They drifted into Earth’s orbit.' },
        { focus: 0, action: 'Nod', lens: 'close', text: 'They could see the Moon.' },
        { focus: 0, action: 'Walk', lens: 'wide', text: 'Back in the city, they waved.' },
      ],
    },
  )
  assert.deepEqual(
    p.shots.map((s) => activeSet(p, s)),
    ['City', 'Space', 'Space', 'City'],
  )
  assert.ok(p.tracks[gold.id][0].pose[6] < p.tracks[blue.id][0].pose[6] * 0.8)
  assert.equal(nextSetting('They looked at the stars.', 'Forest'), 'Forest')
  checked(p)
})
test('verbatim speech order, voice compatibility, cue times, and dimensions', () => {
  const input = 'One step.\nTwo steps.\nWe reach the door.'
  assert.equal(scriptLines(input, 2, true).join(' '), input.replaceAll('\n', ' '))
  const p = orchard(),
    key = audioKey(p)
  p.actors[0].pose[0] -= 1
  assert.equal(audioKey(p), key)
  p.shots[0].text += ' More.'
  assert.notEqual(audioKey(p), key)
  assert.equal(chooseVoice(p, 'neutts', 'am_puck'), 'oscar')
  assert.equal(chooseVoice(p, 'kokoro', 'oscar'), 'bm_daniel')
  const cues = groups([
    { text: 'Hi,', start: 0, end: 0.5 },
    { text: 'there!', start: 0.5, end: 1.15 },
  ])
  assert.equal(cueAt(cues, 0.5).cue?.words[0].text, 'there!')
  assert.ok(textTrack(cues).includes('00:00:00,500'))
  assert.deepEqual(dimensions(p, 1080), [1080, 1920])
  p.ratio = '16:9'
  assert.deepEqual(dimensions(p, 720), [1280, 720])
  assert.ok(taskSchema.safeParse({ kind: 'glb', project: p }).success)
})

test('downloadable projects match their built-in scenes and the example agent brief is valid', () => {
  for (const p of [orchard(), nightMail()]) {
    const input = JSON.parse(
      readFileSync('examples/' + p.title.toLowerCase().replaceAll(' ', '-') + '.blood.json', 'utf8'),
    )
    assert.deepEqual(input, JSON.parse(JSON.stringify(checked(p).project)))
  }
  const data = blueprint.parse(JSON.parse(readFileSync('examples/agent-storyboard.json', 'utf8')))
  const { project: p } = checked(fromBlueprint(data))
  assert.equal(total(p), 8)
  assert.equal(p.tracks.spark.length, 5)
})
