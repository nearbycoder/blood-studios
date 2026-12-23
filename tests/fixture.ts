import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:net'

export function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'blood-test-'))
  const env = { ...process.env, BLOOD_DATA_DIR: join(dir, 'data'), BLOOD_EXPORT_DIR: join(dir, 'exports') }
  return { dir, env, clean: () => rmSync(dir, { recursive: true, force: true }) }
}
export async function fixture() {
  const { dir, env, clean } = temp()
  const socket = createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = (socket.address() as { port: number }).port
  socket.close()
  await once(socket, 'close')
  const base = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: { ...env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stderr.on('data', (s) => process.stderr.write(s))
  const ready = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error('Timed out starting the compiled app. Run npm run build.')),
      15000,
    )
    child.on('close', () => {
      clearTimeout(timeout)
      reject(Error('Studio exited before tests.'))
    })
    child.stdout.on('data', (buf) => {
      if (buf.toString().includes(base)) {
        clearTimeout(timeout)
        resolve()
      }
    })
  })
  try {
    await ready
    const chrome =
      process.env.CHROME_PATH ??
      [
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      ].find(existsSync)
    const browser = await chromium.launch({
      headless: true,
      executablePath: chrome,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader',
        '--use-angle=swiftshader',
      ],
    })
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
      deviceScaleFactor: 1,
    })
    page.setDefaultTimeout(9500)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    page.on('dialog', (dlg) => dlg.dismiss())
    await page.goto(base)
    await page.getByRole('button', { name: 'Storyboard', exact: true }).waitFor()
    await page.waitForFunction(() => {
      const el = document.querySelector<HTMLCanvasElement>('canvas')
      return el && el.width > 360 && el.getContext('webgl2')?.getError() === 0
    })
    mkdirSync('test-results', { recursive: true })
    const snap = async (name: string) =>
      page.screenshot({ path: join('test-results', name + '.png'), animations: 'disabled' })
    const done = async () => {
      await browser.close()
      if (child.exitCode === null) {
        child.kill()
        await once(child, 'close')
      }
      clean()
    }
    return { base, page, browser, errors, dir, env, snap, done }
  } catch (error) {
    child.kill()
    clean()
    throw error
  }
}
