"""Render stage.html frame by frame (deterministic: every frame calls render(t)), then add the voice track.
Run:  python render.py <demo dir> <out.mp4> [fps]      (needs Playwright with Edge, and ffmpeg)
Also writes frames for checking with --stills t1,t2,...
"""
import json, os, sys, subprocess, pathlib
from playwright.sync_api import sync_playwright

D = pathlib.Path(sys.argv[1]).resolve(); OUT = sys.argv[2]; FPS = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 30
stills = next((a.split('=')[1] for a in sys.argv if a.startswith('--stills=')), None)
script = json.load(open(D / 'script.json', encoding='utf-8')); timing = json.load(open(D / 'timing.json', encoding='utf-8'))
html = (D / 'stage.html').read_text(encoding='utf-8')
data = json.dumps({'lines': script['lines'], 'timing': timing}, ensure_ascii=False)
built = D / 'stage_built.html'
built.write_text(html.replace(html[html.index('/*DATA*/'):html.index('/*END*/') + 7], data), encoding='utf-8')
N = int(round(timing['duration'] * FPS))

with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge'); pg = b.new_page(viewport={'width': 1920, 'height': 1080})
    pg.goto(built.as_uri()); pg.wait_for_timeout(1500); pg.evaluate('document.fonts.ready')
    if stills:
        for t in stills.split(','):
            pg.evaluate(f'render({float(t)})'); pg.screenshot(path=str(D / f'still_{float(t):05.2f}.png'))
        b.close(); sys.exit(0)
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-i', '-', '-i', str(D / 'vo' / 'voice.wav'),
                           '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', OUT], stdin=subprocess.PIPE)
    for f in range(N):
        pg.evaluate(f'render({f / FPS})')
        ff.stdin.write(pg.screenshot(type='jpeg', quality=92))
    ff.stdin.close(); ff.wait(); b.close()
print('frames', N, '->', OUT)
