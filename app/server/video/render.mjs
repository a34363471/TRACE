// Draw stage.html frame by frame in a headless Chrome/Edge (render(t) per frame, so every frame is reproducible) and pipe JPEGs into ffmpeg.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { findBrowser } from '../deck/qa.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))

/** Build the page for one video: stage.html with the data inlined (the host image is embedded so the page needs no files). */
export function buildStage(data, hostPng, picFiles = {}) {
  const html = fs.readFileSync(path.join(HERE, 'stage.html'), 'utf8')
  const host = hostPng && fs.existsSync(hostPng) ? 'data:image/png;base64,' + fs.readFileSync(hostPng).toString('base64') : ''
  const pics = Object.fromEntries(Object.entries(picFiles).filter(([, f]) => fs.existsSync(f)).map(([k, f]) => [k, 'data:image/png;base64,' + fs.readFileSync(f).toString('base64')]))
  const json = JSON.stringify({ ...data, host, pics }).replace(/</g, '\\u003c')
  return html.slice(0, html.indexOf('/*DATA*/')) + json + html.slice(html.indexOf('/*END*/') + 7)
}

async function openStage(htmlFile, w, h) {
  const exe = findBrowser()
  if (!exe) throw new Error('這台電腦找不到 Chrome 或 Edge，沒辦法畫影片畫面。')
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'] })
  const page = await browser.newPage()
  await page.setViewport({ width: w, height: h })
  await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 30000 })
  await page.waitForFunction('window.__ready === true', { timeout: 15000 })
  await page.evaluate(() => document.fonts && document.fonts.ready)
  return { browser, page }
}

/** Render single frames (for checking) at the given times. Returns the image paths. */
export async function renderStills(htmlFile, w, h, times, outDir) {
  const { browser, page } = await openStage(htmlFile, w, h)
  try {
    const out = []; out.captions = []
    for (const t of times) {
      await page.evaluate((x) => window.render(x), t)
      const f = path.join(outDir, `still_${t.toFixed(2).padStart(6, '0')}.jpg`)
      await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); out.push(f)
      // is every visible caption / headline fully inside the frame? (measured, for the automatic check)
      const m = await page.evaluate((W, H) => {
        const shown = (e) => e && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.05
        const content = [...document.querySelectorAll('.beat')].filter((b) => b.style.display !== 'none').flatMap((b) => [...b.querySelectorAll('[data-at]')]).filter((e) => shown(e) && e.textContent.trim() && !e.classList.contains('row') && !e.classList.contains('col'))
        const els = [...['cap', 'hl', 'head'].map((id) => document.getElementById(id)).filter((e) => shown(e) && e.textContent.trim()), ...content]
        if (!els.length) return null
        // text boxes must not overflow their own width; every element must sit inside the frame
        return els.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1 && (content.includes(e) || e.scrollWidth <= e.clientWidth + 2) })
      }, w, h).catch(() => null)
      if (m !== null) out.captions.push({ t, inside: m })
    }
    return out
  } finally { await browser.close() }
}

/** Render the whole video. audio = path to a WAV (or null). onProgress(done, total). Stops when shouldStop() returns true. */
export async function renderVideo({ htmlFile, w, h, duration, fps = 30, audio, out, onProgress = () => {}, shouldStop = () => false }) {
  const { browser, page } = await openStage(htmlFile, w, h)
  const N = Math.round(duration * fps)
  const args = ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-']
  if (audio) args.push('-i', audio)
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium')
  if (audio) args.push('-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.75:level=false', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest')
  args.push('-movflags', '+faststart', out)
  const ff = spawn('ffmpeg', args, { windowsHide: true })
  let ffErr = ''; ff.stderr.on('data', (d) => (ffErr += d))
  const done = new Promise((ok) => ff.on('close', (code) => ok(code)))
  ff.on('error', () => {})
  try {
    for (let f = 0; f < N; f++) {
      if (shouldStop()) throw new Error('已停止。')
      await page.evaluate((x) => window.render(x), f / fps)
      const img = await page.screenshot({ type: 'jpeg', quality: 90, optimizeForSpeed: true })
      if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r))
      if (f % 15 === 0) onProgress(f, N)
    }
  } finally {
    ff.stdin.end(); await browser.close()
  }
  const code = await done
  if (code !== 0) throw new Error('ffmpeg 合成影片失敗：' + ffErr.trim().slice(-300))
  onProgress(N, N)
  return { frames: N }
}
