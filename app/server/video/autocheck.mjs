// Automatic check of a finished video, run on this PC inside the same job the user started (no AI, no background job).
// Every check says what it measured; a check that cannot run says so (ok: null) instead of guessing.
// Results go to the 招式庫: the techniques the video used gain or lose points without the user having to watch.
import { spawn } from 'node:child_process'

const ff = (args) => new Promise((resolve) => {
  const c = spawn('ffmpeg', args, { windowsHide: true }); let err = ''
  c.stderr.on('data', (d) => { err += d; if (err.length > 2e6) err = err.slice(-1e6) })
  c.on('close', () => resolve(err)); c.on('error', () => resolve(null))
})
const r1 = (x) => Math.round(x * 10) / 10

/**
 * video: path of the MP4. duration: seconds.
 * captions: [{ t, inside: bool }] measured on the stage page (null when the cut has no drawn captions).
 * lines: spoken lines [{ start, end, match }] (match = speech recognition vs the script, from the voice step) or null.
 * target: { avgLine } of the learned style this cut follows, or null.
 */
export async function autoCheck({ video, duration, captions = null, lines = null, target = null }) {
  const checks = []
  const add = (id, name, ok, detail) => checks.push({ id, name, ok, detail })

  // 1. black screens and long freezes, one decode
  const log = await ff(['-hide_banner', '-i', video, '-vf', 'blackdetect=d=0.4:pix_th=0.08,freezedetect=n=0.003:d=6', '-an', '-f', 'null', '-'])
  if (log == null) { add('black', '黑畫面', null, '這台電腦沒有 ffmpeg，沒辦法檢查'); add('freeze', '畫面停太久', null, '沒有 ffmpeg') } else {
    const blacks = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]])
      .filter(([a, b]) => a > 0.3 && b < duration - 0.3) // a fade in or out at the very ends is fine
    add('black', '黑畫面', blacks.length === 0, blacks.length ? `有 ${blacks.length} 段黑畫面：${blacks.slice(0, 4).map(([a, b]) => `${r1(a)}～${r1(b)} 秒`).join('、')}` : '沒有黑畫面')
    const starts = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1])
    const ends = [...log.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => +m[1])
    const frozen = starts.map((a, i) => [a, ends[i] ?? duration]).filter(([a, b]) => b - a >= 6 && b < duration - 0.5)
    add('freeze', '畫面停太久', frozen.length === 0, frozen.length ? `有 ${frozen.length} 段超過 6 秒沒動：${frozen.slice(0, 4).map(([a, b]) => `${r1(a)}～${r1(b)} 秒`).join('、')}` : '沒有超過 6 秒不動的地方')
  }

  // 2. loudness: the voice (or music) must be clear, not too quiet and not clipping
  const vol = await ff(['-hide_banner', '-i', video, '-vn', '-af', 'volumedetect', '-f', 'null', '-'])
  const mean = vol && vol.match(/mean_volume: (-?[\d.]+) dB/), max = vol && vol.match(/max_volume: (-?[\d.]+) dB/)
  if (!mean) add('loud', '音量', null, '影片沒有聲音，或量不到')
  else {
    const m = +mean[1], x = +max[1]
    const ok = m >= -30 && m <= -10 && x < -0.1
    add('loud', '音量', ok, `平均 ${r1(m)} dB、最大 ${r1(x)} dB` + (m < -30 ? '：太小聲' : m > -10 ? '：太大聲' : x >= -0.1 ? '：有爆音' : '：清楚、沒有爆音'))
  }

  // 3. did the voice say the script? (speech recognition already ran when the voice was made; nothing runs twice)
  const scored = (lines || []).filter((l) => typeof l.match === 'number')
  if (!scored.length) add('stt', '旁白對不對得上台詞', null, lines ? '這次沒有語音辨識的結果' : '這支沒有旁白')
  else {
    const avg = scored.reduce((a, l) => a + l.match, 0) / scored.length, weak = scored.filter((l) => l.match < 0.7).length
    add('stt', '旁白對不對得上台詞', avg >= 0.85 && weak <= Math.max(1, scored.length * 0.1), `語音辨識和台詞平均吻合 ${Math.round(avg * 100)}%，${weak ? `${weak} 句低於 70%` : '每句都在 70% 以上'}`)
  }

  // 4. captions inside the frame (measured on the drawn page at each line)
  if (!captions) add('captions', '字幕和畫面元素在畫面裡', null, '這種剪法沒有畫上去的字幕')
  else {
    const out = captions.filter((c) => !c.inside)
    add('captions', '字幕和畫面元素在畫面裡', out.length === 0, out.length ? `${out.length} 句的字幕或畫面元素超出畫面、被切掉（${out.slice(0, 4).map((c) => `${r1(c.t)} 秒`).join('、')}）` : `${captions.length} 句的字幕和元素都在畫面裡`)
  }

  // 5. rhythm against the learned style of this cut
  const spoken = (lines || []).filter((l) => l.end > l.start)
  if (!target?.avgLine || !spoken.length) add('rhythm', '節奏和學到的風格比', null, !target?.avgLine ? '這種剪法學到的風格還沒有量到節奏' : '這支沒有旁白，量不到節奏')
  else {
    const avg = spoken.reduce((a, l) => a + (l.end - l.start), 0) / spoken.length, diff = (avg - target.avgLine) / target.avgLine
    add('rhythm', '節奏和學到的風格比', Math.abs(diff) <= 0.4, `一句平均 ${r1(avg)} 秒，學到的風格是 ${r1(target.avgLine)} 秒（${diff >= 0 ? '慢' : '快'} ${Math.round(Math.abs(diff) * 100)}%）`)
  }

  const ran = checks.filter((c) => c.ok !== null)
  return { checks, passed: ran.filter((c) => c.ok).length, ran: ran.length }
}
