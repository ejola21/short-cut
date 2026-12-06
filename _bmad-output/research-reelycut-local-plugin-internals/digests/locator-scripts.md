# Locator digest — area: scripts/ @ 2840ecf

(Verbatim reply of the scripts-area locator.)

Q1 server/routing/deps
- scripts/mcp_server.py:20 (mcp = MCPServer("cardnews-reels", instructions=…)), :263 (mcp.run(transport="stdio")); usage comment :4-6 `claude mcp add --scope user cardnews-reels -- <folder>/.venv-reels/bin/python <folder>/scripts/mcp_server.py`
- mcp_server.py:13-14 (VPY, PY): `.venv-reels/bin/python` (or Scripts/python.exe on nt) if present, else sys.executable
- 16 @mcp.tool() functions. Subprocess via _run([PY,…]) (:35, capture_output, default timeout 1800). Routing: cut_edit→scripts/cut_edit.py (:152), fit_video→reels.py fit (:192), reel_new→reels.py new (:198), reel_check→reels.py check (:234), reel_make→reels.py make (:252), cardnews_new/make→cardnews.py new|make (:81, :89). In-process: check_setup (:55), list_reel_effects (:99), list_motion_assets (:111), list_reel_sets (:145), compose_brief (:184), transcript (:159), graphic_reel_new (:206), show_catalog (:131)
- Packages: mcp.server.mcpserver (:17), mediapipe/cv2/numpy (:61), PIL (:69), faster_whisper (cut_edit.py:29), websockets (motion_render.py:11); anthropic only in rx_autoplan.py:73 (CLI, not a tool)
- External: ffmpeg/ffprobe (mcp_server.py:59); Chrome/Edge/Chromium (motion_render.py:13-30)

Q2 cut editing
- cut_edit.py:27 (transcribe): faster-whisper WhisperModel(model_name, device="cpu", compute_type="int8"), language="ko", word_timestamps=True, beam_size=5; default model medium (:183); Silero VAD via faster_whisper.vad.get_speech_timestamps (:35), chunks transcribed separately
- :47 (plan_cuts): retakes sim≥0.55 SequenceMatcher or shared 6-char prefix keep last (:50-63); RETAKE_MARK (:20); stammer FILLERS (:19) words <0.6s (:98); word-gap silence sil_gap default 0.7, CLI --sil 0.6 (:186,:198), keep 0.22s pad (:107); restarts/backtracking/staff talk/elongated first char (:64-93)
- :114 (audio_silences): ffmpeg silencedetect -32dB, --pause 0.35s (:187), keep 0.06s (:188,:210)
- :165 (render): ffmpeg select/aselect filter_complex, libx264 crf18, AAC 192k
- Outputs: <video>_transcript.json/.srt (:190-196), <video>_cut.mp4, <video>_cut.json (keeps, cuts+reasons, remapped segments, :219), <video>_cut.srt (:221)

Q3 plan → video
- Plan: {"preset","name","video","width","effects":[{"fx","start","end",…}]} (mcp_server.py:178; rx_presets.py:253 build_plan, :246 effect_dict); optional brand (rx_engine.py:2415), sfx (reels.py:127); bare list accepted (rx_engine.py:2416)
- reels.py:37 (run_engine) → rx_engine.py --plan --width; :123 (cmd_make) render → add_sfx (:114) → poster JPG at 60% (:48); :107 (cmd_check) stills at effect midpoints
- rx_engine.py:2401 (main): Pass 1 (:2442-2454) decode at 540px, Tracker (:2314; selfie segmenter :2321, YuNet :2324), smoothing (:2349), multi-face (:2361); Pass 2 (:2459-2487) per-frame draw, raw RGB to ffmpeg libx264 pipe (:2460), mux source audio (:2461); motion drawn last (:2430); brand applied (:2429)
- ffmpeg: probe (:2283), read_frames (:2292), encode, 9:16 crop (:2433-2436)

Q4 subtitles/effects/sets/looks/sfx
- Registry rx_engine.py:49 (effect decorator → EFFECTS); rx_effects2.py (@effect('shake-zoom') :146, @effect('tap') :1104) loaded at rx_engine.py:2492
- rx_presets.py:14 (R, 119 tuples id/name/fx/look/group/moment/dur/desc/sample) asserted :140; SETS :143; OPT_EXTRA :197; OPT_DESC :212
- captions: rx_effects2.py:1175 (fx_captions), caption_chunks (:1153), segments from _cut.json, emph_scale 1.55 (:1182), text-only fallback (:1184)
- Looks: rx_brand.py:62 (BRANDS), :311 (activate patches rx.FONT, rx.SLANT), motions :85, intro :90, compose_hint :437, FOLLOWS :123; text-scene rx_motion.py:303
- SFX: rx_sfx.py:81 (CUES), :146 (cues_for), :166 (mix: adelay+amix, video copy); assets/sfx (:10)

Q5 automatic composition
- mcp_server.py:169 (COMPOSE_RULES), :184 (compose_brief: rules + effect catalog + transcript(video)); host model writes plan JSON
- CLI: rx_autoplan.py:23 (RULES), :72 (ask: anthropic messages.stream, default model claude-opus-5-5 :139), :94 (sanitize), :135 (main); not an MCP tool
- reels.py:162 (cmd_fit): YuNet at --at 1.0s (:171,:173), scale face width ≈27% (:175), face centre at 36% height (:177), blurred background (:180)

Q6 motion assets
- motion_catalog.py:23 (main) reads <meta name="asset"> JSON from 모션에셋/*/index.html (:14) → 모션에셋/catalog.json (:26); --render → out/Mxx.mp4 (:30-37)
- mcp_server.py:111 (list_motion_assets) reads catalog
- motion_render.py:36 (run): headless Chrome (:38, --remote-debugging-port=0), DevTools websockets (:48), window.seek(t) + Page.captureScreenshot per frame (:73-78), JPEG → ffmpeg pipe (:84-86)
- rx_motion.py:733 (motion_clip): pre-rendered out/Mxx.mp4 if text unchanged (:742) else render to cache (:744,:753), .part + os.replace (:752-755), cache sweep (:713)
- rx_motion.py:765 (fx_motion): cv2.VideoCapture stream, slides over full frame (:786-790)

Q7 card news
- cn_presets.py:108 (R, 100) asserted :217; build_deck :252; apply :302
- cardnews.py:170 (cmd_make): apply → render_deck → sheet → 캡션.txt; :156 (cmd_new) copies sample plan
- cn_draw.py:1052 (render_deck) 01.png… (:1059); :1023 (render_slide) dispatches KINDS (:1015); W,H=1080,1350 (cardnews.py:20)
- cn_draw.py:1065 (sheet) 4 columns → 한눈에보기.jpg (cardnews.py:178)
- Fonts cn_draw.py:12-19
- Photos: cn_images.py:138 (generate) fal.ai openai/gpt-image-2 (:21-22); :178 5-worker pool; assets/ai/<id>/N.jpg (:172, cardnews.py:49)

Q8 host env (scripts/ only)
- mcp_server.py:11 ROOT=parent.parent; no CLAUDE_PLUGIN_ROOT in scripts/
- Env vars: RC_WORK, RC_PLUGIN (mcp_server.py:15), RC_SITE (:125), CHROME (motion_render.py:15), MOTION_PY (rx_motion.py:749), MOTION_CACHE (:744), MOTION_CACHE_DAYS/MB (:719), FAL_KEY (cn_images.py:139), WINDIR/SystemRoot (rx_engine.py:1447), PROGRAMFILES*/LOCALAPPDATA (motion_render.py:20)
- Path.home()/"릴리컷" only when RC_PLUGIN set (mcp_server.py:15) else ROOT/"작업"; cn_images.py:164 reads ROOT/.env and ~/.shopping-shorts.env
- rx_autoplan.py:5 comment ~/.config/cardnews/anthropic.env; code (:74) anthropic.Anthropic() no file load
- Fixed folders: 모션에셋/ (rx_motion.py:697), 미리보기/ (reels.py:80), gallery_reels/ (reels.py:136), templates/gallery, gallery/ (cardnews.py:148-149), 템플릿_목록.md (cardnews.py:207), 릴스효과_목록.md (reels.py:197)
- stdio (mcp_server.py:263); subprocess cwd=ROOT (:35-36)

Q9 returns
- _run stdout, drops lines with "W0000"/"WARN" (mcp_server.py:36-39)
- reel_new (:202) note + plan JSON; cardnews_new (:85) plan; transcript (:159) text
- reel_check (:234) [out, Image(path)], multiple stills joined to 확인_모음.jpg (:241-247); cardnews_make (:89) [out, Image(완성/한눈에보기.jpg)] (:94-95); Image import :18
- reel_make returns "→ <완성.mp4>" (reels.py:129); cut_edit stdout (cut_edit.py:215-222)
- show_catalog (:131) webbrowser.open (:138), CATALOG_PAGES (:126), text fallback with URL

Q10 setup (scripts/ only)
- No venv/pip/model download/ready marker in scripts/. check_setup (mcp_server.py:55): ffmpeg which (:59), import mediapipe/cv2/numpy (:61), Chrome via motion_render._chrome() (:65), assets/models/yunet.onnx exists (:68), Pillow (:69)
- Messages name scripts/setup_reels.sh (absent) and run/setup.sh (:62)
- Message :68 says yunet downloads on first run; no download code in scripts/
- OS: macOS Chrome path (motion_render.py:17); nt venv path (mcp_server.py:13, reels.py:19); Chrome/Edge lookup (motion_render.py:19-23); python3 vs sys.executable (rx_motion.py:749); Linux Chrome flags (motion_render.py:32); emoji fonts mac/win (rx_engine.py:1446-1447)

Q11 long-running
- _run subprocess.run capture_output → blocks, no streaming (mcp_server.py:35-39)
- Timeouts: 1800 default (:35), cut_edit 3600 (:155), reel_check 600 (:239), reel_make 3600 (:257), graphic_reel_new ffmpeg 300 (:222); TimeoutExpired not caught in _run
- Progress prints: rx_engine.py:2486 (every 5s), :2442; cn_images.py:214; reels.py:158 — captured, returned at end
- No in_use/lock in scripts/. Pools: gallery 3 (reels.py:157, :207), cn_images 5 (:208). Motion cache .part+rename (rx_motion.py:752-755), sweep skips <1h (:726). reel_check/reel_make overwrite shared plan.json (mcp_server.py:237, :255); reel_check deletes 확인*.png (:238)

Searched, nothing found in scripts/: in_use/locks; CLAUDE_PLUGIN_ROOT; manifest refs; venv/pip; yunet/selfie model download; ready marker.
