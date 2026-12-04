// What a finished deck was made of, read from its own files, so it can be made again: the page layouts in order,
// the pacing, the design direction that was picked and the storytelling skeleton. Code only, no AI call.
// Because it is read from the files, every deck TRACE has made has one, including old ones.
import fs from 'node:fs'
import path from 'node:path'

const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }

export function recipeOf(dir) {
  const meta = readJSON(path.join(dir, 'trace-deck.json'))
  const slides = readJSON(path.join(dir, 'script.json'))?.script?.slides
  const directions = readJSON(path.join(dir, 'directions.json'))?.directions
  const picked = meta?.picked ? directions?.[Number(String(meta.picked).replace('dir-', '')) - 1] : null
  if (!slides?.length || !picked) return null
  const layouts = slides.map((s) => ({ layout: s.layout, ...(s.pace ? { pace: s.pace } : {}) }))
  const b = meta.brief || {}
  const colours = Object.entries(picked.theme || {}).filter(([k]) => k !== 'fonts').map(([k, v]) => `${k} ${v}`).join('、')
  const text = [
    `請做一份簡報，做法和我之前的《${meta.title || b.topic}》一樣，內容換成新主題。`,
    '新主題：（在這裡填）',
    `給誰看：${b.audience || '（填）'}`,
    `目的：${b.purpose || '（填）'}`,
    `頁面版型照這個順序（共 ${layouts.length} 頁）：${layouts.map((x) => x.layout + (x.pace ? `(${x.pace})` : '')).join(' → ')}`,
    `設計風格：${picked.styleName || picked.name}（版型家族 ${picked.family}）`,
    colours ? `配色：${colours}` : '',
    picked.theme?.fonts?.zh ? `字型：${picked.theme.fonts.zh}${picked.theme.fonts.num ? '、數字 ' + picked.theme.fonts.num : ''}` : '',
    '規則：每頁只講一件事；沒有來源的數字不可以寫；不可以出現「待補」這類占位字。',
  ].filter(Boolean).join('\n')
  return { title: meta.title || b.topic || '', skeleton: b.skeleton || '', pages: layouts.length, layouts, direction: picked, styleName: picked.styleName || picked.name || '', text }
}
