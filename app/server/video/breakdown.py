"""Break a video down into timed tracks and named techniques, on this PC (no AI, nothing uploaded).

Used by analyze_style.py after the basic facts. Everything here is measured from pixels and sound; each technique
carries the seconds it was seen at, so a person can check it against the video.

tracks:  cuts (hard cuts), pops (something appears/changes inside the frame without a cut), subs (caption changes),
         flashes, sfx (short loud sound hits, candidates), voice ([start, end] spoken lines), bgm (level under the voice)
techniques: [{id, name, what, kind: 'visual'|'sound'|'text', params, at: [seconds…], sure: 'measured'|'guess'}]
"""
import subprocess
import numpy as np

W, H = 72, 128  # small grey frames are enough to see where things change


def frames(src, fps, vertical):
    w, h = (W, H) if vertical else (H, W)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'fps={fps},scale={w}:{h},format=gray', '-f', 'rawvideo', '-'],
                       capture_output=True)
    a = np.frombuffer(p.stdout, dtype=np.uint8)
    n = a.size // (w * h)
    return a[: n * w * h].reshape(n, h, w).astype(np.int16)


def peaks(x, thr, gap):
    """indexes of local maxima above thr, at least `gap` samples apart (strongest wins)"""
    idx = [i for i in range(1, len(x) - 1) if x[i] >= thr and x[i] >= x[i - 1] and x[i] >= x[i + 1]]
    idx.sort(key=lambda i: -x[i])
    keep = []
    for i in idx:
        if all(abs(i - k) >= gap for k in keep):
            keep.append(i)
    return sorted(keep)


def near(t, arr, tol):
    return any(abs(t - a) <= tol for a in arr)


def visual(src, dur, vertical, cuts, fps=5, line_starts=()):
    f = frames(src, fps, vertical)
    if len(f) < 3:
        return {}, []
    h = f.shape[1]
    d = np.abs(np.diff(f, axis=0))
    g = d.mean(axis=(1, 2))                      # whole frame
    t = (np.arange(len(g)) + 1) / fps
    calm = np.array([not near(x, cuts, 0.4) for x in t])   # frames away from hard cuts
    gap = max(1, int(0.35 * fps))
    # 10 horizontal bands: find the still title band and the caption band instead of guessing where they are
    B = 10
    bands = [d[:, h * k // B:h * (k + 1) // B].mean(axis=(1, 2)) for k in range(B)]
    content = [float(f[:, h * k // B:h * (k + 1) // B].std()) for k in range(B)]
    still = [float(np.percentile(b[calm], 95)) if calm.any() else 99 for b in bands]
    title_band = next((k for k in range(3) if still[k] < 2.0 and content[k] > 12), None)
    def band_peaks(b):
        thr = max(2.0, float(np.median(b)) * 4)
        return [round(float(t[i]), 2) for i in peaks(b, thr, gap) if not near(t[i], cuts, 0.3)]
    low = [(k, band_peaks(bands[k])) for k in range(B // 2, B)]
    if line_starts:   # the caption band is the one that changes when a new spoken line starts
        score = lambda kv: sum(1 for x in line_starts if near(x, kv[1], 0.45)) / max(1, len(kv[1])) ** 0.5
    else:
        score = lambda kv: len(kv[1])
    sub_band, subs = max(low, key=score) if low else (None, [])
    mid = np.mean([bands[k] for k in range(B) if k != title_band and k != sub_band], axis=0)
    pop_thr = max(2.5, float(np.median(mid)) * 4)
    pops = [round(float(t[i]), 2) for i in peaks(mid, pop_thr, gap) if not near(t[i], cuts, 0.3)]
    bright = f.mean(axis=(1, 2))
    flashes = [round(float(t[i - 1]), 2) for i in range(1, len(bright) - 1) if bright[i] - bright[i - 1] > 45 and bright[i] - bright[min(len(bright) - 1, i + 2)] > 30]
    top_still = title_band is not None
    tracks = {'cuts': [round(c, 2) for c in cuts], 'pops': pops, 'subs': subs, 'flashes': flashes}
    tech = []
    mins = max(dur / 60, 0.1)
    if len(pops) >= 4 and len(pops) > 2 * (len(cuts) + 1):
        every = round(dur / (len(pops) + 1), 2)
        tech.append({'id': 'pop-in', 'name': '畫面不換、元素一個個跳出', 'kind': 'visual', 'sure': 'measured',
                     'what': f'背景不切換，大約每 {every} 秒就有卡片、圖示或字在畫面裡出現或換掉（共 {len(pops)} 次，硬切只有 {len(cuts)} 次）。',
                     'params': {'every': every, 'perMin': round(len(pops) / mins, 1)}, 'at': pops[:12]})
    if cuts:
        avg = round(dur / (len(cuts) + 1), 2)
        tech.append({'id': 'hard-cut', 'name': '硬切換畫面' if avg < 6 else '少量硬切', 'kind': 'visual', 'sure': 'measured',
                     'what': f'整個畫面直接換掉，平均 {avg} 秒一次（共 {len(cuts)} 次）。', 'params': {'avgShot': avg}, 'at': [round(c, 2) for c in cuts[:12]]})
    if top_still:
        tech.append({'id': 'title-bar', 'name': '上方固定標題列', 'kind': 'text', 'sure': 'measured',
                     'what': '畫面最上面一條幾乎整支片都不動，通常是這支片的題目，讓觀眾隨時知道在講什麼。', 'params': {'band': [title_band / 10, (title_band + 1) / 10] if title_band is not None else None}, 'at': [0]})
    if sub_band is not None and len(subs) >= max(6, dur / 8):
        tech.append({'id': 'bottom-subs', 'name': '下方逐句字幕', 'kind': 'text', 'sure': 'measured',
                     'what': f'畫面下方的字大約每 {round(dur / (len(subs) + 1), 2)} 秒換一次。', 'params': {'every': round(dur / (len(subs) + 1), 2), 'band': [sub_band / 10, (sub_band + 1) / 10]}, 'at': subs[:12]})
    if flashes:
        tech.append({'id': 'flash', 'name': '白閃轉場', 'kind': 'visual', 'sure': 'measured',
                     'what': f'畫面突然變亮再暗回來，共 {len(flashes)} 次，常用在換段落。', 'params': {'count': len(flashes)}, 'at': flashes[:12]})
    return tracks, tech


def sound(y, sr, segs, dur, pops):
    """y: mono float, segs: [(start, end)] spoken lines (may be empty)"""
    import librosa
    tracks, tech = {}, []
    hop = 512
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    tt = librosa.frames_to_time(np.arange(len(env)), sr=sr, hop_length=hop)
    thr = float(env.mean() + 3 * env.std())
    hits = [round(float(tt[i]), 2) for i in peaks(env, thr, int(0.3 * sr / hop))]
    tracks['sfx'] = hits[:300]
    if pops and hits:
        both = [p for p in pops if near(p, hits, 0.2)]
        share = len(both) / len(pops)
        if share >= 0.3 and len(both) >= 3:
            tech.append({'id': 'sfx-on-pop', 'name': '元素跳出時配音效', 'kind': 'sound', 'sure': 'guess',
                         'what': f'{len(pops)} 次元素跳出裡，有 {len(both)} 次同時有一聲短促的聲音（{round(share * 100)}%），很可能是「叮、咻」這類音效。是不是音效要用耳朵確認。',
                         'params': {'share': round(share, 2)}, 'at': both[:12]})
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]
    db = 20 * np.log10(rms + 1e-9)
    rt = librosa.frames_to_time(np.arange(len(db)), sr=sr, hop_length=hop)
    if segs:
        tracks['voice'] = [[round(a, 2), round(b, 2)] for a, b in segs[:400]]
        inside = np.zeros(len(db), bool)
        for a, b in segs:
            inside |= (rt >= a) & (rt <= b)
        gaps = db[~inside & (rt > 0.3) & (rt < dur - 0.3)]
        speech = db[inside]
        if len(gaps) > sr / hop * 0.6 and len(speech):     # at least ~0.6 s of non-speech to judge
            g, s = float(np.median(gaps)), float(np.percentile(speech, 75))
            tracks['bgm'] = {'gapDb': round(g, 1), 'speechDb': round(s, 1)}
            if g > -45:
                tech.append({'id': 'bgm-under-voice', 'name': '旁白底下有背景音樂', 'kind': 'sound', 'sure': 'measured',
                             'what': f'沒說話的空檔聲音還有 {round(g)} dB，比說話小約 {round(s - g)} dB，所以有一層背景音樂墊在旁白下面。',
                             'params': {'underDb': round(s - g, 1)}, 'at': []})
            else:
                tech.append({'id': 'no-bgm', 'name': '空檔幾乎無聲', 'kind': 'sound', 'sure': 'measured',
                             'what': '沒說話的時候幾乎沒有聲音，可能沒有背景音樂，或音樂很小聲。', 'params': {}, 'at': []})
        else:
            tracks['bgm'] = None
    return tracks, tech


def voice_tech(f):
    tech = []
    if f.get('charsPerSec') and f.get('avgLine'):
        fast = f['charsPerSec'] > 5.8
        tech.append({'id': 'voice-pace', 'name': '快節奏口白' if fast else '口白節奏', 'kind': 'sound', 'sure': 'measured',
                     'what': f"旁白每秒約 {f['charsPerSec']} 個字，每句約 {f['avgLine']} 秒，幾乎{'不停' if f.get('speechRatio', 0) > 0.85 else '有停頓'}地講。",
                     'params': {'charsPerSec': f['charsPerSec'], 'avgLine': f['avgLine'], 'speechRatio': f.get('speechRatio')}, 'at': []})
    return tech
