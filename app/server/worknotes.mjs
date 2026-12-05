// 作品頁 notes: the prompt and the way each finished work was made. Kept with the user's own files in
// 我的檔案/5_製作筆記/作品頁.json (never in git). A key is file:<path in 4_做好的作品>, dir:<folder>, or <kind>:<id>.
import fs from 'node:fs'
import path from 'node:path'

const KEY = /^(file|dir|deck|video|tool|output|sticker):./

export function makeWorkNotes(notesDir) {
  const file = path.join(notesDir, '作品頁.json')
  const readAll = () => {
    let text
    try { text = fs.readFileSync(file, 'utf8') } catch (e) { if (e.code === 'ENOENT') return {}; throw e }
    return JSON.parse(text.replace(/^﻿/, '')) // a damaged file must stop here, or saving would wipe it
  }
  const inside = (rel) => {
    const f = path.resolve(notesDir, ...String(rel || '').split('/'))
    return f.startsWith(path.resolve(notesDir) + path.sep) && fs.existsSync(f) ? f : null
  }
  return {
    get(key) {
      const r = readAll()[key] || {}
      // case notes and the storyboard page are read from where they are; one that was moved away is left out
      const notes = (r.notes || []).map((p) => { const f = inside(p); return f ? { path: p, text: fs.readFileSync(f, 'utf8').slice(0, 20000) } : null }).filter(Boolean)
      return { ok: true, prompt: r.prompt || '', how: r.how || '', notes, board: r.board && inside(r.board) ? r.board : '' }
    },
    save({ key, prompt, how } = {}) {
      if (!KEY.test(String(key || ''))) return { ok: false, error: '不知道是哪一個作品。' }
      const all = readAll()
      const next = { ...(all[key] || {}), prompt: String(prompt || '').trim().slice(0, 20000), how: String(how || '').trim().slice(0, 8000) }
      if (!next.prompt && !next.how && !next.notes?.length && !next.board) delete all[key]
      else all[key] = next
      fs.mkdirSync(notesDir, { recursive: true })
      fs.writeFileSync(file + '.tmp', JSON.stringify(all, null, 2))
      fs.renameSync(file + '.tmp', file)
      return { ok: true }
    },
  }
}
