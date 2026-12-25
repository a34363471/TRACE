// Word template read / fill round trip. No AI. Run: node tests/report.mjs [out.docx]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import JSZip from 'jszip'
import { markdownToDocx } from '../server/docx.mjs'
import { readDocx, fillTemplate, reportFiles } from '../server/report.mjs'

const template = await markdownToDocx('# 舊標題\n## 壹、前言\n舊內文\n## 貳、結論\n- 舊項目', '舊標題')
const info = await readDocx(template)
assert.deepEqual(info.headings.map((h) => h.text), ['壹、前言', '貳、結論'])
assert.equal(info.format.sizePt, 12)
assert.equal(info.format.lineSpacing, 1.5)

const out = await fillTemplate('## 壹、前言\n新的內文\n- 清單一\n1. 編號一\n\n| a | b |\n|---|---|\n| 1 | 2 |', '新標題', template, { font: '標楷體', sizePt: '14', lineSpacing: '2' })
const after = await readDocx(out)
assert.ok(after.text.includes('新的內文') && !after.text.includes('舊內文'), 'body replaced')
assert.deepEqual(after.format, { font: '標楷體', sizePt: 14, lineSpacing: 2, marginCm: 2.5 })
const zip = await JSZip.loadAsync(out)
const doc = await zip.file('word/document.xml').async('string')
assert.ok(doc.includes('<w:sectPr>') && doc.includes('w:numId w:val="901"') && !doc.includes('Calibri'))
assert.equal(await readDocx(Buffer.from('not a word file')), null)
// what /api/create and /export-docx do with an uploaded template
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-report-'))
const files = reportFiles(dir)
files.attach(7, { templateId: files.save(template), format: { sizePt: '16' } })
assert.equal((await readDocx(await files.exportDocx(7, '## 壹\n內容', '標題'))).format.sizePt, 16)
files.attach(8, { format: { font: '標楷體' } })
assert.equal((await readDocx(await files.exportDocx(8, '內容', '標題'))).format.font, '標楷體')
files.remove(7)
assert.equal((await readDocx(await files.exportDocx(7, '內容', '標題'))).format.sizePt, 12)
assert.equal(files.load('../../etc'), null)
fs.rmSync(dir, { recursive: true, force: true })
if (process.argv[2]) fs.writeFileSync(process.argv[2], out)
// a template whose contents page is already filled in: its lines (title, tab, page number) are not chapters
const tocLine = (t, n) => `<w:p><w:r><w:t>${t}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${n}</w:t></w:r></w:p>`
const plain = (t) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`
const tz = await JSZip.loadAsync(template)
const td = await tz.file('word/document.xml').async('string')
tz.file('word/document.xml', td.replace(/<w:body>[\s\S]*?(<w:sectPr)/, `<w:body>${plain('目錄')}<w:p><w:r><w:instrText> TOC </w:instrText></w:r></w:p>${tocLine('第一章 緒論', 1)}${tocLine('第二章 文獻探討', 5)}${plain('第一章 緒論')}${plain('內文')}${plain('第二章 文獻探討')}$1`))
assert.deepEqual((await readDocx(await tz.generateAsync({ type: 'nodebuffer' }))).headings.map((h) => h.text), ['第一章 緒論', '第二章 文獻探討'])
console.log('report: ok')
