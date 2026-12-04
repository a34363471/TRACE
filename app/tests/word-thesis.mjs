// A 專題報告 template with a cover page, a Roman-numbered 摘要/目錄 section, typed chapter titles and header/footer
// (tests/fixtures/thesis-template.mjs) filled with a report. No AI. Run: node tests/word-thesis.mjs [out.docx]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import JSZip from 'jszip'
import { readDocx, fillTemplate } from '../server/report.mjs'
import { thesisTemplate } from './fixtures/thesis-template.mjs'
import { markdownToBody } from '../server/docx.mjs'

let pass = 0, fail = 0
const ok = (name, f) => { try { f(); pass++; console.log('PASS ' + name) } catch (e) { fail++; console.log('FAIL ' + name + '：' + e.message) } }

const tpl = await thesisTemplate()
const info = await readDocx(tpl)
ok('讀出正文格式（不被封面的大字影響）', () => assert.deepEqual(info.format, { font: '標楷體', sizePt: 12, lineSpacing: 1.5, marginCm: 3 }))
ok('章是第一層、節是第二層', () => assert.deepEqual(info.headings.map((h) => h.level + h.text), ['1第一章　緒論', '2第一節　研究背景與動機', '2第二節　研究目的', '1第二章　文獻探討', '1第三章　研究方法']))
ok('看得出封面、摘要、目錄要保留', () => assert.deepEqual(info.front, { pages: ['摘要', '目錄'], toc: true, sections: 2 }))

const md = `# 摘要
本專題設計一個依課號配對的校園二手書交換平台。
關鍵字：二手書、交換平台、校園
# 第一章　緒論
## 第一節　研究背景與動機
每學期開學，學生都要買新課本。
# 第二章　文獻探討
過去的平台資訊分散。
1. 第一個目標
2. 第二個目標
# 參考文獻
- 王小明（2025）。校園二手書流通研究。
# 第三章　研究方法
1. 問卷
2. 訪談
| 方法 | 對象 |
|---|---|
| 問卷 | 學生 |`
const out = await fillTemplate(md, '校園二手書交換平台', tpl, info.format)
const zip = await JSZip.loadAsync(out)
const doc = await zip.file('word/document.xml').async('string')
const settings = await zip.file('word/settings.xml').async('string')
const after = await readDocx(out)
ok('封面保留，題目填進「（請在這裡寫題目）」', () => { assert.ok(after.text.includes('國立範例科技大學') && after.text.includes('校園二手書交換平台')); assert.ok(!after.text.includes('請在這裡寫題目')) })
ok('封面的指導老師表格保留', () => assert.ok(doc.includes('<w:tbl>') && after.text.includes('指導老師')))
ok('摘要寫進樣板的摘要頁，關鍵字也填好', () => { assert.ok(after.text.includes('本專題設計一個依課號配對')); assert.ok(after.text.includes('關鍵字：二手書、交換平台、校園')); assert.ok(!after.text.includes('三百字以內')) })
ok('三個分節都在（封面、i ii 頁碼、正文 1 2 頁碼）', () => { assert.equal((doc.match(/<w:sectPr\b/g) || []).length, 3); assert.ok(doc.includes('w:fmt="lowerRoman"') && doc.includes('w:fmt="decimal"')) })
ok('頁首頁尾保留', () => assert.ok(doc.includes('r:id="rIdH1"') && doc.includes('r:id="rIdF2"')))
ok('目錄保留，打開 Word 會更新', () => { assert.ok(/TOC \\o "1-3" \\h \\z\s*\\u/.test(doc)); assert.ok(settings.includes('<w:updateFields w:val="true"/>')) })
ok('樣板的範例文字被換掉', () => assert.ok(!after.text.includes('範例文字') && after.text.includes('每學期開學')))
ok('章標題照樣板：置中、粗體、16pt、標楷體，並有大綱層級給目錄', () => {
  const p = [...doc.matchAll(/<w:p>(?:(?!<w:p>)[\s\S])*?第一章　緒論[\s\S]*?<\/w:p>/g)].pop()[0]
  assert.ok(p.includes('<w:jc w:val="center"/>') && p.includes('<w:b/>') && p.includes('<w:sz w:val="32"/>') && p.includes('w:eastAsia="標楷體"') && p.includes('<w:outlineLvl w:val="0"/>'))
})
ok('節標題照樣板：粗體 14pt，大綱第二層', () => {
  const p = [...doc.matchAll(/<w:p>(?:(?!<w:p>)[\s\S])*?第一節　研究背景與動機[\s\S]*?<\/w:p>/g)].pop()[0]
  assert.ok(p.includes('<w:b/>') && p.includes('<w:sz w:val="28"/>') && p.includes('<w:outlineLvl w:val="1"/>'))
})
ok('內文沿用樣板 Normal（首行縮排、標楷體 12pt、1.5 倍行距）', () => assert.deepEqual(after.format, { font: '標楷體', sizePt: 12, lineSpacing: 1.5, marginCm: 3 }))
ok('章節順序對', () => assert.deepEqual(after.headings.map((h) => h.text).slice(0, 3), ['第一章　緒論', '第一節　研究背景與動機', '第二章　文獻探討']))
{ const ids = [...doc.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map((m) => m[1]).filter((x) => x !== '901'); const num = await zip.file('word/numbering.xml').async('string')
  ok('每個編號清單各自從 1 開始', () => assert.ok(new Set(ids).size >= 2 && num.includes('startOverride'))) }
ok('表格裡的字沒有首行縮排', () => assert.ok(/<w:tc>(?:(?!<\/w:tc>)[\s\S])*w:firstLineChars="0"/.test(doc)))
if (process.argv[2]) fs.writeFileSync(process.argv[2], out)
// the AI sometimes writes 「關鍵字：…」 at the very end, after the references: it still goes onto the 摘要 page
{
  const late = md.replace('關鍵字：二手書、交換平台、校園\n', '') + '\n\n關鍵字：二手書、交換平台、校園'
  const t = await readDocx(await fillTemplate(late, '校園二手書交換平台', tpl, info.format))
  ok('關鍵字寫在最後也會放回摘要頁，不留在參考文獻後面', () => { assert.ok(t.text.includes('關鍵字：二手書、交換平台、校園')); assert.ok(!t.text.includes('三到五個')); assert.equal(t.text.split('二手書、交換平台、校園').length, 2) })
}
ok('APA 參考文獻的 *書名* 變斜體，不留星號；乘號式的「a * b」不受影響', () => {
  const x = markdownToBody('Anthropic. (n.d.). *Claude Code*. https://example.com\n\n3 * 4 = 12')
  assert.ok(x.includes('<w:i/></w:rPr><w:t xml:space="preserve">Claude Code</w:t>')); assert.ok(!x.includes('*Claude')); assert.ok(x.includes('3 * 4 = 12'))
})
console.log(`${pass} passed, ${fail} failed`)
process.exitCode = fail ? 1 : 0
