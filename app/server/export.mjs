// A text work as plain text (for Notepad), Word (in the template's format when one was attached) or PDF
// (made from that Word file by LibreOffice on this PC, so the template's look is kept).
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

/** Markdown marks removed; headings, lists and tables stay readable. BOM + CRLF so Windows Notepad shows it right. */
export function mdToText(md) {
  const out = String(md || '').replace(/\r\n/g, '\n').split('\n').filter((l) => !/^\s*(```|~~~)/.test(l) && !/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/.test(l)).map((l) => {
    let s = l.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/^\s*>\s?/, '').replace(/^(\s*)[-*+]\s+/, '$1・')
    if (/^\s*\|.*\|\s*$/.test(s)) s = s.trim().slice(1, -1).split('|').map((c) => c.trim()).join('\t')
    return s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1（$2）')
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1')
  })
  return '﻿' + out.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n').trim() + '\r\n'
}

export function makeExporter({ reports, soffice, previewDir }) {
  return async function outputFile(id, o, format) {
    if (format === 'txt') return Buffer.from(mdToText(o.content), 'utf8')
    const docx = await reports.exportDocx(id, o.content, o.title)
    if (format === 'docx') return docx
    if (!soffice) throw new Error('這台電腦沒有 LibreOffice，做不出 PDF。請下載 Word，在 Word 裡另存成 PDF。')
    fs.mkdirSync(previewDir, { recursive: true })
    const dir = fs.mkdtempSync(path.join(previewDir, 'pdf-'))
    try {
      fs.writeFileSync(path.join(dir, 'doc.docx'), docx)
      await new Promise((ok) => { const c = spawn(soffice, ['--headless', '--convert-to', 'pdf', '--outdir', dir, path.join(dir, 'doc.docx')], { windowsHide: true }); c.on('close', ok); c.on('error', ok) })
      const pdf = path.join(dir, 'doc.pdf')
      if (!fs.existsSync(pdf)) throw new Error('轉成 PDF 失敗，請改下載 Word。')
      return fs.readFileSync(pdf)
    } finally { fs.rmSync(dir, { recursive: true, force: true }) } // only the temporary folder made just above
  }
}
