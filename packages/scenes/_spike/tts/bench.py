"""NF-S6 reproducible narration probe. Never logs credentials or raw HTTP errors."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import urllib.request
import urllib.error
import wave

ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=Path.home()/'Movies/short-cut/_시험용/해설 음성')
parser.add_argument('--model', default='qwen-audio-3.0-tts-plus')
parser.add_argument('--voice', help='A Korean voice ID confirmed for the selected Token Plan model')
args = parser.parse_args()
lines = json.loads((Path.home()/'reels/overseas/macho-nacho/plan.json').read_text())['narr']
voices = []
for line in subprocess.check_output(['say', '-v', '?'], text=True).splitlines():
    if 'ko_KR' in line:
        voices.append(line.split('ko_KR')[0].strip())
args.output.mkdir(parents=True, exist_ok=True)
report = {'voices': voices, 'lines': [], 'builtin': [], 'alibaba': []}
ffmpeg = ROOT/'native/darwin-arm64/ffmpeg'

def duration(path):
    with wave.open(str(path), 'rb') as audio:
        n = audio.getnframes()
        if not n:
            raise ValueError('empty_audio')
        return n / audio.getframerate()

with tempfile.TemporaryDirectory(prefix='shortcut-tts-', dir='/private/tmp') as tmp:
    tmp = Path(tmp)
    for i, line in enumerate(lines, 1):
        text = line['text'].replace('/', ', ')
        report['lines'].append({'line': i, 'text': text, 'start': line['t']})
        for voice in voices:
            label = voice.split(' (')[0].lower()
            dest = args.output/f'macos-{label}-{i:02}.wav'
            began = time.monotonic()
            source, wav = tmp/'speech.aiff', tmp/'speech.wav'
            row = {'line': i, 'voice': voice}
            try:
                subprocess.run(['say', '-v', voice, '-o', str(source), text], check=True, capture_output=True, timeout=30)
                subprocess.run([str(ffmpeg), '-v', 'error', '-y', '-i', str(source), '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', str(wav)], check=True, capture_output=True, timeout=30)
                row['durationSeconds'] = duration(wav)
                dest.write_bytes(wav.read_bytes())
                row.update(status='ok', file=dest.name)
            except Exception as error:
                row.update(status='failed', error=type(error).__name__)
            row['latencySeconds'] = round(time.monotonic()-began, 4)
            report['builtin'].append(row)
    # Only the requested MCP key field is accessed; the entire config is never emitted.
    try:
        if not os.environ.get('TOKEN_PLAN_API_KEY'):
            config = json.loads((Path.home()/'.claude.json').read_text())
            os.environ['TOKEN_PLAN_API_KEY'] = config['mcpServers']['alibaba-media']['env']['TOKEN_PLAN_API_KEY']
            del config
        def request(path, body=None):
            headers = {'Authorization': 'Bearer '+os.environ['TOKEN_PLAN_API_KEY'], 'Content-Type': 'application/json'}
            data = None if body is None else json.dumps(body).encode()
            req = urllib.request.Request('https://token-plan.ap-southeast-1.maas.aliyuncs.com'+path, data=data, headers=headers)
            with urllib.request.urlopen(req, timeout=60) as response:
                return json.load(response)
        for endpoint in ['/compatible-mode/v1/models', '/api/v1/models']:
            began = time.monotonic()
            try:
                result = request(endpoint)
                model_ids = [item.get('id') for item in result.get('data', []) if isinstance(item, dict)]
                report['alibaba'].append({'endpoint': endpoint, 'models': model_ids, 'status': 'ok'})
            except Exception as error:
                report['alibaba'].append({'endpoint': endpoint, 'status': 'failed', 'error': type(error).__name__, 'httpStatus': getattr(error, 'code', None), 'latencySeconds': round(time.monotonic()-began,4)})
        if args.voice:
            for i, line in enumerate(report['lines'], 1):
                began = time.monotonic()
                row = {'model': args.model, 'voice': args.voice, 'line': i}
                try:
                    result = request('/api/v1/services/audio/tts/SpeechSynthesizer', {'model': args.model, 'input': {'text': line['text'], 'voice': args.voice, 'format': 'wav', 'sample_rate': 24000}})
                    url = result['output']['audio']['url']
                    # No Authorization header is forwarded to the audio host.
                    with urllib.request.urlopen(url, timeout=60) as audio:
                        wav = tmp/'alibaba.wav'
                        wav.write_bytes(audio.read())
                    row['durationSeconds'] = duration(wav)
                    dest = args.output/f'alibaba-{args.model}-{args.voice}-{i:02}.wav'
                    dest.write_bytes(wav.read_bytes())
                    row.update(status='ok', file=dest.name)
                except Exception as error:
                    row.update(status='failed', error=type(error).__name__, httpStatus=getattr(error,'code',None))
                row['latencySeconds'] = round(time.monotonic()-began,4)
                report['alibaba'].append(row)
        else:
            report['alibaba'].append({'status': 'not_generated', 'reason': 'Korean voice for included model must be confirmed; pass --voice'})
    except Exception as error:
        report['alibaba'].append({'status': 'failed', 'error': type(error).__name__})
    finally:
        os.environ.pop('TOKEN_PLAN_API_KEY', None)
(HERE/'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
print(json.dumps({'builtinAttempts':len(report['builtin']), 'validWavs':sum(r['status']=='ok' for r in report['builtin']), 'alibaba':report['alibaba']}, ensure_ascii=False))
