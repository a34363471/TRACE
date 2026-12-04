// The local AI models on this computer, for the skill book's "AI 模型" page: one plain line on what each does, where it
// is, and buttons that open it. Presence is checked on disk; a model that is not installed says so.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const AI = process.env.TRACE_AI_DIR || 'C:/AI'
const has = (...p) => fs.existsSync(path.join(...p))
const WHISPER = path.join(os.homedir(), '.cache', 'huggingface', 'hub', 'models--Systran--faster-whisper-small')

export const MODELS = [
  {
    id: 'comfyui', zh: '生圖・改圖', name: 'ComfyUI＋Qwen-Image-Edit', where: path.join(AI, 'ComfyUI_windows_portable'),
    installed: () => has(AI, 'ComfyUI_windows_portable', 'ComfyUI', 'models', 'diffusion_models', 'qwen_image_edit_2511_fp8mixed.safetensors'),
    start: 'run_nvidia_gpu.bat', web: 'http://127.0.0.1:8188',
    what: '用一句話生圖，或給一張圖叫它改（換場景、換畫風、做成公仔）。',
    inApp: '小工具（陽台花台）→ 生圖・改圖：寫一句話按「開始畫」，TRACE 會自己開 ComfyUI，不用碰下面的步驟',
    steps: ['（進階，自己操作 ComfyUI 時）按「啟動」，黑色視窗不要關。', '瀏覽器打開後，在範本庫找 Qwen-Image-Edit-2511。', '放圖、寫要改什麼、按執行。'],
    need: 'NVIDIA 顯示卡，建議 16 GB 以上。', guide: 'https://docs.comfy.org/installation/comfyui_portable_windows',
  },
  {
    id: 'ace-step', zh: 'AI 作曲', name: 'ACE-Step 1.5', where: path.join(AI, 'tools', 'ace-step'),
    installed: () => has(AI, 'tools', 'ace-step', '.venv', 'Scripts', 'python.exe'),
    start: 'start_trace.bat', web: 'http://localhost:7860',
    what: '打一句曲風描述，生出一首沒有歌詞的配樂。',
    inApp: '小工具 → AI 配樂（點曲風、選長度、按「做配樂」）；剪片時選「AI 配樂」也會用到',
    steps: ['（進階，自己開 ACE-Step 網頁時）按「啟動」，大約 45 秒後瀏覽器會自己打開。', '按「初始化服務」，生成模式選 Custom。', '用英文寫曲風、勾純音樂、長度填 30，按「生成音樂」。'],
    need: 'NVIDIA 顯示卡，4 GB 以上。', guide: 'https://github.com/ACE-Step/ACE-Step-1.5/blob/main/docs/en/INSTALL.md',
  },
  {
    id: 'qwen-tts', zh: '用你的聲音唸稿', name: 'Qwen3-TTS', where: path.join(AI, 'tools', 'qwen-tts'),
    installed: () => has(AI, 'tools', 'qwen-tts', 'venv', 'Scripts', 'python.exe'),
    what: '錄一段自己的聲音，影片旁白就用你的聲音。聲音不會上傳。',
    inApp: '小工具 → 錄我的聲音（可以錄好幾段、刪掉、剪頭尾），再按「唸出來」試聽',
    steps: ['不用另外開。錄 10～30 秒、照著畫面上的句子唸。', '每句會唸三次，TRACE 用語音辨識挑最清楚的一次。'],
    need: 'NVIDIA 顯示卡，6 GB 以上。', guide: 'https://github.com/QwenLM/Qwen3-TTS',
  },
  {
    id: 'whisper', zh: '語音變文字', name: 'faster-whisper', where: WHISPER,
    installed: () => fs.existsSync(WHISPER),
    what: '把錄音或影片裡說的話變成逐字稿和字幕。同音字可能打錯。',
    inApp: '小工具 → 語音轉文字；剪講話影片、簡報的參考檔（錄音、影片）也會自動用',
    steps: ['不用另外開。'],
    need: '不需要顯示卡。', guide: 'https://github.com/SYSTRAN/faster-whisper',
  },
]

// what a button may open: only the fixed folders and start files above, never a path sent by the page
export function modelTarget(id, what) {
  const m = MODELS.find((x) => x.id === id)
  if (!m) return null
  const file = what === 'start' && m.start ? path.join(m.where, m.start) : what === 'folder' ? m.where : null
  return file && fs.existsSync(file) ? path.resolve(file) : null
}

export function modelList() {
  return MODELS.map(({ installed, ...m }) => ({ ...m, where: path.resolve(m.where), installed: !!installed(), canStart: !!modelTarget(m.id, 'start') }))
}
