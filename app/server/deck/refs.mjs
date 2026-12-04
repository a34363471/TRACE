// Reference files for a deck (optional): photos go onto slides, recordings/videos are turned into text on this PC,
// documents are read on this PC. Only the resulting TEXT is sent to the AI (photos are never uploaded; the AI only
// sees "photo 1: <file name>"). Result: <deck>/refs/refs.json = { photos: [{ id, name, file }], texts: [{ name, kind, text }], skipped: [] }
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { proc } from '../video/topic.mjs'
import { readDocx } from '../report.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const PHOTO = /\.(jpe?g|png|webp|bmp|gif|heic)$/i
export const MEDIA = /\.(mp3|wav|m4a|aac|ogg|flac|webm|mp4|mov|mkv|avi|m4v)$/i
export const DOC = /\.(docx|txt|md)$/i
export const REF_OK = (name) => PHOTO.test(name) || MEDIA.test(name) || DOC.test(name)
export const MAX_PHOTOS = 8

export async function processRefs(dir, progress = () => {}) {
  const src = path.join(dir, 'refs', 'src')
  const out = { photos: [], texts: [], skipped: [] }
  if (!fs.existsSync(src)) return out
  const files = fs.readdirSync(src).sort()
  for (const [i, name] of files.entries()) {
    const f = path.join(src, name)
    progress(`讀參考檔 ${i + 1}／${files.length}：${name}`)
    if (PHOTO.test(name)) {
      if (out.photos.length >= MAX_PHOTOS) { out.skipped.push(`${name}（照片最多 ${MAX_PHOTOS} 張）`); continue }
      const id = `photo${out.photos.length + 1}`, file = `${id}.jpg`
      // one size for slides: at most 1600 px wide, JPEG (also turns PNG/HEIC/WebP into something PowerPoint opens)
      const r = await proc('ffmpeg', ['-v', 'error', '-y', '-i', f, '-frames:v', '1', '-vf', "scale='min(1600,iw)':-2", '-q:v', '3', path.join(dir, 'refs', file)], { timeout: 60000 })
      if (!r.ok) { out.skipped.push(`${name}（讀不懂這張圖）`); continue }
      const size = await proc('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(dir, 'refs', file)], { timeout: 30000 })
      const [w, h] = size.out.split(',').map(Number)
      out.photos.push({ id, name, file, w: w || 1600, h: h || 900 })
    } else if (MEDIA.test(name)) {
      const r = await proc('python', [path.join(HERE, 'transcribe.py'), f], { timeout: 1800000 })
      const text = r.ok ? r.out.split('\n').filter((l) => !/^\[|warn|Warning/i.test(l)).join('').trim() : ''
      if (text) out.texts.push({ name, kind: '錄音逐字稿（這台電腦辨識，同音字可能打錯）', text: text.slice(0, 6000) })
      else out.skipped.push(`${name}（${r.ok ? '聽不到說話' : '這台電腦沒有語音辨識（faster-whisper）或 ffmpeg'}）`)
    } else if (/\.docx$/i.test(name)) {
      const info = await readDocx(fs.readFileSync(f)).catch(() => null)
      if (info?.text?.trim()) out.texts.push({ name, kind: 'Word 文件', text: info.text.trim().slice(0, 8000) })
      else out.skipped.push(`${name}（讀不到文字）`)
    } else if (DOC.test(name)) {
      out.texts.push({ name, kind: '文字檔', text: fs.readFileSync(f, 'utf8').trim().slice(0, 8000) })
    } else out.skipped.push(`${name}（不支援的檔案類型）`)
  }
  fs.writeFileSync(path.join(dir, 'refs', 'refs.json'), JSON.stringify(out, null, 2))
  return out
}

/** What the AI is told about the reference files (text only; photos by name). */
export function refsBrief(refs) {
  if (!refs) return ''
  const t = refs.texts.map((x) => `【${x.name}・${x.kind}】\n${x.text}`).join('\n\n')
  const p = refs.photos.length ? `使用者特地提供的照片（用 photo 版型放進簡報，photo 欄位寫代號，放在內容最相關的那一段；每張都要用到、每張只用一次；照片比頁數多時，挑最能當證據的放）：\n${refs.photos.map((x) => `- ${x.id}：${x.name}${x.h > x.w ? '（直式）' : ''}`).join('\n')}` : ''
  return [t && `使用者提供的參考資料（內容可以當成事實使用；照它寫，不要加油添醋）：\n${t}`, p].filter(Boolean).join('\n\n')
}
