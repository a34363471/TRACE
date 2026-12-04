// Saved voices for narration. Everything stays on this PC.
// The first version of TRACE kept ONE recording in <data>/voice; it stays where it is and is listed as 'first'.
// More recordings live in <data>/voices/<id>/. primary.json says which one is used when nothing else is picked.
import fs from 'node:fs'
import path from 'node:path'

const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }

export function makeVoices(dataDir) {
  const FIRST = path.join(dataDir, 'voice'), ROOT = path.join(dataDir, 'voices'), PRIMARY = path.join(ROOT, 'primary.json')
  const ID = /^(first|v-[a-z0-9]{4,20})$/
  const dirOf = (id) => (!ID.test(String(id)) ? null : id === 'first' ? FIRST : path.join(ROOT, id))
  const read = (id) => {
    const dir = dirOf(id), m = dir && readJSON(path.join(dir, 'voice.json'))
    if (!m || !fs.existsSync(path.join(dir, 'ref.wav'))) return null
    return { id, name: m.name || '我的聲音', text: m.text, seconds: m.seconds, at: m.at, ref: path.join(dir, 'ref.wav') }
  }
  const ids = () => ['first', ...(fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter((x) => x !== 'first' && ID.test(x)).sort() : [])]
  const all = () => ids().map(read).filter(Boolean)
  const primaryId = (list = all()) => { const want = readJSON(PRIMARY)?.id; return list.find((v) => v.id === want)?.id || list[0]?.id || null }
  const setPrimary = (id) => { if (!read(id)) return false; fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(PRIMARY, JSON.stringify({ id })); return true }

  return {
    dirOf, read, all, setPrimary,
    /** the voice with this id, or the primary voice when no id is given; null when it is not there */
    get: (id) => (id ? read(id) : read(primaryId())),
    list() { const l = all(), p = primaryId(l); return l.map((v) => ({ id: v.id, name: v.name, text: v.text, seconds: v.seconds, at: v.at, primary: v.id === p })) },
    /** where a new recording goes: the voice being replaced, or a fresh folder */
    target: (replace) => (replace && read(replace) ? replace : !read('first') && !all().length ? 'first' : 'v-' + Date.now().toString(36)),
    save(id, meta) { fs.writeFileSync(path.join(dirOf(id), 'voice.json'), JSON.stringify(meta, null, 2)) },
    rename(id, name) {
      const f = dirOf(id) && path.join(dirOf(id), 'voice.json'), m = f && readJSON(f)
      if (!m) return false
      fs.writeFileSync(f, JSON.stringify({ ...m, name }, null, 2)); return true
    },
  }
}
