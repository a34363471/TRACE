// Render a deck script from the command line (for testing):
//   node server/deck/cli.mjs <script.json> <outDir> [family ...]
// Writes <title>-<family>.html and .pptx for each family (default: the script's own family).
import fs from 'node:fs'
import path from 'node:path'
import { renderDeck } from './index.mjs'

const [file, outDir, ...fams] = process.argv.slice(2)
if (!file || !outDir) { console.error('用法：node server/deck/cli.mjs <script.json> <輸出資料夾> [stage|block|paper ...]'); process.exit(2) }
const deck = JSON.parse(fs.readFileSync(file, 'utf8'))
fs.mkdirSync(outDir, { recursive: true })
for (const family of fams.length ? fams : [deck.family]) {
  const d = { ...deck, family, theme: { ...(deck.themes?.[family] || deck.theme || {}) } }
  const r = await renderDeck(d)
  const base = path.join(outDir, `${deck.title}-${family}`)
  fs.writeFileSync(base + '.html', r.html)
  fs.writeFileSync(base + '.pptx', r.pptx)
  console.log(`${family}: ${r.pages} 頁 → ${base}.html / .pptx${r.warnings.length ? '\n  ⚠ ' + r.warnings.join('\n  ⚠ ') : ''}`)
}
