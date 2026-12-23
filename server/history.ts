import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Express } from 'express'
import type { ExportEntry, Report } from '../src/core/types'
import { outputs } from './paths'

export function findExport(name: string): ExportEntry | undefined {
  if (!/^[a-z0-9][-a-z0-9]{0,119}$/.test(name)) return
  try {
    const dir = join(outputs, name)
    const stat = lstatSync(dir)
    if (!stat.isDirectory()) return
    const list = readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && /^[a-z0-9-]+(?:\.blood)?\.(mp4|glb|wav|srt|json)$/.test(d.name))
      .map((d) => d.name)
    const report: Report | undefined = list.includes('report.json')
      ? JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8'))
      : undefined
    const main = list.find((f) => f.endsWith(report ? '.mp4' : '.glb'))
    if (
      !main ||
      (report &&
        ![
          report.seconds,
          report.width,
          report.height,
          report.fps,
          report.frames,
          report.elapsed,
          report.render,
          report.audio,
        ].every(Number.isFinite))
    )
      return
    const legacy = !report?.projectId && list.find((f) => f.endsWith('.blood.json'))
    const project = legacy ? JSON.parse(readFileSync(join(dir, legacy), 'utf8')) : undefined
    const files = [main, ...list.filter((f) => f !== main)].map((filename) => ({
      filename,
      url: '/exports/' + name + '/' + filename,
      size: lstatSync(join(dir, filename)).size,
    }))
    const title = report?.title ?? project?.title
    return {
      name,
      time: stat.mtimeMs,
      files,
      report,
      title: typeof title === 'string' ? title : main,
      projectId: report?.projectId ?? project?.id,
    }
  } catch {
    return
  }
}

export function recentExports() {
  return readdirSync(outputs, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => findExport(d.name))
    .filter((item): item is ExportEntry => !!item)
    .sort((a, b) => b.time - a.time)
}

// A completed film is watchable even on machines without WebGL. No app bundle,
// settings, or agent connection is needed to play or download an export.
function player(item: ExportEntry) {
  const movie = item.files[0],
    r = item.report!
  const title = item.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Blood Studios</title>
<link rel="icon" href="/icon.svg">
<style>
*{box-sizing:border-box}body{font:15px system-ui,sans-serif;background:radial-gradient(ellipse at 50% 30%,#24252b,#101115 74%);margin:0;color:#f5f5f8;min-height:100svh;display:grid;place-items:center}
main{display:grid;justify-items:center;gap:16px;width:min(100%,1200px);padding:20px}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:16px;width:min(100%,790px)}
a{color:#ebebf0;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;gap:9px}
a:hover{filter:brightness(1.14)}header a:last-child,p{font-weight:400;color:#bdbec8;font-size:13px}
video{max-height:calc(100svh - 198px);max-width:100%;height:auto;width:auto;aspect-ratio:${r.width}/${r.height};border-radius:13px;background:#050508;box-shadow:0 12px 38px #05060977;outline:1px solid #ffffff18}
footer{background:#1d1e24;border:1px solid #ffffff12;border-radius:14px;padding:16px 18px}
h1{font-size:19px;margin:0 0 5px;letter-spacing:-.4px;overflow-wrap:anywhere}p{margin:0}
.download{flex:none;border-radius:9px;padding:12px 18px;background:#fa4f41;color:white;font-size:14px}
@media(max-width:560px){main{gap:12px;padding:12px}footer{padding:13px;gap:10px;flex-direction:column;text-align:center}h1{font-size:16px}.download{justify-content:center;width:100%}video{max-height:calc(100svh - 212px)}}
</style></head><body><main>
<header><a href="/"><img src="/icon.svg" alt="" width="29" height="33">Blood Studios</a><a href="/">Open studio ↗</a></header>
<video src="${movie.url}" width="${r.width}" height="${r.height}" controls playsinline preload="auto" aria-label="Play film"></video>
<footer><div><h1>${title}</h1><p>${r.width} × ${r.height} · ${r.fps} fps · ${Math.floor(r.seconds / 60)}:${String(Math.floor(r.seconds % 60)).padStart(2, '0')} · ${(movie.size / 1048576).toFixed(1)} MB</p></div>
<a class="download" href="/download/${item.name}" download="${movie.filename}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Download MP4</a></footer>
</main></body></html>`
}

export function mountHistory(app: Express) {
  app.get('/api/exports', (req, res) => {
    const project = req.query.project
    res.json(
      recentExports()
        .filter((item) => !project || item.projectId === project)
        .slice(0, 60),
    )
  })
  app.get('/api/exports/:name', (req, res) => {
    const entry = findExport(req.params.name)
    if (!entry) return res.status(404).json({ error: 'Export unavailable.' })
    res.json(entry)
  })
  app.get('/watch/:name', (req, res) => {
    const entry = findExport(req.params.name)
    if (!entry?.report) return res.status(404).send('Video export unavailable.')
    res.set(
      'Content-Security-Policy',
      "default-src 'none'; media-src 'self'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'",
    )
    res.type('html').send(player(entry))
  })
  app.get('/download/:name', (req, res) => {
    const entry = findExport(req.params.name)
    if (!entry) return res.status(404).send('Export unavailable.')
    res.download(join(entry.name, entry.files[0].filename), entry.files[0].filename, { root: outputs })
  })
}
