import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import test from 'node:test'
import { orchard } from '../src/core/sample'
import { packGlb } from '../server/glb'

const validator = createRequire(import.meta.url)('gltf-validator')
test('the sample exports an animated, skinned GLB with valid accessors and artwork', async () => {
  const buffer = await packGlb(orchard())
  const results = await validator.validateBytes(new Uint8Array(buffer), { maxIssues: 8 })
  assert.equal(results.issues.numErrors, 0, JSON.stringify(results.issues))
  assert.equal(results.issues.numWarnings, 0, JSON.stringify(results.issues))
  const data = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)).toString())
  assert.equal(buffer.readUInt32LE(8), buffer.length)
  assert.ok(data.skins[0].joints.length > 100)
  assert.ok(data.images.length >= 3)
  assert.ok(data.animations[0].channels.length > 10)
  const hand = data.nodes.find((n: { name: string }) => n.name === 'silas/Hand.R')
  assert.ok(hand.children.some((id: number) => data.nodes[id].name === 'Hatchet'))
})
