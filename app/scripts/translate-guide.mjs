// Translate the in-app user guide (src/guide-content.ts) into src/i18n/guide.<lang>.json: { chapterId: { title, body } }.
// Developer tool using the local Claude CLI. Run: node scripts/translate-guide.mjs en English
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [lang = 'en', langName = 'English'] = process.argv.slice(2)
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
// guide-content.ts is plain data; strip the type annotations so Node can import it
const ts = fs.readFileSync(path.join(ROOT, 'src', 'guide-content.ts'), 'utf8').replace(/^export type[^\n]*\n/m, '').replace(/: Chapter\[\]/, '')
const tmp = path.join(ROOT, 'scripts', '.guide-tmp.mjs'); fs.writeFileSync(tmp, ts)
const { CHAPTERS } = await import(pathToFileURL(tmp).href); fs.rmSync(tmp)
const out = {}
for (const c of CHAPTERS) {
  const prompt = `Translate this chapter of the TRACE app's user guide from Traditional Chinese into ${langName} for beginners. Keep the Markdown (## headings, lists, **bold**), numbers, file names, product names (TRACE, Claude, Codex, PowerPoint, Word, ACE-Step, ComfyUI, VALORANT) and quoted Chinese button labels followed by their ${langName} meaning in brackets, e.g. 「做簡報」 (Make a deck). Return ONLY JSON: {"title":"…","body":"…"}

TITLE: ${c.title}
BODY:
${c.body}`
  const r = spawnSync('claude', ['-p', '--output-format', 'text'], { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 1 << 26, timeout: 600000 })
  try { out[c.id] = JSON.parse(r.stdout.match(/\{[\s\S]*\}/)[0]); console.error('ok', c.id) } catch { console.error('failed', c.id) }
}
fs.writeFileSync(path.join(ROOT, 'src', 'i18n', `guide.${lang}.json`), JSON.stringify(out, null, 1))
