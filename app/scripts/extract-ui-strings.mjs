// Collect every piece of Chinese interface text in src/*.tsx (JSX text, string literals, template literals with ${…} as {n}),
// so it can be translated into src/i18n/<lang>.json. Run: node scripts/extract-ui-strings.mjs > strings.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src')
const CJK = /[㐀-鿿！-～　-〿]/
const out = new Set()
// the same normalisation the page uses: numbers -> {n}, ${...} -> {n}, collapse spaces
export const norm = (t) => String(t).replace(/\$\{[^}]*\}/g, '{n}').replace(/\d+(?:[.,]\d+)*/g, '{n}').replace(/\s+/g, ' ').trim()
// interface files, plus the server's messages the screen shows (progress, errors, check results); long AI prompts are skipped below
const SERVER = path.join(SRC, '..', 'server')
const files = [...fs.readdirSync(SRC).filter((x) => /\.tsx?$/.test(x) && x !== 'guide-content.ts').map((x) => path.join(SRC, x)),
  ...['index.mjs', 'providers.mjs', 'models.mjs', 'video/edit.mjs', 'deck/job.mjs', 'deck/validate.mjs', 'deck/qa.mjs'].map((x) => path.join(SERVER, x))]
for (const file of files) {
  const s = fs.readFileSync(file, 'utf8').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (CJK.test(m) ? '' : m))
  // JSX text: >text< ; split around {expressions}
  for (const m of s.matchAll(/>([^<>{}]*[㐀-鿿][^<>]*?)</g)) for (const part of m[1].split(/\{[^}]*\}/)) if (CJK.test(part)) out.add(norm(part))
  // quoted strings
  for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { const v = m[1] ?? m[2]; if (CJK.test(v)) out.add(norm(v.replace(/\\n/g, ' '))) }
  // template literals: keep the whole sentence with {n}, and also each literal piece
  for (const m of s.matchAll(/`((?:[^`\\]|\\.)*)`/g)) if (CJK.test(m[1])) { out.add(norm(m[1].replace(/\\n/g, ' '))); for (const part of m[1].split(/\$\{[^}]*\}/)) if (CJK.test(part)) out.add(norm(part)) }
}
const list = [...out].filter((x) => x && CJK.test(x) && x.length <= 140).sort()
process.stdout.write(JSON.stringify(list, null, 1))
