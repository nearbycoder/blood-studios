import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { fixture } from './fixture'
const f = await fixture()
const { page: p, snap, errors } = f
const button = (name: string) => p.getByRole('button', { name, exact: true })
const label = (name: string) => p.getByLabel(name, { exact: true })
const pick = async (name: string, value: string) => {
  await label(name).selectOption(value)
}
const click = async (name: string) => button(name).click()
const type = async (name: string, value: string) => {
  const field = label(name)
  await field.focus()
  await field.fill(value)
  await field.press('Enter')
}
const checkLayout = async (name: string) => {
  const visible = await p.evaluate(() =>
    [
      ...document.querySelectorAll(
        '.viewport, .header, .scene-deck, .director-sidebar, .timeline, .workbench',
      ),
    ]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        return b.left < -0.2 || b.right > innerWidth + 0.2 || b.width < 10 || b.height < 10
      })
      .map((el) => el.className),
  )
  assert.deepEqual(visible, [], name + ' viewport overflow')
}
try {
  await p.waitForFunction(
    () => !!document.querySelector('.voice-play:not(:disabled)') || !!document.querySelector('.voice-error'),
    null,
    { timeout: 30000 },
  )
  await snap('storyboard')
  assert.equal(await p.locator('.scene-card').count(), 15)
  assert.equal(
    await p
      .locator('.stage-time')
      .innerText()
      .then((v) => v.replace(/\s/g, '')),
    '00:00/01:30',
  )
  assert.ok((await label('Scene narration').inputValue()).includes('George Washington'))
  await click('Scene 8 The cherry tree')
  assert.ok((await label('Scene narration').inputValue()).includes('cherry'))
  await click('Scene 1 The orchard')
  await click('Edit scene')
  await label('Director prompt').fill('Make Silas wave in a blue waistcoat in 2D with warm lighting.')
  await click('Update scene')
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 15000 })
  await snap('scene-edit')
  await click('Advanced')
  assert.equal(await button('2D').getAttribute('aria-pressed'), 'true')
  assert.equal(await label('Motion for this shot').inputValue(), 'Wave')
  await click('Undo (Ctrl Z)')
  assert.equal(await button('3D').getAttribute('aria-pressed'), 'true')
  await p.waitForTimeout(450)
  await snap('advanced')
  await click('Rig')
  await pick('Selected joint', 'silas/Head')
  await click('Auto key')
  await p.locator('.ruler').click({ position: { x: 27, y: 12 } })
  await type('Rotation Y', '27')
  assert.match(await label('Rotation Y').inputValue(), /^27/)
  assert.ok((await p.locator('.key-point').count()) >= 2)
  await snap('rig')
  await click('Material')
  await pick('Material slot', 'Waistcoat')
  await pick('Texture', 'Stripes')
  await click('Camera controls')
  await click('Set start')
  await click('Viewport controls')
  await label('Camera safe areas').click()
  await label('Camera safe areas').click()
  await click('Lights controls')
  await label('Lights only for this shot').click()
  await type('Light height value', '31')
  await click('Sound controls')
  await pick('Speech model', 'silent')
  await click('Script')
  await label('Narration text').fill('A new first line in the orchard.')
  await click('Next')
  await click('Previous')
  assert.match(await label('Narration text').inputValue(), /^A new first line/)
  await click('Timeline')
  await click('Go to start')
  await click('Play')
  await p.waitForTimeout(620)
  await click('Pause')
  assert.doesNotMatch(await p.locator('.timecode').innerText(), /^00:00:00/)
  await click('Edit scene')
  await click('Assets')
  await p.getByTitle('Add Robot', { exact: true }).click()
  assert.equal(await label('Object name').inputValue(), 'Robot')
  await click('2D')
  await click('Pen (P)')
  const viewport = await label('Interactive stage').boundingBox()
  assert.ok(viewport)
  const x = viewport.x + viewport.width * 0.38,
    y = viewport.y + viewport.height * 0.5
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 60, y - 35, { steps: 8 })
  await p.mouse.move(x + 87, y + 27, { steps: 8 })
  await p.mouse.up()
  assert.equal(await label('Object name').inputValue(), 'Stroke 1')
  await click('Select (V)')
  await click('Scene')
  await click('Storyboard')
  await p.locator('.project-switch').click()
  await type('Current title', 'Studio workflow test')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(700)
  await p.reload()
  await p.getByText('Studio workflow test', { exact: true }).waitFor()
  await click('File menu')
  await click('New project')
  await p.getByText('Blank 2D scene', { exact: true }).click()
  await click('Add vector')
  await label('Path commands').fill('M3 0 L')
  await label('Path commands').blur()
  assert.match(await label('Path commands').inputValue(), /^M50/)
  await label('Path commands').fill('M30 15 Q50 0 70 15 L50 70 Z')
  await label('Path commands').blur()
  await click('Add path')
  assert.equal(await label('Vector path').inputValue(), '1')
  await click('Remove')
  assert.equal(await label('Path commands').inputValue(), 'M30 15 Q50 0 70 15 L50 70 Z')
  await p.getByTitle('Add Robot', { exact: true }).click()
  await click('Output controls')
  await pick('Resolution', '540')
  await click('Export MP4')
  await p.getByText('Video ready', { exact: true }).waitFor({ timeout: 80000 })
  const info = await p.locator('video').evaluate(async (v: HTMLVideoElement) => {
    v.muted = true
    await v.play()
    return [v.videoWidth, v.videoHeight, v.duration]
  })
  assert.deepEqual(info, [540, 960, 6])
  await snap('export')
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('link', { name: 'Download MP4' }).click(),
  ])
  assert.ok(download.suggestedFilename().endsWith('.mp4'))
  assert.equal(await download.failure(), null)
  assert.ok(statSync(await download.path()).size > 10000)
  await click('Done')
  await click('Watch latest MP4')
  const path = await p.getByRole('link', { name: 'Open video player' }).getAttribute('href')
  assert.ok(path?.startsWith('/watch/'))
  const player = await f.browser.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
  await player.goto(f.base + path)
  const movie = await player.locator('video').evaluate(async (v: HTMLVideoElement) => {
    v.muted = true
    await v.play()
    v.currentTime = 4
    return [v.videoWidth, v.videoHeight, v.duration]
  })
  assert.deepEqual(movie, [540, 960, 6])
  const [saved] = await Promise.all([
    player.waitForEvent('download'),
    player.getByRole('link', { name: 'Download MP4' }).click(),
  ])
  assert.deepEqual(readFileSync(await saved.path()), readFileSync(await download.path()))
  await player.close()
  await click('History')
  await p.locator('.export-history-item .large-item').first().click()
  await click('Done')
  await click('Storyboard')
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [360, 740],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(200)
    await checkLayout('storyboard ' + width)
    if (width === 390) await snap('phone')
    await click('Advanced')
    await checkLayout('advanced ' + width)
    await click('Storyboard')
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  await click('File menu')
  await click('New project')
  await p.getByText('Night Mail', { exact: true }).click()
  await p.locator('.scene-card').nth(3).waitFor()
  assert.equal(await p.locator('.scene-card').count(), 4)
  assert.match(await label('Scene narration').inputValue(), /Nori/)
  await p.waitForFunction(
    () =>
      document.querySelectorAll('.scene-card img').length === 4 &&
      [...document.querySelectorAll<HTMLImageElement>('.scene-card img')].every(
        (img) => img.naturalWidth > 0,
      ),
  )
  assert.ok((await p.locator('.cast-avatars svg path[d^="M"]').count()) > 5)
  await p.waitForTimeout(550)
  await snap('night-mail')
  assert.deepEqual(errors, [])
  console.log(
    'Verified prompt revisions, editor controls, rig keying, playback, drawing, persistence, MP4 download, six responsive layouts.',
  )
} catch (err) {
  await snap('workflow-error')
  console.error('Last view:', (await p.locator('body').innerText()).slice(-550))
  console.error(errors)
  throw err
} finally {
  await f.done()
}
