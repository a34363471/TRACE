// Build src/i18n/<lang>.json from the strings found by extract-ui-strings.mjs, using the local Claude CLI (developer tool,
// not part of the app; it spends the developer's own quota). Existing translations are kept; only missing ones are asked for.
// Run: node scripts/translate-ui.mjs en "English"     (later: node scripts/translate-ui.mjs ja "Japanese")
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [lang = 'en', langName = 'English'] = process.argv.slice(2)
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const strings = JSON.parse(spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'extract-ui-strings.mjs')], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout)
const file = path.join(ROOT, 'src', 'i18n', `${lang}.json`)
fs.mkdirSync(path.dirname(file), { recursive: true })
const dict = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
const todo = strings.filter((s) => !(s in dict))
console.error(`${strings.length} strings, ${todo.length} to translate into ${langName}`)
for (let i = 0; i < todo.length; i += 120) {
  const batch = todo.slice(i, i + 120)
  const prompt = `You translate the interface of TRACE, a cute desktop creative-studio app, from Traditional Chinese into ${langName}.
Rules: short, friendly, natural UI ${langName}; keep {n} placeholders exactly (same count and order); keep emoji, product names (TRACE, Claude, Codex, PowerPoint, Word, ACE-Step, ComfyUI), file names and code as they are; keep surrounding punctuation style natural for ${langName}; never add explanations.
Return ONLY a JSON object mapping each source string to its translation.

${JSON.stringify(batch, null, 0)}`
  const r = spawnSync('claude', ['-p', '--output-format', 'text'], { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 1 << 26, timeout: 600000 })
  const m = (r.stdout || '').match(/\{[\s\S]*\}/)
  let got = {}; try { got = JSON.parse(m[0]) } catch { console.error('batch', i, 'unreadable, skipped'); continue }
  let n = 0
  for (const s of batch) if (typeof got[s] === 'string' && (got[s].match(/\{n\}/g) || []).length === (s.match(/\{n\}/g) || []).length) { dict[s] = got[s]; n++ }
  fs.writeFileSync(file, JSON.stringify(dict, null, 1))
  console.error(`batch ${i / 120 + 1}: ${n}/${batch.length}`)
}
console.error(`done: ${Object.keys(dict).length} in ${path.relative(ROOT, file)}`)
