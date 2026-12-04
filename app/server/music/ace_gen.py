"""Make background music on this PC with ACE-Step 1.5 (MIT licence; runs on the local NVIDIA GPU, nothing is uploaded).
Run with ACE-Step's own environment:
  C:/AI/tools/ace-step/.venv/Scripts/python.exe ace_gen.py <out_dir> <json spec | json list of specs>
spec: {"name": "file name without extension", "caption": "...", "bpm": 120, "duration": 30, "seed": -1, "steps": 8}
Instrumental only (no lyrics). The model is loaded once for the whole list. Prints: FILE <path> per track.
"""
import json, os, shutil, sys, time

ACE = os.environ.get('TRACE_ACE_DIR', r'C:\AI\tools\ace-step')
sys.path.insert(0, ACE)
os.chdir(ACE)  # the project keeps its checkpoints and config next to the code

out_dir, raw = sys.argv[1], json.loads(sys.argv[2])
specs = raw if isinstance(raw, list) else [raw]
os.makedirs(out_dir, exist_ok=True)

from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music

print('STEP 載入音樂模型（第一次會下載）', flush=True)
dit = AceStepHandler()
dit.initialize_service(project_root=ACE, config_path='acestep-v15-turbo', device='cuda')
llm = LLMHandler()  # not initialised: instrumental only, so the language model is not needed (thinking=False)

for n, spec in enumerate(specs):
    print(f'STEP 生成第 {n + 1}／{len(specs)} 首', flush=True)
    t0 = time.time()
    params = GenerationParams(caption=spec['caption'], instrumental=True, bpm=spec.get('bpm'), duration=float(spec.get('duration', 30)),
                              inference_steps=int(spec.get('steps', 8)), seed=int(spec.get('seed', -1)), thinking=False,
                              use_cot_metas=False, use_cot_caption=False, use_cot_lyrics=False, use_cot_language=False)
    res = generate_music(dit, llm, params, GenerationConfig(batch_size=1, audio_format='wav'), save_dir=out_dir)
    if not res.success:
        print('ERROR', res.status_message, flush=True); continue
    src = res.audios[0]['path']
    dst = os.path.join(out_dir, (spec.get('name') or os.path.splitext(os.path.basename(src))[0]) + '.wav')
    if os.path.abspath(src) != os.path.abspath(dst): shutil.move(src, dst)
    print('FILE', dst, round(time.time() - t0, 1), flush=True)
