// Word files for 做報告: read a .docx (headings, text, page format) on this PC, and write a report back into a
// template's own styles and page setup. No AI here; only /api/report/requirements in index.mjs calls one.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import JSZip from 'jszip'
import { markdownToBody, markdownToDocx, restartLists, DOCX_PARTS } from './docx.mjs'

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const attr = (xml, tag, name) => new RegExp(`<w:${tag}\\b[^>]*?\\bw:${name}="([^"]*)"`).exec(xml || '')?.[1]
const styleList = (xml) => [...(xml || '').matchAll(/<w:style\b[^>]*?>[\s\S]*?<\/w:style>/g)].map(([s]) => ({ xml: s, id: attr(s, 'style', 'styleId'), name: (attr(s, 'name', 'val') || '').toLowerCase() }))
const top = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
// the numbering Chinese reports often type by hand instead of using heading styles, and which level each one is
const TYPED_LEVELS = [
  [1, /^(第[一二三四五六七八九十百\d]+章|[壹貳參肆伍陸柒捌玖拾]+[、.．]|chapter\s*\d+)/i],
  [2, /^(第[一二三四五六七八九十百\d]+節|[一二三四五六七八九十]+[、.．])/],
  [3, /^([（(][一二三四五六七八九十\d]+[）)])/],
]
const LOOKS_LIKE_HEADING = /^(第[一二三四五六七八九十百\d]+[章節]|[壹貳參肆伍陸柒捌玖拾]+[、.．]|[一二三四五六七八九十]+[、.．])/
const typedLevel = (text) => (text.length <= 30 ? TYPED_LEVELS.find(([, re]) => re.test(text))?.[0] || 0 : 0)
// pages before the chapters that a report template keeps as they are (cover, abstract, contents, thanks)
const FRONT = /^(摘\s*要|目\s*錄|目\s*次|abstract|誌\s*謝|謝\s*誌|致\s*謝|圖目錄|表目錄|序)$/i
const paragraphs = (doc) => [...doc.matchAll(/<w:p\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/w:p>)/g)].map((m) => ({ xml: m[0], at: m.index,
  text: unesc([...m[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g)].map((x) => x[1] ?? ' ').join('')).trim() }))
// a line of a filled-in contents page (「第二章 文獻探討 …… 5」): a tab, then only a page number. It is not a chapter of the report itself
const contentsLine = (p) => /<w:tab\/>/.test(p.xml.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '')) && /\s([\d]+|[ivxlc]+)$/i.test(p.text)
// AI reports use "# 第一章" for chapters; when there is more than one "#" line, "#" is a chapter (Heading 1), not the title
export const chapterLevels = (md) => ((String(md).match(/^#\s/gm) || []).length > 1 ? String(md).replace(/^(#{1,3})\s/gm, '#$1 ') : String(md))

async function open(buf) {
  let zip
  try { zip = await JSZip.loadAsync(buf) } catch { return null }
  const read = async (n) => (zip.file(n) ? zip.file(n).async('string') : '')
  const doc = await read('word/document.xml')
  return doc ? { zip, read, doc, styles: await read('word/styles.xml') } : null
}

/** What can be observed in the file. Anything not found stays null (shown as 不確定). */
export async function readDocx(buf) {
  const d = await open(buf)
  if (!d) return null
  const styles = styleList(d.styles)
  const level = headingLevels(d.styles)
  const lines = [], headings = [], fonts = {}, sizes = {}, spacing = {}
  const start = bodyStart(d.doc, level)
  for (const { xml: p, text, at } of paragraphs(d.doc)) {
    if (!text) continue
    lines.push(text)
    if (at < start || contentsLine({ xml: p, text })) continue // cover / abstract / contents: big cover text is not the body format
    const lv = level.get(attr(p, 'pStyle', 'val')) || typedLevel(text)
    if (lv) { headings.push({ level: lv, text }); continue }
    const f = attr(p, 'rFonts', 'eastAsia'), z = attr(p, 'sz', 'val') || 'style', l = attr(p, 'spacing', 'line')
    if (f) fonts[f] = (fonts[f] || 0) + text.length
    if (z) sizes[z] = (sizes[z] || 0) + text.length
    if (l && attr(p, 'spacing', 'lineRule') !== 'exact') spacing[l] = (spacing[l] || 0) + text.length
  }
  const base = (/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/.exec(d.styles)?.[0] || '')
  const normal = styles.find((s) => s.name === 'normal')?.xml || ''
  const pick = (direct, tag, name) => top(direct) || attr(normal, tag, name) || attr(base, tag, name) || null
  const fromStyle = (k) => attr(normal, 'sz', 'val') || attr(base, 'sz', 'val') || null
  if (sizes.style) { sizes[fromStyle() || 'style'] = (sizes[fromStyle() || 'style'] || 0) + sizes.style; delete sizes.style; delete sizes.null }
  const size = pick(sizes, 'sz', 'val'), line = pick(spacing, 'spacing', 'line')
  const margin = attr(d.doc, 'pgMar', 'left')
  return {
    text: lines.join('\n'),
    headings: headings.slice(0, 60),
    format: {
      font: pick(fonts, 'rFonts', 'eastAsia'),
      sizePt: size ? Number(size) / 2 : null,
      lineSpacing: line ? Math.round((Number(line) / 240) * 100) / 100 : null,
      marginCm: margin ? Math.round((Number(margin) / 567) * 10) / 10 : null,
    },
    hasHeaderFooter: /<w:(header|footer)Reference\b/.test(d.doc),
    // pages before the first chapter (cover, 摘要, 目錄) are kept as they are when the report is written into this template
    front: start > 0 ? { pages: paragraphs(d.doc.slice(0, start)).map((x) => x.text).filter((t) => FRONT.test(t)), toc: /<w:instrText[^>]*>\s*TOC\b/.test(d.doc.slice(0, start)), sections: (d.doc.slice(0, start).match(/<w:sectPr\b/g) || []).length } : null,
  }
}

// where the chapters begin: the first chapter-level heading that is not 摘要 / 目錄 / 誌謝 and comes after a contents field
function bodyStart(doc, level) {
  const toc = doc.search(/<w:instrText[^>]*>\s*TOC\b/)
  for (const p of paragraphs(doc)) {
    if (!p.text || FRONT.test(p.text) || (toc >= 0 && p.at < toc) || contentsLine(p)) continue
    const lv = level.get(attr(p.xml, 'pStyle', 'val')) || typedLevel(p.text)
    if (lv === 1) {
      // nothing worth keeping before it (no cover, no section break): the whole body is the report
      const before = doc.slice(0, p.at)
      return /<w:sectPr\b|<w:br w:type="page"\/>|<w:tbl>/.test(before) || toc >= 0 ? p.at : 0
    }
  }
  return 0
}
// the look of the template's own chapter / section titles, so the report's headings match them
function headingLooks(doc, level, from) {
  const out = {}
  for (const p of paragraphs(doc.slice(from))) {
    if (!p.text) continue
    const lv = level.get(attr(p.xml, 'pStyle', 'val')) || typedLevel(p.text)
    if (!lv || out[lv] || FRONT.test(p.text)) continue
    out[lv] = { ppr: (/<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(p.xml)?.[1] || '').replace(/<w:sectPr\b[\s\S]*?<\/w:sectPr>|<w:numPr>[\s\S]*?<\/w:numPr>|<w:rPr>[\s\S]*?<\/w:rPr>/g, ''),
      rpr: /<w:r\b[^>]*>\s*<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(p.xml)?.[1] || '', styled: !!level.get(attr(p.xml, 'pStyle', 'val')) }
  }
  return out
}
const headingLevels = (styles) => {
  const level = new Map()
  for (const s of styleList(styles)) {
    const m = /^heading (\d)$/.exec(s.name) || /^標題 ?(\d)$/.exec(s.name)
    const o = attr(s.xml, 'outlineLvl', 'val')
    if (m) level.set(s.id, Number(m[1])); else if (o !== undefined && Number(o) < 9) level.set(s.id, Number(o) + 1)
  }
  return level
}

// put font / size / line spacing into the document defaults and the Normal style, replacing what was there
function applyFormat(styles, format) {
  format = format || {}
  const font = String(format.font || '').trim(), pt = Number(format.sizePt) || 0, line = Number(format.lineSpacing) || 0
  if (!font && !pt && !line) return styles
  const rpr = (font ? `<w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:eastAsia="${esc(font)}" w:cs="${esc(font)}"/>` : '') + (pt ? `<w:sz w:val="${Math.round(pt * 2)}"/><w:szCs w:val="${Math.round(pt * 2)}"/>` : '')
  const ppr = line ? `<w:spacing w:line="${Math.round(line * 240)}" w:lineRule="auto"/>` : ''
  const normal = styleList(styles).find((s) => s.name === 'normal')
  if (!normal) return styles
  let n = normal.xml.replace(/<w:rPr>[\s\S]*?<\/w:rPr>|<w:pPr>[\s\S]*?<\/w:pPr>/g, (block) => {
    let b = block
    if (b.startsWith('<w:rPr>')) { if (font) b = b.replace(/<w:rFonts\b[^>]*\/>/, ''); if (pt) b = b.replace(/<w:sz(Cs)?\b[^>]*\/>/g, '') } else if (line) b = b.replace(/<w:spacing\b[^>]*\/>/, '')
    return b
  })
  // element order inside a style matters to Word: pPr before rPr, both at the end
  const oldP = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(n)?.[1] || '', oldR = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(n)?.[1] || ''
  n = n.replace(/<w:pPr>[\s\S]*?<\/w:pPr>|<w:pPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>|<w:rPr\/>/g, '')
  n = n.replace('</w:style>', `<w:pPr>${oldP}${ppr}</w:pPr><w:rPr>${rpr}${oldR}</w:rPr></w:style>`)
  return styles.replace(normal.xml, () => n)
}

/** The report written into the template: its styles, page setup, header and footer stay. */
export async function fillTemplate(md, title, templateBuf, format) {
  const d = await open(templateBuf)
  if (!d) return null
  const { zip } = d
  md = chapterLevels(md)
  const level = headingLevels(d.styles)
  const start = bodyStart(d.doc, level)
  const looks = headingLooks(d.doc, level, start)
  let styles = d.styles || DOCX_PARTS.styles
  const have = styleList(styles), ours = styleList(DOCX_PARTS.styles)
  const ids = {}
  for (const o of ours.filter((s) => s.name !== 'normal')) {
    const match = have.find((s) => s.name === o.name)
    if (match) ids[o.id] = match.id
    else { ids[o.id] = 'Trace' + o.id; styles = styles.replace('</w:styles>', () => o.xml.replace(`w:styleId="${o.id}"`, `w:styleId="Trace${o.id}"`).replace('<w:basedOn w:val="Normal"/>', '').replace('<w:next w:val="Normal"/>', '') + '</w:styles>') }
  }
  zip.file('word/styles.xml', applyFormat(styles, format))
  // the report body (built here so numbered lists can restart at 1; their numIds go into numbering.xml below)
  const firstLine = String(chapterLevels(md) || '').split('\n').find((l) => l.trim()) || ''

  // our own list definitions, under ids a template is very unlikely to use
  const abstract = DOCX_PARTS.numbering.match(/<w:abstractNum\b[\s\S]*?<\/w:abstractNum>/g).map((a, i) => a.replace(/w:abstractNumId="\d+"/, `w:abstractNumId="${901 + i}"`)).join('')
  const nums = '<w:num w:numId="901"><w:abstractNumId w:val="901"/></w:num><w:num w:numId="902"><w:abstractNumId w:val="902"/></w:num>'
  let numbering = await d.read('word/numbering.xml')
  if (numbering) {
    const at = numbering.search(/<w:num\s/)
    numbering = at >= 0 ? numbering.slice(0, at) + abstract + numbering.slice(at) : numbering.replace('</w:numbering>', abstract + '</w:numbering>')
    numbering = numbering.replace('</w:numbering>', nums + '</w:numbering>')
    numbering = numbering.replace('</w:numbering>', '<!--TRACE-NUMS--></w:numbering>') // filled once the body is built
  } else {
    numbering = DOCX_PARTS.numbering.replace(/<w:abstractNum\b[\s\S]*<\/w:num>/, () => abstract + nums + '<!--TRACE-NUMS-->')
    const types = await d.read('[Content_Types].xml'), rels = await d.read('word/_rels/document.xml.rels')
    zip.file('[Content_Types].xml', types.replace('</Types>', '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>'))
    zip.file('word/_rels/document.xml.rels', rels.replace('</Relationships>', '<Relationship Id="rIdTraceNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>'))
  }
  zip.file('word/numbering.xml', numbering)

  // a 摘要 the AI wrote goes onto the template's own 摘要 page (replacing its placeholder), not into the chapters
  let summary = null
  if (start > 0) {
    const m = /^#{1,4}\s*摘\s*要\s*\n([\s\S]*?)(?=^#{1,4}\s|(?![\s\S]))/m.exec(md)
    if (m && /摘\s*要/.test(d.doc.slice(0, start))) { summary = m[1].trim(); md = md.replace(m[0], "") }
    // the AI sometimes puts 「關鍵字：…」 at the very end (after the references): it still belongs to the 摘要
    const kwLine = /^\s*\**\s*(關鍵字|關鍵詞|keywords?)\s*[:：][^\n]*$/im
    if (summary && !kwLine.test(summary)) { const k = kwLine.exec(md); if (k) { summary += '\n\n' + k[0].trim(); md = md.replace(k[0], '').replace(/\n{3,}/g, '\n\n').trimEnd() } }
  }
  const first = String(md || '').split('\n').find((l) => l.trim()) || ''
  // the template has its own cover: the title goes into the cover's 「（請寫題目）」 placeholder instead of a title line
  const hasCover = start > 0
  const body = (/^#\s/.test(first) || !title || hasCover ? '' : markdownToBody('# ' + title)) + markdownToBody(md)
  let mapped = body
    .replaceAll(DOCX_PARTS.font, '') // let the template decide the font
    .replace(/<w:numId w:val="([12])"\/>/g, (m, n) => `<w:numId w:val="${900 + Number(n)}"/>`)
  // headings take the look of the template's own chapter / section titles (typed by hand or styled), and an outline level for the contents
  mapped = mapped.replace(/<w:p><w:pPr><w:pStyle w:val="Heading(\d)"\/>([\s\S]*?)<\/w:pPr>([\s\S]*?)<\/w:p>/g, (m, n, ppr, runs) => {
    const lv = Number(n), look = looks[lv]
    if (!look || look.styled) return m // styled titles: the heading style already carries the look
    const outline = `<w:outlineLvl w:val="${lv - 1}"/>`
    const p2 = look.styled ? look.ppr : `<w:keepNext/>${look.ppr.replace(/<w:keepNext\/>|<w:outlineLvl\b[^>]*\/>/g, '')}${outline}`
    const r2 = runs.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/g, '').replace(/<w:r>/g, `<w:r><w:rPr>${look.rpr}</w:rPr>`)
    return `<w:p><w:pPr>${look.styled ? '' : ''}${p2}</w:pPr>${r2}</w:p>`
  })
  mapped = mapped.replace(/<w:pStyle w:val="(\w+)"\/>/g, (m, id) => (ids[id] ? `<w:pStyle w:val="${ids[id]}"/>` : m))
  let front = d.doc.slice(d.doc.indexOf('<w:body>') + 8, start || d.doc.indexOf('<w:body>') + 8)
  if (summary) {
    const ps = paragraphs(front), head = ps.findIndex((x) => /^摘\s*要$/.test(x.text))
    const kw = /^(關鍵字|關鍵詞|keywords?)\s*[:：]/i
    const lines = summary.split('\n').map((l) => l.trim()).filter(Boolean), keyLine = lines.find((l) => kw.test(l.replace(/\*\*/g, '')))
    const text = lines.filter((l) => l !== keyLine).join('\n\n')
    const holder = ps.slice(head + 1).find((x) => /^[（(][^）)]*[）)]$/.test(x.text))
    if (holder) front = front.replace(holder.xml, () => markdownToBody(text).replaceAll(DOCX_PARTS.font, '').replace(/<w:numId w:val="([12])"\/>/g, (m, n) => `<w:numId w:val="${900 + Number(n)}"/>`))
    const kwp = keyLine && ps.slice(head + 1).find((x) => kw.test(x.text))
    if (kwp) { const value = keyLine.replace(/\*\*/g, '').replace(kw, '').trim(); front = front.replace(kwp.xml, () => kwp.xml.replace(/[（(][^）)<]*[）)]/, esc(value))) }
  }
  if (hasCover && title) front = front.replace(/[（(][^（()）<]{0,12}(題目|標題|專題名稱|title)[^（()）<]{0,12}[）)]/i, () => esc(title))
  if (hasCover) front = front.replace(/(<w:instrText[^>]*>\s*TOC\b)([^<]*)/, (m, a, b) => (/\\u\b/.test(b) ? m : a + b.replace(/\s*$/, ' \\u ')))
  const sect = [...d.doc.matchAll(/<w:sectPr\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/w:sectPr>)/g)].pop()?.[0] || ''
  // each numbered list starts at 1 again (ordered lists use numId 902; new ones from 950)
  const lists = restartLists(mapped, 902, 902, 950)
  mapped = lists.body
  zip.file('word/numbering.xml', numbering.replace('<!--TRACE-NUMS-->', () => lists.nums))
  zip.file('word/document.xml', d.doc.replace(/<w:body>[\s\S]*<\/w:body>/, () => `<w:body>${front}${mapped}${sect}</w:body>`))
  // Word refreshes the contents and page numbers when the file is opened
  const settings = await d.read('word/settings.xml')
  if (settings && hasCover && !/<w:updateFields\b/.test(settings)) zip.file('word/settings.xml', settings.replace(/(<w:settings\b[^>]*>)/, '$1<w:updateFields w:val="true"/>'))
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

/** Width and height of a PNG or JPEG, or null when the bytes are neither. */
export function imageInfo(buf) {
  if (buf?.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { ext: 'png', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
  if (buf?.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i + 9 < buf.length;) {
      if (buf[i] !== 0xff) { i++; continue }
      const m = buf[i + 1]
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { ext: 'jpg', w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) }
      i += m === 0xff ? 1 : 2 + buf.readUInt16BE(i + 2)
    }
  }
  return null
}

/** The user's screenshots, each with its caption, as an appendix at the end of a finished .docx. */
export async function appendImages(docx, images) {
  const zip = await JSZip.loadAsync(docx)
  const read = (n) => zip.file(n).async('string')
  let doc = await read('word/document.xml'), rels = await read('word/_rels/document.xml.rels'), types = await read('[Content_Types].xml')
  const line = (text, ppr, rpr = '') => `<w:p><w:pPr>${ppr}<w:ind w:firstLine="0" w:firstLineChars="0"/></w:pPr><w:r><w:rPr>${rpr}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`
  let body = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + line('附錄：實作截圖', '<w:spacing w:after="240"/>', '<w:b/><w:sz w:val="32"/>')
  images.forEach(({ buf, caption }, i) => {
    const info = imageInfo(buf)
    if (!info) return
    const n = i + 1, name = `trace-shot-${n}.${info.ext}`, rid = `rIdTraceShot${n}`
    const scale = Math.min(5400000 / info.w, 7200000 / info.h) // at most 15 cm wide, 20 cm tall (EMU)
    const cx = Math.round(info.w * scale), cy = Math.round(info.h * scale)
    zip.file(`word/media/${name}`, buf)
    rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/></Relationships>`)
    if (!new RegExp(`Extension="${info.ext}"`, 'i').test(types)) types = types.replace('</Types>', `<Default Extension="${info.ext}" ContentType="image/${info.ext === 'png' ? 'png' : 'jpeg'}"/></Types>`)
    body += `<w:p><w:pPr><w:keepNext/><w:spacing w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0" w:firstLineChars="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${900 + n}" name="shot ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${900 + n}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
    body += line(`圖 ${n}　${caption || ''}`, '<w:spacing w:after="240"/><w:jc w:val="center"/>')
  })
  const at = doc.lastIndexOf('<w:sectPr')
  doc = at >= 0 ? doc.slice(0, at) + body + doc.slice(at) : doc.replace('</w:body>', () => body + '</w:body>')
  zip.file('word/document.xml', doc); zip.file('word/_rels/document.xml.rels', rels); zip.file('[Content_Types].xml', types)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

/** Uploaded Word files, and the format each output should be exported with. */
export function reportFiles(dataDir) {
  const dir = path.join(dataDir, 'report-templates')
  const file = (name) => path.join(dir, name)
  const safe = (id) => /^[a-f0-9]{16}$/.test(String(id))
  return {
    save(buf) { fs.mkdirSync(dir, { recursive: true }); const id = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16); fs.writeFileSync(file(`up-${id}.docx`), buf); return id },
    load(id) { return safe(id) && fs.existsSync(file(`up-${id}.docx`)) ? fs.readFileSync(file(`up-${id}.docx`)) : null },
    saveImage(buf) {
      const info = imageInfo(buf)
      if (!info) return null
      fs.mkdirSync(dir, { recursive: true })
      const id = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)
      fs.writeFileSync(file(`img-${id}.bin`), buf)
      return id
    },
    loadImage(id) { return safe(id) && fs.existsSync(file(`img-${id}.bin`)) ? fs.readFileSync(file(`img-${id}.bin`)) : null },
    attach(outputId, { templateId, format, images } = {}) {
      const tpl = this.load(templateId)
      const shots = (Array.isArray(images) ? images : []).slice(0, 12).filter((x) => this.loadImage(x?.id)).map((x) => ({ id: x.id, caption: String(x.caption || '').slice(0, 300) }))
      if (shots.length) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(`out-${Number(outputId)}.shots`), JSON.stringify(shots)) }
      if (!tpl && !Object.values(format || {}).some(Boolean)) return
      fs.mkdirSync(dir, { recursive: true })
      if (tpl) fs.writeFileSync(file(`out-${Number(outputId)}.docx`), tpl)
      fs.writeFileSync(file(`out-${Number(outputId)}.json`), JSON.stringify(format || {}))
    },
    remove(outputId) { for (const e of ['docx', 'json', 'shots']) fs.rmSync(file(`out-${Number(outputId)}.${e}`), { force: true }) },
    async exportDocx(outputId, md, title) {
      const docx = await this.exportText(outputId, md, title)
      const list = file(`out-${Number(outputId)}.shots`)
      if (!fs.existsSync(list)) return docx
      const images = JSON.parse(fs.readFileSync(list, 'utf8')).map((x) => ({ buf: this.loadImage(x.id), caption: x.caption })).filter((x) => x.buf)
      return images.length ? appendImages(docx, images) : docx
    },
    async exportText(outputId, md, title) {
      const json = file(`out-${Number(outputId)}.json`), tpl = file(`out-${Number(outputId)}.docx`)
      const format = fs.existsSync(json) ? JSON.parse(fs.readFileSync(json, 'utf8')) : null
      if (fs.existsSync(tpl)) { const out = await fillTemplate(md, title, fs.readFileSync(tpl), format); if (out) return out }
      const plain = await markdownToDocx(chapterLevels(md), title)
      if (!format) return plain
      const zip = await JSZip.loadAsync(plain)
      zip.file('word/styles.xml', applyFormat(await zip.file('word/styles.xml').async('string'), format))
      let doc = await zip.file('word/document.xml').async('string')
      if (format.font) doc = doc.replaceAll(DOCX_PARTS.font, '')
      zip.file('word/document.xml', doc)
      return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
    },
  }
}
