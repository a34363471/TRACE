"""Voice-over for each line with the local Qwen3-TTS voice clone (runs on this PC, nothing is uploaded).
Copied from .agents/skills/stage-tutorial-style for the TRACE app. Run with the qwen-tts venv:  C:/AI/tools/qwen-tts/venv/Scripts/python.exe tts.py <demo dir> [variants]
Writes vo/line<NN>_v<k>.wav for each line; pick.py chooses the clearest take with speech recognition.
"""
import json, sys, os
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel

D = sys.argv[1]; K = int(sys.argv[2]) if len(sys.argv) > 2 else 3
S = json.load(open(os.path.join(D, 'script.json'), encoding='utf-8'))
TTS_DIR = os.environ.get('TRACE_TTS_DIR', 'C:/AI/tools/qwen-tts')
model = Qwen3TTSModel.from_pretrained(os.path.join(TTS_DIR, 'models', 'Qwen3-TTS-12Hz-1.7B-Base'), device_map='cuda:0', dtype=torch.bfloat16)
prompt = model.create_voice_clone_prompt(ref_audio=os.path.join(D, S['voice']['ref']), ref_text=S['voice']['refText'])
# a question-and-answer video has a second voice: lines marked who='b' are read with it
prompt2 = model.create_voice_clone_prompt(ref_audio=os.path.join(D, S['voice2']['ref']), ref_text=S['voice2']['refText']) if S.get('voice2') else None
ONLY = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
OFF = int(sys.argv[4]) if len(sys.argv) > 4 else 0  # retakes are saved after the first takes (v3, v4, ...)
for i, ln in enumerate(S['lines']):
    if ONLY is not None and i not in ONLY: continue
    for k in range(K):
        # the model sometimes never stops (the default cap is 2048 codec frames, about 170 s of audio, ~10 minutes to make):
        # cap each take at about twice the normal speaking time (12 frames a second, ~4.5 Chinese characters a second)
        text = ln.get('tts') or ln['say']  # say.py: pronunciation fixes + Simplified characters
        cap = int(12 * (4 + len(text) * 0.45))
        wavs, sr = model.generate_voice_clone(text=text, language='Chinese', voice_clone_prompt=(prompt2 if (ln.get('who') == 'b' and prompt2) else prompt), max_new_tokens=cap)
        sf.write(os.path.join(D, 'vo', f'line{i:02d}_v{OFF + k}.wav'), np.asarray(wavs[0], dtype=np.float32), sr)
    print('line', i, 'done', flush=True)
