// Markdown -> Word (.docx), built with JSZip (already a dependency), so a text output opens and edits in Word.
// Covers what TRACE's reports use: # headings, paragraphs, - / 1. lists, **bold**, *italic*, tables, > quotes, code blocks, ---.
import JSZip from 'jszip'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const FONT = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei" w:cs="Calibri"/>'

// inline: **bold**, *italic* (APA titles), `code`, [text](url) -> text (url); everything else as plain text
function runs(text, extra = '') {
  const out = []
  const re = /(\*\*[^*]+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0, m
  const push = (t, rpr = '') => { if (t) out.push(`<w:r><w:rPr>${FONT}${extra}${rpr}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`) }
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index))
    const s = m[0]
    if (s.startsWith('**')) push(s.slice(2, -2), '<w:b/>')
    else if (s.startsWith('*')) push(s.slice(1, -1), '<w:i/>')
    else if (s.startsWith('`')) push(s.slice(1, -1), '<w:shd w:val="clear" w:color="auto" w:fill="EEEEEE"/>')
    else { const k = s.indexOf(']('); push(`${s.slice(1, k)}（${s.slice(k + 2, -1)}）`) }
    last = m.index + s.length
  }
  push(text.slice(last))
  return out.join('')
}
const para = (text, style = '', ppr = '', rpr = '') => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${ppr}</w:pPr>${runs(text, rpr)}</w:p>`

function table(rows) {
  const cells = rows.map((r) => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim()))
  const n = Math.max(...cells.map((r) => r.length))
  const w = Math.floor(9000 / n)
  const border = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('') + '</w:tblBorders>'
  const tr = (r, head) => `<w:tr>${Array.from({ length: n }, (_, i) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8EEF7"/>' : ''}</w:tcPr>${para(r[i] || '', '', '<w:spacing w:before="40" w:after="40"/><w:ind w:firstLine="0" w:firstLineChars="0"/>', head ? '<w:b/>' : '')}</w:tc>`).join('')}</w:tr>`
  return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/>${border}</w:tblPr><w:tblGrid>${Array.from({ length: n }, () => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${cells.map((r, i) => tr(r, i === 0)).join('')}</w:tbl>${para('')}`
}

export function markdownToBody(md) {
  const lines = String(md || '').replace(/\r/g, '').split('\n'), body = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (/^```/.test(l)) { // code block
      const code = []; i++
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++])
      for (const c of code) body.push(`<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F3F3F3"/><w:spacing w:after="0"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:eastAsia="Microsoft JhengHei"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${esc(c)}</w:t></w:r></w:p>`)
      continue
    }
    if (/^\s*\|.*\|\s*$/.test(l)) { // table: header row, |---| row, body rows
      const rows = []
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i]); i++ }
      i--; if (rows.length) body.push(table(rows)); continue
    }
    let m
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { body.push(para(m[2].replace(/\s*#+\s*$/, ''), m[1].length === 1 ? 'Title' : `Heading${m[1].length - 1}`)); continue }
    if (/^\s*(---|\*\*\*|___)\s*$/.test(l)) { body.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BBBBBB"/></w:pBdr></w:pPr></w:p>'); continue }
    if ((m = /^(\s*)[-*+]\s+(.*)$/.exec(l))) { body.push(para(m[2], 'ListParagraph', `<w:numPr><w:ilvl w:val="${Math.min(2, Math.floor(m[1].length / 2))}"/><w:numId w:val="1"/></w:numPr>`)); continue }
    if ((m = /^(\s*)\d+[.)]\s+(.*)$/.exec(l))) { body.push(para(m[2], 'ListParagraph', `<w:numPr><w:ilvl w:val="${Math.min(2, Math.floor(m[1].length / 2))}"/><w:numId w:val="2"/></w:numPr>`)); continue }
    if ((m = /^>\s?(.*)$/.exec(l))) { body.push(para(m[1], 'Quote')); continue }
    if (!l.trim()) continue
    body.push(para(l.trim()))
  }
  return body.join('')
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr>${FONT}<w:sz w:val="24"/><w:lang w:val="en-US" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="1F3864"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="1F3864"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="2F5496"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="9DB3D6"/></w:pBdr></w:pPr><w:rPr><w:color w:val="555555"/></w:rPr></w:style>
</w:styles>`

const lvl = (fmt, text, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`
const NUMBERING = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="0">${[0, 1, 2].map((i) => lvl('bullet', ['•', '◦', '▪'][i], i)).join('')}</w:abstractNum>
<w:abstractNum w:abstractNumId="1">${[0, 1, 2].map((i) => lvl('decimal', `%${i + 1}.`, i)).join('')}</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`

export const DOCX_PARTS = { font: FONT, styles: STYLES, numbering: NUMBERING }

/** Each numbered list starts again at 1: list k (k ≥ 2) of numId `ordered` gets its own numId with a start override.
 *  Returns the body and the <w:num> entries to add to numbering.xml. */
export function restartLists(body, ordered, abstractId, firstNew) {
  let run = 0, prev = false, next = firstNew
  const nums = []
  const out = body.replace(/<w:p>[\s\S]*?<\/w:p>|<w:tbl>[\s\S]*?<\/w:tbl>/g, (p) => {
    const isOrdered = p.startsWith('<w:p>') && p.includes(`<w:numId w:val="${ordered}"/>`)
    const lvl0 = isOrdered && /<w:ilvl w:val="0"\/>/.test(p)
    if (!isOrdered) { if (p.replace(/<[^>]+>/g, '').trim()) prev = false; return p }
    if (!prev && lvl0) run++
    prev = true
    if (run <= 1) return p
    const id = firstNew + run - 2
    if (!nums.some((n) => n.id === id)) nums.push({ id, xml: `<w:num w:numId="${id}"><w:abstractNumId w:val="${abstractId}"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>` })
    return p.replace(`<w:numId w:val="${ordered}"/>`, `<w:numId w:val="${id}"/>`)
  })
  return { body: out, nums: nums.map((n) => n.xml).join('') }
}

/** A .docx Buffer for a Markdown text. */
export async function markdownToDocx(md, title = '') {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`)
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`)
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`)
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator>TRACE</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`)
  zip.file('word/styles.xml', STYLES)
  const lists = restartLists(markdownToBody(md), 2, 1, 10)
  zip.file('word/numbering.xml', NUMBERING.replace('</w:numbering>', lists.nums + '</w:numbering>'))
  const hasTitle = /^#\s/m.test(String(md || '').split('\n').find((l) => l.trim()) || '')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${hasTitle || !title ? '' : para(title, 'Title')}${lists.body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
