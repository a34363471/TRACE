"""Prepare what the voice model reads: script.json lines get a 'tts' text. Captions keep using 'say'.
1. the user's own pronunciation fixes (word -> how to read it), 2. Traditional -> Simplified characters: the voice model
mispronounces Traditional text far more often (measured 2026-12-03: 「期末報告」 came out as 「寂寞鮑菇」, 「網站」 as 「羊展」).
Run with the system Python:  python say.py <dir> [pron.json]
"""
import io, json, os, sys

D = sys.argv[1]
fixes = []
if len(sys.argv) > 2 and os.path.exists(sys.argv[2]):
    fixes = json.load(io.open(sys.argv[2], encoding='utf-8'))
try:
    import opencc
    simple = opencc.OpenCC('t2s').convert
except ImportError:
    simple = None  # without opencc the voice still works, just less accurately
f = os.path.join(D, 'script.json')
S = json.load(io.open(f, encoding='utf-8'))
for ln in S['lines']:
    t = ln['say']
    for x in fixes:
        t = t.replace(x['from'], x['to'])
    ln['tts'] = simple(t) if simple else t
json.dump(S, io.open(f, 'w', encoding='utf-8'), ensure_ascii=False)
print('simplified' if simple else 'no-opencc')
