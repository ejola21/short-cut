"""Adapt the authorized alien-seoul scene without modifying its original files."""
from pathlib import Path
import re, shutil, json, hashlib
root = Path(__file__).resolve().parent
source = Path.home() / 'reels/alien-seoul/web'
html = (source/'index.html').read_text()
style = re.search(r'<style>(.*?)</style>', html, re.S)[1].replace('html, body', '.stage').replace("url('PretendardVariable.ttf')", "url('/scenes/_spike/three-alien/PretendardVariable.ttf')")
body = re.search(r'<body>(.*?)<script type="module">', html, re.S)[1]
code = re.search(r'<script type="module">(.*?)</script>', html, re.S)[1]
code = code.replace("import * as THREE from 'three';", '')
code = code.replace('renderer.setSize(W, H, false)', 'renderer.setSize(W * (params.scale ?? 1), H * (params.scale ?? 1), false)')
code = code.replace('renderer.shadowMap.enabled = true', 'renderer.shadowMap.enabled = params.shadows !== false')
code = code.replace('document.body.prepend', 'stage.prepend').replace('document.getElementById(id)', 'stage.querySelector(`#${id}`)')
code = code.replace('window.render = function', 'render = function').replace('window.DUR = DUR;', '').replace('window.__ready = true;', '')
(root/'scene.js').write_text("import * as THREE from './lib/three.module.js';\nexport function create(root, { params }) {\nconst stage = document.createElement('div'); stage.className = 'stage';\nroot.append(stage);\nconst style = document.createElement('style'); style.textContent = " + json.dumps(style,ensure_ascii=False) + "; root.append(style);\nstage.innerHTML = " + json.dumps(body,ensure_ascii=False) + ";\nlet render;\nconst ready = (async () => {\n" + code + "\n})();\nreturn { ready, seek(t) { render(t); }, dispose() { stage.remove(); style.remove(); } };\n}\n")
for name in ['lib','PretendardVariable.ttf','PretendardVariable_OFL.txt']:
    src, dst = source/name, root/name
    if src.is_dir(): shutil.copytree(src,dst,dirs_exist_ok=True)
    else: shutil.copy2(src,dst)
(root/'scene.json').write_text(json.dumps(dict(schemaVersion=1,id='spike.three-alien',name='외계인 서울 렌더 시험',kind='overlay',category='full',needs=[],layerHint='front',textSlots=[],defaultDuration=63,module='scene.js',directory='_spike/three-alien'),ensure_ascii=False,indent=2)+'\n')
(root/'source.json').write_text(json.dumps({'source': '~/reels/alien-seoul/web/index.html', 'sha256': hashlib.sha256((source/'index.html').read_bytes()).hexdigest(), 'threeRevision': '187', 'attribution': 'alien-seoul 자체 제작(2026-12-18); Three.js MIT; Pretendard OFL'}, ensure_ascii=False, indent=2)+'\n')
print('Prepared deterministic seek(t) adapter and vendored assets')
