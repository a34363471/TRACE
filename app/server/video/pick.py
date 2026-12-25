"""Pick the clearest voice take per line (speech recognition vs the script), trim silence,
(natural speed) and write vo/voice.wav plus timing.json (start/end of every line). Runs on this PC with faster-whisper.
Copied from .agents/skills/stage-tutorial-style for the TRACE app. Run:  python pick.py <dir>
"""
import json, sys, os, re, difflib, subprocess
import numpy as np, librosa, soundfile as sf
# what speech recognition heard can hold characters the Windows console code page (cp950) cannot print, e.g. simplified 门
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from faster_whisper import WhisperModel

D = sys.argv[1]; SR = 24000; GAP = 0.14; LEAD = 0.5; TAIL = 1.6
S = json.load(open(os.path.join(D, 'script.json'), encoding='utf-8'))
asr = WhisperModel('small', device='cpu', compute_type='int8')
try:  # compare in one script: recognition answers in Simplified as often as Traditional
    import opencc
    simple = opencc.OpenCC('t2s').convert
    shown = opencc.OpenCC('s2tw').convert
except ImportError:
    simple = shown = lambda t: t
# speech recognition writes 「3萬5」 where the script says 「三萬五」: turn every number into plain digits on both sides before comparing
_D = {c: str(i) for i, c in enumerate('零一二三四五六七八九')}; _D['两'] = '2'
def _val(s):
    if '万' in s:
        a, b = s.split('万', 1)
        return (_val(a) if a else 1) * 10000 + (0 if not b else int(b) * 1000 if re.fullmatch(r'[1-9]', b) else _val(b))
    if '.' in s:
        a, b = s.split('.', 1)
        b = re.sub(r'\D', '', b)
        return (_val(a) if a else 0) + (float('0.' + b) if b else 0)
    total, last = 0, 1
    for n, u in re.findall(r'(\d*)([千百十]?)', s):
        if not n and not u: continue
        if u: last = {'千': 1000, '百': 100, '十': 10}[u]; total += int(n or 1) * last
        else: total += int(n) * (last // 10 if last >= 100 and len(n) == 1 and '0' not in s else 1)
    return total
def numbers(t):
    t = re.sub(r'(?<=\d),(?=\d{3})', '', t)
    t = re.sub(r'[零一二三四五六七八九两]', lambda m: _D[m.group()], t)
    t = re.sub(r'(?<=[\d十百千])点(?=\d)', '.', t)
    return re.sub(r'[\d十百千][\d十百千万.]*', lambda m: str(int(round(_val(m.group()) * 100))) if re.search(r'[十百千万.]', m.group()) else str(int(m.group()) * 100), t)
norm = lambda t: re.sub(r'[\W_]', '', numbers(simple(t))).lower().replace('ptx', 'pptx')

out, timing, t = [np.zeros(int(LEAD * SR), np.float32)], [], LEAD
for i, ln in enumerate(S['lines']):
    best = None
    for k in range(8):
        f = os.path.join(D, 'vo', f'line{i:02d}_v{k}.wav')
        if not os.path.exists(f): continue
        y, _ = librosa.load(f, sr=SR)
        y, _ = librosa.effects.trim(y, top_db=35)
        heard = ''.join(s.text for s in asr.transcribe(librosa.resample(y, orig_sr=SR, target_sr=16000), language='zh')[0])
        score = difflib.SequenceMatcher(None, norm(heard), norm(ln['say'])).ratio()
        if not best or score > best[0] or (score == best[0] and len(y) < len(best[1])): best = (score, y, k, heard)
    best = (*best[:3], shown(best[3]))
    y = best[1]  # no speed change: stretching made words less clear (配色, 頁)
    print(f'line {i}: take {best[2]} match {best[0]:.2f} heard「{best[3]}」')
    timing.append({'start': round(t, 3), 'end': round(t + len(y) / SR, 3), 'take': best[2], 'match': round(best[0], 2), 'heard': best[3]})
    out += [y, np.zeros(int(GAP * SR), np.float32)]
    t += len(y) / SR + GAP
out.append(np.zeros(int(TAIL * SR), np.float32))
v = np.concatenate(out); v = v / max(1e-6, np.abs(v).max()) * 0.89
sf.write(os.path.join(D, 'vo', 'voice.wav'), v, SR)
json.dump({'duration': round(len(v) / SR, 3), 'lines': timing}, open(os.path.join(D, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('total', round(len(v) / SR, 2), 's')
