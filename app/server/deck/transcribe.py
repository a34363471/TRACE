"""Speech in an audio or video file -> plain text, on this PC (faster-whisper small, CPU). Prints the text only.
Usage: python transcribe.py <file>
"""
import subprocess, sys
import numpy as np

f = sys.argv[1]
# decode with ffmpeg (faster-whisper's own decoder breaks with some PyAV versions)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-t', '1800', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
if not raw:
    sys.exit('沒有聲音')
y = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
from faster_whisper import WhisperModel
# the Traditional-Chinese prompt nudges the model away from Simplified output; opencc (when installed) makes sure
segs, _ = WhisperModel('small', device='cpu', compute_type='int8').transcribe(y, language='zh', vad_filter=True, initial_prompt='以下是繁體中文的句子。')
sys.stdout.reconfigure(encoding='utf-8')
text = ''.join(s.text.strip() + ('' if s.text.strip().endswith(('。', '？', '！')) else '，') for s in segs).strip('，')
text = text.replace(',', '，').replace('?', '？').replace('!', '！')
try:
    import opencc
    text = opencc.OpenCC('s2twp').convert(text)
except Exception:
    pass
print(text)
