// UI regression in headless Chrome (no AI calls). Needs the server running and `npm run build` done.
// node tests/ui.mjs [screenshotDir]
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// Safety: this suite creates records through the UI, so it only runs against a separate test server (see regression.mjs).
if (!process.env.TRACE_DATA_DIR || !process.env.TRACE_PORT || process.env.TRACE_PORT === '5320') {
  console.error('拒絕執行：請用測試資料夾啟動另一個 TRACE，並設定 TRACE_PORT 和 TRACE_DATA_DIR。')
  process.exit(2)
}
const PORT = process.env.TRACE_PORT

const OUT = process.argv[2] || path.join(os.tmpdir(), 'trace-ui')
fs.mkdirSync(OUT, { recursive: true })
const results = []
const ok = (n, c, e = '') => results.push([c ? 'PASS' : 'FAIL', n, e])
const w = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  userDataDir: path.join(os.tmpdir(), 'trace-ui-profile'), defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
})
const p = await browser.newPage()
await p.setCacheEnabled(false) // a fresh profile's disk cache sometimes fails to read (ERR_CACHE_READ_FAILURE)
const errors = []
p.on('pageerror', (e) => errors.push(String(e)))
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) throw new Error('missing ' + s); el.click() }, sel)
const clickText = (t) => p.evaluate((t) => { const el = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(t)); if (!el) throw new Error('missing button ' + t); el.click() }, t)
const has = (sel) => p.evaluate((s) => !!document.querySelector(s), sel)
const text = (sel) => p.evaluate((s) => document.querySelector(s)?.textContent || '', sel)

for (const scheme of ['light', 'dark']) {
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }])
  await p.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'networkidle0' })
  await w(1200)
  ok(`[${scheme}] opening curtains show`, await has('.curtains .plate'))
  { const kana = await p.evaluate(() => (document.body.innerText.match(/.{0,20}[\u3040-\u30ff].{0,20}/) || [''])[0])
    ok(`[${scheme}] no Japanese text${kana ? '\uff1a' + kana : ''}`, !kana) }
  await click('.curtains'); await w(1900)
  ok(`[${scheme}] curtains open into the house`, !(await has('.curtains')) && (await has('.app.ready')))
  ok(`[${scheme}] theme follows the computer`, (await p.evaluate(() => document.documentElement.dataset.theme)) === scheme)
  ok(`[${scheme}] 23 interactive objects`, (await p.evaluate(() => document.querySelectorAll('.spot').length)) === 23)
  await p.screenshot({ path: `${OUT}/${scheme}_home.png` })
  // small interaction: lamp off -> bubble
  await click('.spot[aria-label^="檯燈"]'); await w(500)
  ok(`[${scheme}] lamp toggles with a speech bubble`, (await text('.bubble')).includes('燈'))
  // every feature page opens, then Esc closes it
  for (const [label, title] of [['大門', '做影片'], ['書櫃', '能做什麼'], ['電腦桌', '做報告'], ['電視', '成果展示'], ['陽台花台', '小工具'], ['床', '今日總結'], ['衣櫃', '外觀與主題'], ['收納櫃', '做簡報']]) {
    await click(`.spot[aria-label^="${label}"]`); await w(700)
    ok(`[${scheme}] ${label} opens ${title}`, (await text('.page-head h2')) === title)
    if (scheme === 'light') await p.screenshot({ path: `${OUT}/${scheme}_${title}.png` })
    await p.keyboard.press('Escape'); await w(350)
  }
  ok(`[${scheme}] Esc closes the page`, !(await has('.page')))
  await click('.ava'); await w(4500)
  ok(`[${scheme}] settings shows real CLI status`, (await p.evaluate(() => document.querySelectorAll('.prov').length)) === 2 && (await text('.page-body')).includes('AI 服務'))
  await p.screenshot({ path: `${OUT}/${scheme}_settings.png` })
  await p.keyboard.press('Escape'); await w(300)
}

// flows (light): upload -> consent dialog -> cancel; knowledge; project; studio validation; theme button
await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
await p.goto('http://127.0.0.1:' + PORT + '/?skip', { waitUntil: 'networkidle0' }); await w(1200)
// the user removed 匯入參考 from the app (2026-11-26); the skill book replaced the knowledge page
await click('.spot[aria-label^="書櫃"]'); await w(1200)
ok('atlas page loads inside the skill book', await p.evaluate(() => (document.querySelector('iframe.atlas')?.contentDocument?.querySelectorAll('.card').length || 0) === 7))  // 看成品 lists every kind of result TRACE makes (7 since 2026-12-12)
await clickText('全部 Skill'); await w(600)
ok('skill book lists real skills', (await p.evaluate(() => document.querySelectorAll('.bitem').length)) >= 5)
await p.keyboard.press('Escape'); await w(300)

// 做簡報: only the topic is required; every style has a real 5-page sample to look at
await click('.spot[aria-label^="收納櫃"]'); await w(800)
await clickText('＋ 做一份新簡報'); await w(400)
ok('deck form asks only for the topic up front', await p.evaluate(() => document.querySelectorAll('.deckform > label.field input').length === 1 && !!document.querySelector('.deckform details')))
ok('deck form has the reference-file drop zone', await has('.deckform .refdrop'))
await clickText('看全部風格'); await w(800)
ok('style gallery lists all 32 styles in 6 layouts', await p.evaluate(() => document.querySelectorAll('.sgal-card').length === 32 && document.querySelectorAll('.sgal-list h4').length === 6))
ok('every style sample picture loads', await p.evaluate(async () => { const imgs = [...document.querySelectorAll('.sgal-card img')]; imgs.forEach((i) => i.scrollIntoView()); await new Promise((r) => setTimeout(r, 1500)); return imgs.every((i) => i.complete && i.naturalWidth > 0) }))
await p.screenshot({ path: `${OUT}/deck_styles.png` })
await p.evaluate(() => document.querySelector('.sgal-card').click()); await w(600)
ok('a style opens its 10 sample pages', await p.evaluate(() => document.querySelector('.sgal-view iframe')?.getAttribute('src')?.includes('/deck-samples/') && document.querySelectorAll('.sgal-bottom .dots button').length === 10))
await clickText('用這個風格'); await w(500)
ok('the chosen style shows on the form', await p.evaluate(() => !!document.querySelector('.stylepick img')))
await p.keyboard.press('Escape'); await w(300)

// 小工具: recording takes can be deleted and cut on the waveform (a generated file stands in for the microphone)
await click('.spot[aria-label^="陽台花台"]'); await w(800)
ok('tools page has the six tools (問答, 貼圖工作台 added)', (await p.evaluate(() => [...document.querySelectorAll('.tools .tab')].map((t) => t.textContent).join('|'))).split('|').length === 6)
await p.evaluate(async () => {
  const wav = (sec) => { const sr = 16000, n = sr * sec, b = new ArrayBuffer(44 + n * 2), v = new DataView(b); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / sr * 1382) * 9000, true); return new File([b], 'take.wav', { type: 'audio/wav' }) }
  const inp = document.querySelector('.voicebox input[type=file]')
  for (const s of [5, 3]) { const dt = new DataTransfer(); dt.items.add(wav(s)); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)) }
})
ok('two takes recorded', (await p.evaluate(() => document.querySelectorAll('.takes li').length)) === 2)
await p.evaluate(() => document.querySelectorAll('.takes li')[1].querySelector('.link.danger').click()); await w(300)
ok('a take can be deleted', (await p.evaluate(() => document.querySelectorAll('.takes li').length)) === 1)
await p.evaluate(() => document.querySelector('.takes li input[type=radio]').click()); await w(300)
ok('the chosen take shows a waveform with a cut range', await p.evaluate(() => !!document.querySelector('.wave canvas') && document.querySelectorAll('.wave-cut input').length === 2))
ok('waveform fits the page', await p.evaluate(() => document.querySelector('.wave canvas').getBoundingClientRect().width <= document.querySelector('.voicebox').getBoundingClientRect().width))
await p.screenshot({ path: `${OUT}/tools_voice.png` })
// two voices can be saved; the second one is not primary until chosen
const saveVoice = async (name) => {
  await p.evaluate(() => { const box = document.querySelector('.voicebox'); const c = [...box.querySelectorAll('label.accrow')].find((l) => l.textContent.includes('本人')).querySelector('input'); if (!c.checked) c.click() })
  await p.type('.voicebox input[maxlength="20"]', name); await clickText('這段當我的聲音'); await w(2500)
}
const saved = () => p.evaluate(async () => (await (await fetch('/api/voice', { headers: { 'x-trace': '1' } })).json()).voices)
await saveVoice('測試甲'); await saveVoice('測試乙')
let vs = await saved()
ok('two voices saved, the first is primary', vs.length === 2 && vs[0].name === '測試甲' && vs[0].primary && !vs[1].primary)
await clickText('設為主要'); await w(800); vs = await saved()
ok('the other voice can be made primary', vs[1].primary && !vs[0].primary)
await p.keyboard.press('Escape'); await w(300)

await click('.spot[aria-label^="電腦桌"]'); await w(600)
ok('studio button waits for a brief', await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === '先寫大綱')?.disabled === true))
await p.keyboard.press('Escape'); await w(300)

await click('.theme'); await w(800)
ok('sun/moon button switches to night', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark')
await click('.theme'); await w(800)
ok('and back to day', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'light')
await p.evaluate(() => fetch('/api/settings', { method: 'PUT', headers: { 'x-trace': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: 'auto' }) }))

// chat drawer: local file search (no AI call), history, and delete only after the second click
await p.goto('http://127.0.0.1:' + PORT + '/?skip', { waitUntil: 'networkidle0' }); await w(800)
await p.evaluate(() => fetch('/api/refs/upload', { method: 'POST', headers: { 'x-trace': '1', 'x-filename': encodeURIComponent('聊天刪除測試卡.txt') }, body: '測試' }))
await click('.dockhist'); await w(500)
ok('chat drawer opens from the button next to the input', await has('.chatdrawer'))
await p.type('.chatdrawer form input', '幫我找聊天刪除測試卡'); await p.keyboard.press('Enter'); await w(1500)
ok('file search lists the item', (await text('.chatdrawer .citem')).includes('聊天刪除測試卡'))
ok('chat text is at least 17px', await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.cmsg p')).fontSize) >= 17))
const alive = () => p.evaluate(async () => (await (await fetch('/api/refs', { headers: { 'x-trace': '1' } })).json()).some((k) => k.name === '聊天刪除測試卡.txt'))
await clickText('刪除…'); await w(400)
ok('first click only asks', (await alive()) && (await text('.chatdrawer .citem')).includes('回收筒'))
await p.screenshot({ path: `${OUT}/chat_confirm.png` })
await clickText('確定丟到回收筒'); await w(1200)
ok('second click deletes', !(await alive()) && (await text('.chatdrawer .citem')).includes('已經不在了'))
await p.reload({ waitUntil: 'networkidle0' }); await w(800); await click('.dockhist'); await w(800)
ok('history is still there after reload', (await text('.chatdrawer .clog')).includes('幫我找聊天刪除測試卡'))
await clickText('新對話'); await w(500)
ok('new chat starts empty and keeps the old one selectable', (await has('.chint')) && (await has('.cpick option[value="1"]')))
await p.screenshot({ path: `${OUT}/chat_new.png` })

await p.goto('http://127.0.0.1:' + PORT + '/?skip', { waitUntil: 'networkidle0' }); await w(800)
await p.type('.dock input', '我想做簡報'); await p.keyboard.press('Enter'); await w(2500)
ok('「我想做簡報」 opens the deck page (no AI call)', (await text('.page-head h2')) === '做簡報')
await p.keyboard.press('Escape'); await w(300)
await p.type('.dock input', '怎麼錄我的聲音'); await p.keyboard.press('Enter'); await w(2500)
ok('「怎麼錄我的聲音」 opens 小工具 on the voice tab', (await text('.page-head h2')) === '小工具' && (await text('.tools .tab.on')).includes('錄我的聲音'))

ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
for (const [r, n, e] of results) console.log(r, n, e ? `(${e})` : '')
const fails = results.filter((r) => r[0] === 'FAIL').length
console.log(`\n${results.length - fails} passed, ${fails} failed  ·  screenshots: ${OUT}`)
process.exit(fails ? 1 : 0)
