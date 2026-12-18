import json, os, sys, time, urllib.request, wave, io
from pathlib import Path
key = json.loads((Path.home()/'.claude.json').read_text())['mcpServers']['alibaba-media']['env']['TOKEN_PLAN_API_KEY']
out = Path.home()/'Movies/short-cut/_시험용/해설 음성'
lines = [n['text'].replace('/', ', ') for n in json.loads((Path.home()/'reels/overseas/macho-nacho/plan.json').read_text())['narr']]
def call(model, voice, text, extra):
    body = {'model': model, 'input': {'text': text, 'voice': voice, 'format': 'wav', 'sample_rate': 24000, **extra}}
    req = urllib.request.Request('https://token-plan.ap-southeast-1.maas.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer', data=json.dumps(body).encode(), headers={'Authorization': 'Bearer '+key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=90) as r: res = json.load(r)
    except urllib.error.HTTPError as e:
        return None, f'HTTP {e.code} ' + e.read().decode()[:200]
    url = res['output']['audio']['url']
    data = urllib.request.urlopen(url, timeout=60).read()
    return data, res.get('usage')
which = sys.argv[1]
trials = {
 'a': [('qwen-audio-3.0-tts-plus','longanlingxin',{'language_hints':['ko']}),('qwen-audio-3.0-tts-plus','longanlufeng',{'language_hints':['ko']})],
 'b': [('qwen-audio-3.1-tts-flash','qwen-audio-3.1-tts-flash-haneul_ko',{'language_hints':['ko']})],
}[which]
for model, voice, extra in trials:
    n = len(lines) if which=='a' else 1
    for i, text in enumerate(lines[:n], 1):
        t=time.monotonic(); data, info = call(model, voice, text, extra); lat=time.monotonic()-t
        if data is None: print(model, voice, i, 'FAIL', info); break
        f = out/f'alibaba-{voice}-{i:02}.wav'; f.write_bytes(data)
        with wave.open(io.BytesIO(data)) as w: d=w.getnframes()/w.getframerate()
        print(model, voice, i, f'{d:.2f}s', f'latency {lat:.1f}s', info)
