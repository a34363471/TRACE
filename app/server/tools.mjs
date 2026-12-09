// 小工具: four things that run on THIS computer (nothing is uploaded, no AI service is called, no tokens):
//   music      — background music from a description (ACE-Step 1.5, NVIDIA GPU)
//   image      — draw a picture from a sentence, or change pictures the user gives (ComfyUI + Qwen-Image-Edit-2511, NVIDIA GPU;
//                ComfyUI is started if it is not running)
//   speak      — read a sentence aloud in the user's own recorded voice (Qwen3-TTS voice clone)
//   transcribe — speech in a recording or video -> text (faster-whisper, CPU)
// One job at a time. Each result lives in <toolsDir>/<id>/ with meta.json; deleting goes to the Recycle Bin (caller).
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { proc } from './video/topic.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const COMFY = 'http://127.0.0.1:8188'
export const TOOL_KINDS = { music: 'AI 配樂', image: '生圖・改圖', speak: '用我的聲音唸', transcribe: '語音轉文字' }

// ComfyUI graph for Qwen-Image-Edit-2511 with the 4-step Lightning LoRA (same as C:/AI/work/gen.py, which was tested on this PC)
function imageGraph(prompt, images, seed, w, h) {
  const g = {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_fp8mixed.safetensors', weight_dtype: 'default' } },
    clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } },
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    lora: { class_type: 'LoraLoaderModelOnly', inputs: { model: ['unet', 0], lora_name: 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', strength_model: 1.0 } },
    msa: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['lora', 0], shift: 3.1 } },
    cfgn: { class_type: 'CFGNorm', inputs: { model: ['msa', 0], strength: 1.0 } },
    lat: { class_type: 'EmptySD3LatentImage', inputs: { width: w, height: h, batch_size: 1 } },
  }
  const pos = { clip: ['clip', 0], prompt, vae: ['vae', 0] }, neg = { clip: ['clip', 0], prompt: 'blurry, low quality, extra limbs, deformed hands, text, watermark', vae: ['vae', 0] }
  images.slice(0, 3).forEach((name, i) => { g[`load${i + 1}`] = { class_type: 'LoadImage', inputs: { image: name } }; pos[`image${i + 1}`] = neg[`image${i + 1}`] = [`load${i + 1}`, 0] })
  g.pos = { class_type: 'TextEncodeQwenImageEditPlus', inputs: pos }
  g.neg = { class_type: 'TextEncodeQwenImageEditPlus', inputs: neg }
  g.posm = { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['pos', 0], reference_latents_method: 'index_timestep_zero' } }
  g.negm = { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['neg', 0], reference_latents_method: 'index_timestep_zero' } }
  g.ks = { class_type: 'KSampler', inputs: { model: ['cfgn', 0], positive: ['posm', 0], negative: ['negm', 0], latent_image: ['lat', 0], seed, steps: 4, cfg: 1.0, sampler_name: 'euler', scheduler: 'simple', denoise: 1.0 } }
  g.dec = { class_type: 'VAEDecode', inputs: { samples: ['ks', 0], vae: ['vae', 0] } }
  g.save = { class_type: 'SaveImage', inputs: { images: ['dec', 0], filename_prefix: 'trace' } }
  return g
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const comfyUp = () => fetch(COMFY + '/system_stats', { signal: AbortSignal.timeout(2000) }).then((r) => r.ok).catch(() => false)

export function makeToolJobs({ toolsDir, voiceProfile, pronFile = '', ttsDir = () => process.env.TRACE_TTS_DIR || 'C:/AI/tools/qwen-tts',
  aceDir = () => process.env.TRACE_ACE_DIR || 'C:/AI/tools/ace-step', comfyDir = () => path.join(process.env.TRACE_AI_DIR || 'C:/AI', 'ComfyUI_windows_portable') }) {
  fs.mkdirSync(toolsDir, { recursive: true })
  let active = null, child = null, stopped = false
  const metaFile = (id) => path.join(toolsDir, id, 'meta.json')
  const save = (id, patch) => fs.writeFileSync(metaFile(id), JSON.stringify({ ...readJSON(metaFile(id), {}), ...patch }, null, 2))

  /** What this PC can do right now, with an honest reason when it cannot. */
  function ready() {
    const ace = fs.existsSync(path.join(aceDir(), '.venv', 'Scripts', 'python.exe'))
    const tts = fs.existsSync(path.join(ttsDir(), 'venv', 'Scripts', 'python.exe'))
    const comfy = fs.existsSync(path.join(comfyDir(), 'ComfyUI', 'models', 'diffusion_models', 'qwen_image_edit_2511_fp8mixed.safetensors'))
    return {
      music: ace ? { ok: true } : { ok: false, why: '這台電腦沒有裝 ACE-Step（需要 NVIDIA 顯示卡）' },
      image: comfy ? { ok: true } : { ok: false, why: '這台電腦沒有裝 ComfyUI＋Qwen-Image-Edit（需要 16 GB 顯示卡）' },
      speak: !tts ? { ok: false, why: '這台電腦沒有裝聲音模型 Qwen3-TTS（需要 NVIDIA 顯示卡）' } : !voiceProfile() ? { ok: false, why: '還沒有錄你的聲音（在上面「錄我的聲音」）' } : { ok: true },
      transcribe: { ok: true, note: '需要 Python 和 faster-whisper；沒有的話會告訴你' },
    }
  }

  async function music(id, dir, b) {
    const spec = { name: 'music', caption: b.prompt, duration: b.seconds, steps: 8, seed: -1 }
    const py = path.join(aceDir(), '.venv', 'Scripts', 'python.exe')
    const r = await proc(py, [path.join(HERE, 'music', 'ace_gen.py'), dir, JSON.stringify(spec)], { env: { TRACE_ACE_DIR: aceDir() }, timeout: 1200000, onChild: (c) => (child = c) })
    if (!fs.existsSync(path.join(dir, 'music.wav'))) throw new Error('配樂沒有做出來：' + r.out.split('\n').filter((l) => /error|Error|ERROR/.test(l)).slice(-2).join(' ').slice(0, 300))
    const m = await proc('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'music.wav'), '-b:a', '192k', path.join(dir, 'music.mp3')])
    if (m.ok) fs.rmSync(path.join(dir, 'music.wav'), { force: true })
    return { file: m.ok ? 'music.mp3' : 'music.wav' }
  }

  async function image(id, dir, b) {
    if (!(await comfyUp())) {
      save(id, { progress: '啟動 ComfyUI（第一次大約 1 分鐘；會跳出一個黑色視窗，那是生圖程式，畫圖時不要關）' })
      const bat = path.join(comfyDir(), 'run_nvidia_gpu.bat')
      if (!fs.existsSync(bat)) throw new Error('找不到 ComfyUI 的啟動檔。')
      spawn('cmd.exe', ['/c', 'start', '"ComfyUI"', '/min', bat], { cwd: comfyDir(), detached: true, stdio: 'ignore', windowsHide: false, windowsVerbatimArguments: true }).unref()
      for (let i = 0; i < 120 && !(await comfyUp()); i++) { if (stopped) throw new Error('已停止。'); await sleep(2000) }
      if (!(await comfyUp())) throw new Error('ComfyUI 4 分鐘內沒有啟動，請到「能做什麼 → AI 模型」按「啟動」看看黑色視窗裡的訊息。')
    }
    save(id, { progress: '送出圖片' })
    const sizes = { square: [1024, 1024], wide: [1344, 768], tall: [768, 1344] }
    const [w, h] = sizes[b.size] || sizes.square
    const prompt = b.prompt
    const names = []
    for (const f of fs.readdirSync(dir).filter((x) => /^in\d\./.test(x)).sort()) {
      const form = new FormData(); form.append('image', new Blob([fs.readFileSync(path.join(dir, f))]), `trace-${id}-${f}`); form.append('overwrite', 'true')
      const r = await fetch(COMFY + '/upload/image', { method: 'POST', body: form }).then((x) => x.json())
      names.push(r.name)
    }
    // count = how many pictures this job makes, one after another (each with its own random seed); the model stays loaded between them
    const n = Math.max(1, Math.floor(Number(b.count)) || 1)
    const made = [], raws = [], seeds = []
    for (let k = 1; k <= n; k++) {
      const label = n > 1 ? `第 ${k}／${n} 張：` : ''
      save(id, { progress: label + '送出圖片' })
      // a fixed seed (from a saved recipe) makes the same picture again; otherwise a new random seed, which is written down
      const seed = b.seed !== undefined && k === 1 ? Number(b.seed) : Math.floor(Math.random() * 2 ** 31)
      seeds.push(seed)
      const q = await fetch(COMFY + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: imageGraph(prompt, names, seed, w, h) }) }).then((x) => x.json())
      if (!q.prompt_id) throw new Error('ComfyUI 不接受這個工作：' + JSON.stringify(q.error || q).slice(0, 300))
      save(id, { progress: label + '畫圖中（第一次要載入模型，比較久）' })
      const name = k === 1 ? 'image.png' : `image-${k}.png`
      await fetchImage(q.prompt_id, path.join(dir, name))
      raws.push(name)
      // the picture the user sees: background made transparent (kept next to the original); if that fails, the original stays
      const cut = name.replace(/\.png$/, '-cut.png')
      const c = await proc('python', [path.join(HERE, 'cutout.py'), path.join(dir, name), path.join(dir, cut)]).catch(() => ({ ok: false }))
      made.push(c.ok && fs.existsSync(path.join(dir, cut)) ? cut : name)
      save(id, { file: made[0], files: [...made], raw: [...raws], seeds: [...seeds] })
    }
    return { file: made[0], files: made, raw: raws, seeds }
  }

  /** wait for one ComfyUI run to finish and save its picture to target */
  async function fetchImage(promptId, target) {
    for (let i = 0; i < 900; i++) {
      if (stopped) throw new Error('已停止。')
      const hist = await fetch(`${COMFY}/history/${promptId}`).then((x) => x.json()).catch(() => ({}))
      const job = hist[promptId]
      if (job) {
        if (job.status?.status_str === 'error') throw new Error('ComfyUI 出錯：' + JSON.stringify(job.status.messages).slice(0, 300))
        const im = job.outputs?.save?.images?.[0]
        if (!im) throw new Error('ComfyUI 沒有產出圖片。')
        const buf = Buffer.from(await fetch(`${COMFY}/view?` + new URLSearchParams({ filename: im.filename, subfolder: im.subfolder, type: im.type })).then((x) => x.arrayBuffer()))
        fs.writeFileSync(target, buf)
        return
      }
      await sleep(1000)
    }
    throw new Error('15 分鐘內沒有畫完。')
  }

  async function speak(id, dir, b) {
    const vp = voiceProfile(b.voiceId)
    if (!vp) throw new Error('還沒有錄音，或選的聲音找不到了。')
    fs.copyFileSync(vp.ref, path.join(dir, 'ref.wav'))
    fs.mkdirSync(path.join(dir, 'vo'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify({ voice: { ref: 'ref.wav', refText: vp.text }, lines: [{ say: b.text }] }))
    // three takes, then the clearest one by speech recognition (same as the video voice-over): a single take is sometimes mumbled
    const py = path.join(ttsDir(), 'venv', 'Scripts', 'python.exe')
    await proc('python', [path.join(HERE, 'video', 'say.py'), dir, pronFile], { onChild: (c) => (child = c) })
    save(id, { progress: '用你的聲音唸三次（第一次要載入聲音模型）' })
    const r = await proc(py, [path.join(HERE, 'video', 'tts.py'), dir, '3'], { env: { TRACE_TTS_DIR: ttsDir() }, timeout: 900000, onChild: (c) => (child = c) })
    if (!fs.existsSync(path.join(dir, 'vo', 'line00_v0.wav'))) throw new Error('聲音模型沒有唸出來：' + r.out.split('\n').slice(-2).join(' ').slice(0, 300))
    save(id, { progress: '挑最清楚的一次' })
    const pk = await proc('python', [path.join(HERE, 'video', 'pick.py'), dir], { timeout: 600000, onChild: (c) => (child = c) })
    const timing = readJSON(path.join(dir, 'timing.json'))
    const out = fs.existsSync(path.join(dir, 'vo', 'voice.wav')) ? path.join(dir, 'vo', 'voice.wav') : path.join(dir, 'vo', 'line00_v0.wav')
    fs.renameSync(out, path.join(dir, 'speak.wav'))
    for (const f of ['ref.wav', 'script.json', 'timing.json']) fs.rmSync(path.join(dir, f), { force: true })
    fs.rmSync(path.join(dir, 'vo'), { recursive: true, force: true })
    const m = timing?.lines?.[0]
    return { file: 'speak.wav', match: m ? m.match : null, heard: m ? m.heard : (pk.ok ? null : '沒有語音辨識，用第一次唸的') }
  }

  async function transcribe(id, dir) {
    const src = fs.readdirSync(dir).find((x) => /^in\d\./.test(x))
    const r = await proc('python', [path.join(HERE, 'deck', 'transcribe.py'), path.join(dir, src)], { timeout: 1800000, onChild: (c) => (child = c) })
    const text = r.out.split('\n').filter((l) => !/^\[|warn|Warning|Traceback|File "/i.test(l)).join('\n').trim()
    if (!r.ok || !text) throw new Error(/faster_whisper|No module/.test(r.out) ? '這台電腦沒有 faster-whisper（pip install faster-whisper）。' : '聽不到說話，或檔案讀不懂。')
    fs.writeFileSync(path.join(dir, 'text.txt'), text)
    fs.rmSync(path.join(dir, src), { force: true }) // the recording itself is not kept twice
    return { file: 'text.txt', text }
  }

  async function run(id) {
    active = id; stopped = false
    const dir = path.join(toolsDir, id), m = readJSON(metaFile(id))
    const t0 = Date.now()
    try {
      const out = await ({ music, image, speak, transcribe })[m.kind](id, dir, m.brief)
      save(id, { status: 'ready', progress: null, ...out, seconds: Math.round((Date.now() - t0) / 1000) })
    } catch (e) {
      save(id, { status: 'error', progress: null, error: String(e.message || e) })
    } finally { active = null; child = null }
  }

  return {
    get active() { return active },
    ready,
    list() {
      return fs.readdirSync(toolsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => ({ id: e.name, ...readJSON(metaFile(e.name), {}) }))
        .filter((x) => x.kind).map((x) => ({ ...x, // a finished result whose file was deleted outside TRACE: only then may it be made again
          missing: x.status === 'ready' && !!x.file && !fs.existsSync(path.join(toolsDir, x.id, x.file)) }))
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    },
    /** brief: music { prompt, seconds } / image { prompt, size } / speak { text } / transcribe {}; files: [{ name, buf }] for image and transcribe */
    start(kind, brief, files = []) {
      if (!TOOL_KINDS[kind]) return { ok: false, error: '沒有這個工具。' }
      if (active) return { ok: false, error: '另一個工具還在做，請等它完成。' }
      const can = ready()[kind]
      if (!can.ok) return { ok: false, error: can.why }
      const id = `${kind}-${Date.now().toString(36)}`, dir = path.join(toolsDir, id)
      fs.mkdirSync(dir, { recursive: true })
      files.slice(0, 3).forEach((f, i) => fs.writeFileSync(path.join(dir, `in${i + 1}${path.extname(f.name).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin'}`), f.buf))
      fs.writeFileSync(metaFile(id), JSON.stringify({ kind, brief, status: 'running', progress: '準備中', at: new Date().toISOString() }, null, 2))
      run(id)
      return { ok: true, id }
    },
    stop() {
      if (!active) return false
      stopped = true
      if (child?.pid) try { spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }) } catch { /* already gone */ }
      return true
    },
    recover() { for (const x of this.list()) if (x.status === 'running') save(x.id, { status: 'error', progress: null, error: 'TRACE 重新啟動時這個還沒做完，請再做一次。' }) },
    inside: (id, file) => { const f = path.resolve(toolsDir, id, file || ''); return f.startsWith(path.resolve(toolsDir) + path.sep) ? f : null },
  }
}
