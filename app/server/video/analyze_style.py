"""Learn a video's editing style on this PC (nothing is uploaded): cuts, shot length, caption rhythm, speech speed,
loudness, tempo, palette and a key-frame sheet. Writes style.json and sheet.jpg next to the video.
Run: python analyze_style.py <folder containing source.mp4>
Needs ffmpeg/ffprobe; faster-whisper and librosa are used when installed (otherwise those numbers say "unknown").
"""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

D = sys.argv[1]
SRC = os.path.join(D, 'source.mp4')
out = {'facts': {}, 'unknown': [], 'tracks': {}, 'techniques': []}
seg_times, audio_y = [], None
def step(msg): print('STEP', msg, flush=True)

def run(args):
    return subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='ignore')

step('讀取影片資訊')
p = json.loads(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate', '-of', 'json', SRC]).stdout or '{}')
dur = float(p.get('format', {}).get('duration') or 0)
v = next((s for s in p.get('streams', []) if s.get('codec_type') == 'video'), {})
has_audio = any(s.get('codec_type') == 'audio' for s in p.get('streams', []))
num, den = (v.get('r_frame_rate') or '0/1').split('/')
out['facts'].update({'duration': round(dur, 2), 'width': v.get('width'), 'height': v.get('height'), 'fps': round(float(num) / max(1, float(den)), 2), 'hasAudio': has_audio,
                     'orientation': '直式' if (v.get('height') or 0) > (v.get('width') or 0) else '橫式'})

step('找出畫面切換')
r = run(['ffmpeg', '-v', 'info', '-i', SRC, '-vf', "select='gt(scene,0.25)',showinfo", '-f', 'null', '-'])
cuts = [float(x) for x in re.findall(r'pts_time:([0-9.]+)', r.stderr)]
out['facts'].update({'cuts': len(cuts), 'cutTimes': [round(c, 2) for c in cuts[:200]], 'avgShot': round(dur / (len(cuts) + 1), 2) if dur else None})

step('擷取關鍵畫面')
frames_dir = os.path.join(D, 'frames'); os.makedirs(frames_dir, exist_ok=True)
N = 16
times = [dur * (i + 0.5) / N for i in range(N)]
for i, t in enumerate(times):
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', SRC, '-frames:v', '1', '-vf', 'scale=480:-2', os.path.join(frames_dir, f'{i:02d}.jpg')])
try:
    from PIL import Image, ImageDraw, ImageFont
    ims = [Image.open(os.path.join(frames_dir, f'{i:02d}.jpg')).convert('RGB') for i in range(N) if os.path.exists(os.path.join(frames_dir, f'{i:02d}.jpg'))]
    if ims:
        w, h = 480, int(480 * ims[0].height / ims[0].width); cols = 4; rows = (len(ims) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * w, rows * (h + 22)), '#111'); d = ImageDraw.Draw(sheet)
        try: font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 16)
        except Exception: font = None
        for k, im in enumerate(ims):
            x, y = (k % cols) * w, (k // cols) * (h + 22)
            sheet.paste(im.resize((w, h)), (x, y + 22)); d.text((x + 6, y + 3), f'{int(times[k] // 60)}:{times[k] % 60:04.1f}', fill='#ffd27a', font=font)
        sheet.save(os.path.join(D, 'sheet.jpg'), quality=82)
        # palette: the most common colours across the key frames
        small = Image.new('RGB', (len(ims) * 64, 36))
        for k, im in enumerate(ims): small.paste(im.resize((64, 36)), (k * 64, 0))
        pal = small.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
        colors = sorted(pal.getcolors(), reverse=True)
        rgb = pal.getpalette()
        out['facts']['palette'] = ['#%02x%02x%02x' % tuple(rgb[i * 3:i * 3 + 3]) for _, i in colors[:6]]
except Exception as e:
    out['unknown'].append(f'關鍵畫面總表或配色沒有做出來（{e}）')

if has_audio:
    step('聽口白與節奏')
    wav = os.path.join(D, 'a16.wav')
    run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-ac', '1', '-ar', '16000', wav])
    try:
        import numpy as np, librosa
        y, sr = librosa.load(wav, sr=16000)
        tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
        rms = librosa.feature.rms(y=y)[0]
        db = 20 * np.log10(rms + 1e-9)
        out['facts']['tempoGuess'] = round(float(np.atleast_1d(tempo)[0]), 1)
        audio_y = (y, sr)
        out['facts']['loudnessSpread'] = round(float(np.percentile(db, 90) - np.percentile(db, 30)), 1)
        try:
            os.environ.setdefault('HF_HUB_OFFLINE', '1')
            from faster_whisper import WhisperModel
            segs = list(WhisperModel('small', device='cpu', compute_type='int8').transcribe(y.astype(np.float32), vad_filter=True)[0])
            seg_times = [(s.start, s.end) for s in segs]
            speech = sum(s.end - s.start for s in segs)
            chars = sum(len(re.sub(r'\W', '', s.text)) for s in segs)
            out['facts'].update({'lines': len(segs), 'avgLine': round(speech / max(1, len(segs)), 2), 'speechRatio': round(speech / max(dur, 1), 2),
                                 'charsPerSec': round(chars / max(speech, 1), 1), 'transcript': [{'t': round(s.start, 1), 'text': s.text.strip()} for s in segs[:400]]})
        except Exception as e:
            out['unknown'].append(f'沒有辦法轉逐字稿（{e.__class__.__name__}），口白節奏不知道')
        os.remove(wav)
    except Exception as e:
        out['unknown'].append(f'沒有辦法分析聲音（{e.__class__.__name__}）')
else:
    out['unknown'].append('影片沒有聲音軌')

step('拆解招式與時間軸')
try:
    import breakdown
    vt, vtech = breakdown.visual(SRC, dur, out['facts']['orientation'] == '直式', cuts, line_starts=[a for a, _ in seg_times])
    out['tracks'].update(vt); out['techniques'] += vtech
    if audio_y is not None:
        st, stech = breakdown.sound(audio_y[0], audio_y[1], seg_times, dur, vt.get('pops', []))
        out['tracks'].update(st); out['techniques'] += stech
        if st.get('bgm') is None: out['unknown'].append('旁白幾乎沒有停頓，量不到底下有沒有背景音樂')
    out['techniques'] += breakdown.voice_tech(out['facts'])
except Exception as e:
    out['unknown'].append(f'招式拆解沒有完成（{e.__class__.__name__}: {e}）')

# plain-language rhythm summary (computed, not guessed)
f = out['facts']; tips = []
if f.get('avgLine'): tips.append(f"字幕／口白大約每 {f['avgLine']} 秒換一句")
if f.get('avgShot'): tips.append(f"畫面平均 {f['avgShot']} 秒硬切一次（共 {f['cuts']} 次）" + ('，大多是同一個畫面裡的元素進出' if f['avgShot'] > 6 else ''))
if f.get('charsPerSec'): tips.append(f"口白每秒約 {f['charsPerSec']} 個字" + ('，偏快' if f['charsPerSec'] > 6 else ''))
if f.get('loudnessSpread') is not None: tips.append('音量很平穩' if f['loudnessSpread'] < 12 else '音量起伏明顯')
out['rhythm'] = tips
json.dump(out, open(os.path.join(D, 'style.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
step('完成')
