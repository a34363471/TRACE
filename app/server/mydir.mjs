// The user's own folder: 我的檔案/ beside the code (gitignored). Everything a user puts in or takes out is here.
// Created on first start, so a fresh install needs no manual setup.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MY_FOLDERS = ['1_放參考影片', '2_放要剪的素材', '3_放文件和照片', '4_做好的作品', '5_製作筆記']

const GUIDE = `TRACE：你的檔案都在這裡

  1_放參考影片      想讓 AI 學剪法、風格的影片
  2_放要剪的素材    要剪輯的影片、錄音
  3_放文件和照片    作業、Word、PDF、照片
  4_做好的作品      成品
  5_製作筆記        怎麼做的紀錄（AI 在管）

放進資料夾，是給 Claude／Codex 對話看的，請告訴它檔名和你想做什麼。
要讓 TRACE APP 自己分析影片，目前仍要在 APP 裡上傳：做影片 → 學到的風格。
`

// Test servers (TRACE_DATA_DIR set) keep their folder inside the test data, never in the real one.
export function myDir(env = process.env) {
  const dir = env.TRACE_MY_DIR || (env.TRACE_DATA_DIR ? path.join(env.TRACE_DATA_DIR, 'my') : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '我的檔案'))
  try {
    for (const f of MY_FOLDERS) fs.mkdirSync(path.join(dir, f), { recursive: true })
    const guide = path.join(dir, '先看這裡.txt')
    if (!fs.existsSync(guide)) fs.writeFileSync(guide, '\ufeff' + GUIDE.replace(/\n/g, '\r\n'))
  } catch (e) { console.error('[TRACE] 無法建立使用者資料夾', dir, e.message) }
  return dir
}
