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
norm = lambda t: re.sub(r'[\W_]', '', simple(t)).lower().replace('ptx', 'pptx')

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
