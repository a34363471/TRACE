// A deliberately awkward 專題報告 template, built in code so the test does not depend on Word:
// cover page with a table and no page number, a front-matter section (摘要, 目錄 with a TOC field) numbered i, ii…,
// chapter titles typed by hand (「第一章　緒論」, no heading style) with direct formatting, 標楷體 12 pt 1.5 lines with a
// 2-character first-line indent, a header on body pages, PAGE fields in the footers, 3 cm left margin for binding.
import JSZip from 'jszip'

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
const KAI = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體"/>'
const p = (text, { jc, b, sz, ind = true, extraP = '' } = {}) => `<w:p><w:pPr>${extraP}${ind ? '' : '<w:ind w:firstLineChars="0" w:firstLine="0"/>'}${jc ? `<w:jc w:val="${jc}"/>` : ''}</w:pPr>` +
  `<w:r><w:rPr>${KAI}${b ? '<w:b/>' : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
const chapter = (t) => p(t, { jc: 'center', b: true, sz: 32, ind: false, extraP: '<w:spacing w:before="240" w:after="240"/>' })
const section = (t) => p(t, { b: true, sz: 28, ind: false })
const cell = (t, w) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${p(t, { jc: 'center', sz: 28, ind: false })}</w:tc>`
const pgMar = '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1418" w:bottom="1440" w:left="1701" w:header="851" w:footer="851" w:gutter="0"/>'

export async function thesisTemplate() {
  const cover = [
    p('國立範例科技大學', { jc: 'center', b: true, sz: 44, ind: false }),
    p('資訊管理系', { jc: 'center', sz: 36, ind: false }),
    p('實務專題報告', { jc: 'center', b: true, sz: 40, ind: false, extraP: '<w:spacing w:before="1200" w:after="1200"/>' }),
    p('（請在這裡寫題目）', { jc: 'center', b: true, sz: 36, ind: false }),
    `<w:tbl><w:tblPr><w:jc w:val="center"/><w:tblW w:w="6000" w:type="dxa"/><w:tblBorders><w:insideH w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="2400"/><w:gridCol w:w="3600"/></w:tblGrid>` +
      `<w:tr>${cell('指導老師', 2400)}${cell('（姓名）', 3600)}</w:tr><w:tr>${cell('專題學生', 2400)}${cell('（姓名、學號）', 3600)}</w:tr></w:tbl>`,
    p('中華民國一一五年十二月', { jc: 'center', sz: 32, ind: false, extraP: '<w:spacing w:before="1200"/>' }),
    // end of section 1: cover, no footer, no page number
    `<w:p><w:pPr><w:sectPr>${pgMar}<w:titlePg/></w:sectPr></w:pPr></w:p>`,
  ]
  const front = [
    chapter('摘要'),
    p('（請在這裡寫三百字以內的摘要。）'),
    p('關鍵字：（三到五個）', { ind: false }),
    `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`,
    chapter('目錄'),
    `<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>（目錄會在 Word 更新功能變數後出現）</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`,
    // end of section 2: front matter numbered i, ii, iii
    `<w:p><w:pPr><w:sectPr><w:footerReference w:type="default" r:id="rIdF1"/>${pgMar}<w:pgNumType w:fmt="lowerRoman" w:start="1"/></w:sectPr></w:pPr></w:p>`,
  ]
  const body = [
    chapter('第一章　緒論'),
    section('第一節　研究背景與動機'),
    p('（範例文字：請說明研究背景。這一段會被替換。）'),
    section('第二節　研究目的'),
    p('（範例文字。）'),
    chapter('第二章　文獻探討'),
    p('（範例文字。）'),
    chapter('第三章　研究方法'),
    p('（範例文字。）'),
    chapter('參考文獻'),
    p('（APA 格式）', { ind: false }),
  ]
  const lastSect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdH1"/><w:footerReference w:type="default" r:id="rIdF2"/>${pgMar}<w:pgNumType w:fmt="decimal" w:start="1"/></w:sectPr>`
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${[...cover, ...front, ...body].join('')}${lastSect}</w:body></w:document>`
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${KAI}<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:ind w:firstLineChars="200" w:firstLine="480"/><w:jc w:val="both"/></w:pPr><w:rPr>${KAI}<w:sz w:val="24"/></w:rPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:jc w:val="right"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style></w:styles>`
  const pageField = `<w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
    '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/footer2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>')
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSet" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
    '<Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdF1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdF2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer2.xml"/></Relationships>')
  zip.file('word/document.xml', document)
  zip.file('word/styles.xml', styles)
  zip.file('word/settings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}><w:defaultTabStop w:val="480"/></w:settings>`)
  zip.file('word/header1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W}><w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr><w:r><w:t>國立範例科技大學　實務專題報告</w:t></w:r></w:p></w:hdr>`)
  zip.file('word/footer1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}>${pageField}</w:ftr>`)
  zip.file('word/footer2.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}>${pageField}</w:ftr>`)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
