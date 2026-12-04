"""Voice-over for each line with the local Qwen3-TTS voice clone (runs on this PC, nothing is uploaded).
Run with the qwen-tts venv:  C:/AI/tools/qwen-tts/venv/Scripts/python.exe tts.py <demo dir> [variants]
Writes vo/line<NN>_v<k>.wav for each line; pick.py chooses the clearest take with speech recognition.
"""
import json, sys, os
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel

D = sys.argv[1]; K = int(sys.argv[2]) if len(sys.argv) > 2 else 3
S = json.load(open(os.path.join(D, 'script.json'), encoding='utf-8'))
model = Qwen3TTSModel.from_pretrained(r'C:\AI\tools\qwen-tts\models\Qwen3-TTS-12Hz-1.7B-Base', device_map='cuda:0', dtype=torch.bfloat16)
prompt = model.create_voice_clone_prompt(ref_audio=os.path.join(D, S['voice']['ref']), ref_text=S['voice']['refText'])
ONLY = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
for i, ln in enumerate(S['lines']):
    if ONLY is not None and i not in ONLY: continue
    for k in range(K):
        wavs, sr = model.generate_voice_clone(text=ln['say'], language='Chinese', voice_clone_prompt=prompt)
        sf.write(os.path.join(D, 'vo', f'line{i:02d}_v{k}.wav'), np.asarray(wavs[0], dtype=np.float32), sr)
    print('line', i, 'done', flush=True)
