"""Analyse the user's footage for 「幫我剪片」 on this PC (nothing is uploaded).
Run: python analyze_edit.py <job folder>   (reads edit.json, writes analysis.json and thumbs/)
- every clip: length, size, fps, loudness envelope, the strongest sound hit ("peak", e.g. the kill shot), motion per second
- talk mode: speech segments with text (faster-whisper)
- vlog mode: the liveliest window of each clip
- music: tempo, beat and downbeat times (librosa)
"""
import json, os, subprocess, sys
import numpy as np

D = sys.argv[1]
E = json.load(open(os.path.join(D, 'edit.json'), encoding='utf-8'))
MODE = E['mode']
def step(msg): print('STEP', msg, flush=True)
def run(args, **kw): return subprocess.run(args, capture_output=True, **kw)

def probe(f):
    p = json.loads(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate', '-of', 'json', f], text=True, encoding='utf-8').stdout or '{}')
    v = next((s for s in p.get('streams', []) if s.get('codec_type') == 'video'), {})
    num, den = (v.get('r_frame_rate') or '30/1').split('/')
    return {'duration': float(p.get('format', {}).get('duration') or 0), 'width': v.get('width'), 'height': v.get('height'),
            'fps': round(float(num) / max(1.0, float(den)), 3), 'hasAudio': any(s.get('codec_type') == 'audio' for s in p.get('streams', []))}

def audio(f, sr=22050):
    raw = run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-']).stdout
    return np.frombuffer(raw, dtype=np.float32), sr

def motion(f, fps=5):
    raw = run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={fps},scale=64:36,format=gray', '-f', 'rawvideo', '-']).stdout
    fr = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 36, 64).astype(np.float32)
    if len(fr) < 2: return np.zeros(1), fps
    return np.concatenate([[0], np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))]), fps

def attack(y, sr, t, win=0.06, low=False):
    """The exact moment a hit starts near t: where the (low-passed) loudness rises fastest, at ~3 ms resolution."""
    a, b = max(0, int((t - win) * sr)), min(len(y), int((t + win) * sr))
    seg = y[a:b]
    if len(seg) < 256: return t
    if low: seg = np.convolve(seg, np.ones(110) / 110, 'same')  # crude low-pass: keep the kick, drop the hi-hat
    hop = 64; e = np.sqrt(np.convolve(seg ** 2, np.ones(256) / 256, 'same')[::hop])
    k = int(np.argmax(np.diff(e))) if len(e) > 1 else 0
    return a / sr + (k + 0.5) * hop / sr

def find_kills(f, dur, y, sr, fps=20):
    """Many kills in one long recording: the kill icon that games such as VALORANT show just under the crosshair.
    A kill = new sharp detail suddenly appearing in that small box while the rest of the picture does not flash
    (ability flashes light up the whole screen). Then snapped to where the shot's sound starts.
    Checked on a 148 s VALORANT montage: all 13 hand-marked kills found; the other candidates were mostly real kills too."""
    def grab(vf, w, h):
        raw = run(['ffmpeg', '-v', 'error', '-i', f, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']).stdout
        return np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
    box = grab(f'fps={fps},crop=iw*0.104:ih*0.157:iw*0.448:ih*0.676,scale=100:85', 100, 85)
    full = grab(f'fps={fps},scale=96:54', 96, 54)
    n = min(len(box), len(full))
    if n < fps * 2: return []
    e = np.abs(np.diff(box[:n], axis=1)).mean(axis=(1, 2)) + np.abs(np.diff(box[:n], axis=2)).mean(axis=(1, 2))
    lag = int(0.5 * fps)
    rise = np.zeros(n); rise[lag:] = e[lag:] - e[:-lag]
    glob = np.zeros(n); glob[lag:] = np.abs(full[lag:n] - full[:n - lag]).mean(axis=(1, 2))
    score = rise - 0.35 * glob
    picks = []
    for i in np.argsort(-score):
        if score[i] < 2.0 or len(picks) >= max(1, int(dur / 2)): break
        if all(abs(i - j) > 1.2 * fps for j in picks): picks.append(int(i))
    kills = []
    for i in sorted(picks):
        base = e[max(0, i - lag)]
        j = next((x for x in range(max(1, i - lag), i + 1) if e[x] > base + 0.5 * (e[i] - base)), i)  # when the icon appears
        t = j / fps
        if len(y): t = attack(y, sr, max(0.0, t - 0.15), win=0.2)  # the shot itself, a little before the icon
        kills.append({'t': round(float(min(max(t, 0.0), dur)), 3), 'score': round(float(score[i]), 1)})
    return kills

MUSIC_ONLY = len(sys.argv) > 2 and sys.argv[2] == 'music'  # AI music made after the cut plan: only its beats are needed
out = json.load(open(os.path.join(D, 'analysis.json'), encoding='utf-8')) if MUSIC_ONLY else {'clips': [], 'music': None}
whisper = None
for i, c in enumerate([] if MUSIC_ONLY else E['clips']):
    f = os.path.join(D, 'src', c['file'])
    step(f'分析第 {i + 1}／{len(E["clips"])} 段素材')
    info = probe(f); dur = info['duration']
    item = {'file': c['file'], 'name': c.get('name', c['file']), **info}
    # loudness and the strongest hit
    if info['hasAudio']:
        y, sr = audio(f)
        if len(y) > sr * 0.2:
            import librosa
            onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=512)
            tt = librosa.times_like(onset, sr=sr, hop_length=512)
            rms = librosa.feature.rms(y=y, hop_length=512)[0]
            # the kill / key hit = the LOUDEST moment (not the biggest change: ordinary gunfire changes just as fast),
            # preferring the later part of a hand-trimmed clip, then moved back to where that sound starts
            w = np.where(tt[: len(rms)] >= dur * 0.25, 1.0, 0.7)
            k = int(np.argmax(rms * w))
            lo = max(0, k - int(0.15 * sr / 512))
            k0 = lo + int(np.argmax(onset[lo : k + 1])) if k + 1 > lo else k
            item.update({'peak': round(float(attack(y, sr, float(tt[k0]))), 3), 'peakStrength': round(float(rms[k] / (np.median(rms) + 1e-6)), 2),
                         'loud': [round(float(x), 4) for x in rms[:: max(1, len(rms) // 200)]]})
    if 'peak' not in item:
        item['peak'] = round(dur * 0.6, 3); item['peakStrength'] = 0
        item['peakGuess'] = '這段沒有聲音，擊殺時間用片長的 60% 猜的'
    # game: a long recording holds many kills -> find each one (a short clip = one kill = its loudest hit)
    if MODE == 'game' and dur > 10:
        step(f'第 {i + 1} 段：找每一個擊殺（看準心下方的擊殺圖示）')
        ya, sra = audio(f) if info['hasAudio'] else (np.zeros(0), 22050)
        item['kills'] = find_kills(f, dur, ya, sra)
        os.makedirs(os.path.join(D, 'thumbs'), exist_ok=True)
        for n_, k_ in enumerate(item['kills']):  # the centre of the screen just after the kill, to check by eye
            run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{k_['t'] + 0.3:.2f}", '-i', f, '-frames:v', '1', '-vf', 'crop=iw/3:ih*0.44:iw/3:ih*0.39,scale=240:-2', os.path.join(D, 'thumbs', f'k{i:02d}_{n_:03d}.jpg')])
    m, mfps = motion(f)
    item['motion'] = [round(float(x), 2) for x in m]
    # vlog: the liveliest window (motion + sound), 2.5 s by default
    if MODE == 'vlog':
        L = min(dur, E.get('shot', 2.5) * 1.3); n = max(1, int(L * mfps))  # the longest shot the plan uses
        score = np.convolve(m, np.ones(n), 'valid') if len(m) >= n else np.array([m.sum()])
        s0 = float(np.argmax(score)) / mfps
        item['window'] = [round(min(s0, max(0.0, dur - L)), 3), round(min(dur, s0 + L), 3)]
        # a tiny picture of the middle of the window, so the plan can drop shots that look the same
        mid = (item['window'][0] + item['window'][1]) / 2
        raw = run(['ffmpeg', '-v', 'error', '-ss', f'{mid:.2f}', '-i', f, '-frames:v', '1', '-vf', 'scale=32:18,format=gray', '-f', 'rawvideo', '-']).stdout
        item['look'] = list(raw[: 32 * 18])
    # talk: what is said and when
    if MODE == 'talk' and info['hasAudio']:
        step(f'第 {i + 1} 段：把說的話轉成文字（語音辨識）')
        if whisper is None:
            from faster_whisper import WhisperModel
            whisper = WhisperModel('small', device='cpu', compute_type='int8')  # CUDA build crashes the process when cuDNN is missing (not catchable)
        ya, _ = audio(f, 16000)  # decode with ffmpeg: faster-whisper's own decoder breaks with some PyAV versions
        segs, _ = whisper.transcribe(ya, language=E.get('lang', 'zh'), vad_filter=True, vad_parameters={'min_silence_duration_ms': 400}, word_timestamps=True, initial_prompt=E.get('hint') or '以下是繁體中文的句子，可能會提到 TRACE、Claude、Codex、AI、PowerPoint。')
        # a sentence's own start/end can stretch across a long pause; split on the words so the pause can be cut
        item['speech'] = []
        for s in segs:
            parts = []
            for w in (s.words or []):
                if parts and w.start - parts[-1][-1].end < 0.6: parts[-1].append(w)
                else: parts.append([w])
            for p in parts:
                text = ''.join(w.word for w in p).strip()
                if text: item['speech'].append({'start': round(p[0].start, 2), 'end': round(p[-1].end, 2), 'text': text})
    # thumbnail at the peak (game) or start of the window (vlog) or 1 s (talk)
    os.makedirs(os.path.join(D, 'thumbs'), exist_ok=True)
    tthumb = item['peak'] if MODE == 'game' else item.get('window', [min(1.0, dur / 2)])[0]
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{tthumb:.2f}', '-i', f, '-frames:v', '1', '-vf', 'scale=320:-2', os.path.join(D, 'thumbs', f'{i:02d}.jpg')])
    out['clips'].append(item)

if E.get('music'):
    step('找音樂的拍點')
    import librosa
    y, sr = audio(os.path.join(D, 'src', E['music']))
    # beats from the LOW end (kick drum): on the full spectrum the tracker can lock onto the hi-hat off-beats
    onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=512, fmax=200, n_mels=32)
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr, hop_length=512)
    raw = librosa.frames_to_time(beats, sr=sr, hop_length=512)
    # Real kicks, found one by one. AI music changes feel between sections (half-time, fills), so no fixed grid is assumed:
    # each tracked beat moves onto the real kick within 120 ms ("strong" beat); beats with no kick nearby stay as tracked.
    lo = librosa.onset.onset_strength(y=y, sr=sr, hop_length=128, fmax=150, n_mels=24)
    kicks = librosa.onset.onset_detect(onset_envelope=lo, sr=sr, hop_length=128, units='time', delta=0.15)
    bt, strong = [], []
    for x in raw:
        if len(kicks) and np.min(np.abs(kicks - x)) < 0.12:
            k = float(kicks[np.argmin(np.abs(kicks - x))]); bt.append(attack(y, sr, k, win=0.03, low=True)); strong.append(True)
        else:
            bt.append(attack(y, sr, float(x), low=True)); strong.append(False)
    bt, strong = np.array(bt), np.array(strong)
    beats = librosa.time_to_frames(bt, sr=sr, hop_length=512)
    first = int(np.argmax([onset[np.clip(beats[k::4], 0, len(onset) - 1)].mean() if len(beats[k::4]) else 0 for k in range(min(4, len(beats)))])) if len(beats) else 0
    bar = np.zeros(len(bt), bool); bar[first::4] = True
    out['music'] = {'file': E['music'], 'duration': round(len(y) / sr, 3), 'tempo': round(float(np.atleast_1d(tempo)[0]), 1),
                    'beats': [round(float(x), 3) for x in bt], 'downbeats': [round(float(x), 3) for x in bt[bar & strong]],
                    'strong': [round(float(x), 3) for x in bt[strong]], 'strongShare': round(float(strong.mean()), 2) if len(strong) else 0}

json.dump(out, open(os.path.join(D, 'analysis.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
step('分析完成')
