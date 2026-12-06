# Analyzer digest — Q6, Q7 @ 2840ecf

## Q6 motion assets
Catalogue
- 모션에셋/NN_*/index.html <meta name="asset"> id,name,cat,slots {key:[label,default]}. 모션에셋/01_글자_한방/index.html:1
- LOAD-BEARING: window.DURATION=6, window.seek=t=>… 모션에셋/01_글자_한방/index.html:19-20
- LOAD-BEARING: scripts/motion_catalog.py:9-20 (load) regex meta, DURATION→sec (fallback 6.0), slots → [{key,label,default}], dir, numeric sort
- main :23-29 duplicate id exit "에셋 번호가 겹쳐요"; writes catalog.json {"assets":[…]}; no-meta skipped :15
- --render :30-37 → 모션에셋/out/Mxx.mp4 + poster at 0.62×sec, 540p silent web/ copies
- Readers: list_motion_assets scripts/mcp_server.py:111-122 (cat/query filter, row format, "(모션 에셋 목록이 없어요)"); rx_motion.py:701-705 (motion_catalog) dict by id or {}
Page contract
- motion.js loaded index.html:17; M.P window.PARAMS or ?p= (motion.js:24)
- LOAD-BEARING: M.slots fills [data-slot] via M.fmt ({x}→<em>, |→<br>), M.esc; [data-fit] shrinks 5%/step ≤70; after fonts refit and window.__fit=true. 모션에셋/lib/motion.js:28-46 (:41-44)
- ?play real-time preview motion.js:49 (M.boot); base.css:1-8 @font-face ../../assets/fonts/, #stage 1080×1920
Render call stack
- plan effect {"fx":"motion","id":"M04",start,end,<slot>:text} (mcp_server.py:113)
  - LOAD-BEARING: fx_motion scripts/rx_motion.py:765-790 — motion_clip(id, opts minus _MA_SKIP {fx,id,start,end,sfx,pos,fit} :698) on first call (:769), cv2.VideoCapture; speeds up to 2× if slot shorter, rest cut (:771); resize to 1080×1920 (:781); full-screen cover c.m[y0:y1]=0 (:790); slide in/out D=0.22 s (:786-789)
  - LOAD-BEARING: motion_clip scripts/rx_motion.py:733-762 — unknown id exit "모션 에셋 '…' 가 없어요" (:738); drop non-slot/blank/default params (:740); _ma_clean 200 chars, replaces < > " ' ` \ (:708-710); no params + out/Mxx.mp4 → sample (:742); cache {id}_{md5[:12]}.mp4 under $MOTION_CACHE or 모션에셋/cache (:743-744); hit touches mtime (:745-748); miss → _ma_sweep then subprocess [MOTION_PY|python3|sys.executable] motion_render.py index.html tmp.part.mp4 --params (:749-754), rename (:755); _ma_sweep :713-730 (3 days / 1500 MB, skip <1 h, swallow errors); render fail with sample → message + sample (user text silently not applied), else exit (:759-761)
Chrome (scripts/motion_render.py)
- _chrome :13-27: CHROME env → mac Chrome path → Windows Chrome/Edge → PATH chromium/chromium-browser/google-chrome/chrome/msedge → mac path fallback
- LOAD-BEARING: run :36-96 — headless (--headless=new --disable-gpu --allow-file-access-from-files --remote-debugging-port=0, 1080×1920); Linux --no-sandbox --disable-dev-shm-usage; reads "DevTools listening on ws://" ≤20 s (:41-47); raw DevTools via websockets (:48-62): Target.createTarget, attachToTarget, Emulation.setDeviceMetricsOverride scale 1 (:63), Page.navigate file URI (:65); Page.addScriptToEvaluateOnNewDocument window.PARAMS (:64)
- readiness poll ≤100×0.1 s seek/DURATION/fonts.ready/READY/__fit (:67-71); else exit "seek/DURATION 이 없는 HTML 이에요" (:72)
- shot(t): seek, one rAF, Page.captureScreenshot jpeg 95 / png; JS exception → RuntimeError (:73-78)
- total=round(dur*fps) (30) mjpeg → ffmpeg + anullsrc stereo, libx264 crf 17 yuv420p aac faststart (:83-88); poster (:89-90); --at PNG stills 확인_{t}.png (:79-82); finally kill + remove profile (:92-96)
- Docstring: seek(t) must be deterministic, no CSS time animation/setTimeout (:6-9)

## Q7 card news
- cardnews_new scripts/mcp_server.py:80-85 → cardnews.py new --preset N, returns plan.json; cardnews_make :88-95 writes plan.json, runs make, returns text + Image(완성/한눈에보기.jpg) if exists; list_cardnews_templates :73-77
- cmd_new scripts/cardnews.py:156-166 → gallery_plan :35-46 (cn_presets.get + cn_samples.S[id], build_deck cn_presets.py:252-299, adds _formula, _caption_formula, _sources, _why, kw); attach_images :49-64 via cn_images.images_for (cn_images.py:172-175, assets/ai/<id>/0..7.jpg)
- templates/gallery/001.json fields; contains absolute author paths (/Users/pyeonjib-yong/카드뉴스의 모든 것/assets/ai/001/…)
- R table cn_presets.py:108-216 (name, group, flow, layout, theme, keyword), assert 100 :217
- LOAD-BEARING: cmd_make scripts/cardnews.py:170-180 — read_json (missing → "[오류] … 없음" :174); cn_presets.apply setdefault layout/theme/trigger/kw (cn_presets.py:302-313); out --out or <plan dir>/완성; render_deck NN.png optimize (cn_draw.py:1052-1062); sheet → 한눈에보기.jpg; caption_text → 캡션.txt (cardnews.py:68-95, default hashtags)
- LOAD-BEARING: sheet 4 cols, 270 px thumbs, 12 px gaps, bg (240,240,240), jpg q88. scripts/cn_draw.py:1065-1073 (sheet)
- W,H=1080,1350 (cardnews.py:20, cn_draw.py:9)
- LOAD-BEARING: render_slide scripts/cn_draw.py:1023-1049 — Ctx(plan, layout, theme), background, KINDS (15: cover, text, list, steps, vs, quiz, answer, rank, chat, before_after, quote, poll, compare, timeline, cta) :1015-1017, unknown → k_text :1027, default text :1026; CENTER_KINDS (:1020) centred on transparent layer, bias 0.42 / 0.5 scrim, only downward (:1028-1045); chrome last, RGB (:1048-1049)
- Fonts FONT_FILES assets/fonts, unknown → jalnan (cn_draw.py:12-22)
- cmd_presets --preview 216×270 thumbs, 5×5 panels (cardnews.py:107-138); cmd_gallery templates/gallery/NNN.json + gallery/<id>_<name>/ (:141-153)
- plan-format.md:1-50 describes same pipeline
- cn_images generate path: FAL queue openai/gpt-image-2, "no text" style (cn_images.py:132-142); separate CLI, not part of make

Not read: cn_draw background/frame/chrome/k_* bodies, cn_samples.py.
