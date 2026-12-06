# Analyzer digest — Q3 plan → finished video @ 2840ecf

Plan format
- Dict: preset, name, video (abs), width, effects[], optional brand, sfx; effect {fx,start,end,[look],…options}, seconds. references/plan-format.md:52-66 (릴스 효과 plan.json (reels.py)) @ 2840ecf; look variants sparkle/editorial/bento; drawn in order written, camera effects first (:64); `|` lines, `::` sub-text (:65)
- plan-format.md:1-50 is the card-news plan, not the reel plan
- Bare list accepted: plan.get('effects', plan). scripts/rx_engine.py:2416 (main) @ 2840ecf
- COMPOSE_RULES pins {"preset":"custom","name","video":<cut abs>,"width":1080,"effects":[…]} scripts/mcp_server.py:178 (COMPOSE_RULES); captions segments=_cut.json path :170; motion {"fx":"motion","id":"M04",…slots} :179

Plan production
- reel_new → reels.py new → plan.json. scripts/mcp_server.py:198-202 (reel_new); cmd_new rp.build_plan(preset,dur,video), width=1080 scripts/reels.py:83-89 (cmd_new)
- LOAD-BEARING: Rxx preset → one effect 0.4 s to dur-0.2 or start+preset dur. scripts/rx_presets.py:261-263 (build_plan)
- LOAD-BEARING: Sx set times scaled by k=dur/10. scripts/rx_presets.py:255-260 (build_plan)
- effect_dict {fx,start,end}+look+sample+extra. scripts/rx_presets.py:246-250 (effect_dict)
- graphic_reel_new: 2–8 ids scripts/mcp_server.py:206-230; unknown id "없는 번호예요" :214-215; count check :216; ffmpeg missing :217-218; lavfi color 1080x1920 r30 + anullsrc libx264/aac :221-222; chains motion effects by sec + default slots :223-227
- compose_brief returns rules + catalog + transcript; caller writes plan. scripts/mcp_server.py:183-188 (compose_brief)
- _plan_arg accepts dict, .json path, JSON string. scripts/mcp_server.py:46-51 (_plan_arg)

Render chain
- reel_make writes plan.json, runs reels.py make plan.json --width N [--no-sfx]. scripts/mcp_server.py:252-257 (reel_make)
  - cmd_make: _load → run_engine → add_sfx (unless --no-sfx / plan.sfx False) → poster; writes 완성.mp4 + .jpg. scripts/reels.py:123-129 (cmd_make)
    - run_engine subprocess [python, rx_engine.py, --plan, plan, video, out, --width W]. scripts/reels.py:37-42 (run_engine)
    - LOAD-BEARING: non-zero exit → sys.exit("렌더 실패:…") last 2000 chars. scripts/reels.py:41-42
    - engine_python needs mediapipe+cv2, fallback .venv-reels, else exit "릴스 효과 준비가 안 됐어요". scripts/reels.py:22-29 (engine_python)
    - _load exits "영상 경로가 없어요". scripts/reels.py:100-104 (_load)
- rx_engine.main preprocessing scripts/rx_engine.py:2413-2440: brand activate (:2415); fx lowercased via ALIASES/LOOK_NAMES, "Unknown effect" exit (:2424-2427); order_scenes text-scene before captions (:2428); br.shape hook intro (:2429); motion last (:2430); probe fps/duration/size (:2431); end clipped (:2432); portrait within 4% of 9:16 centre-cropped (:2433-2436); width = short side, analysis aw=540 (:2437-2439)
- Pass 1 scripts/rx_engine.py:2442-2454 (main)
  - LOAD-BEARING: read_frames ffmpeg pipe raw rgb24 at analysis size (:2292-2305)
  - Tracker only within effect windows ±0.5 s (:2441, :2448)
  - Mask: mediapipe selfie segmenter + guided filter, blended 0.65/0.35 with previous. scripts/rx_engine.py:2314-2335 (Tracker.__call__)
  - Face: YuNet, fallback mask top. :2336-2346
  - 10 thumbnails (:2444-2447); smooth tau 0.18 fwd/back (:2349-2358); default if no face (:2453); smooth_all multi-face tau 0.6 (:2361-2371); CARD_FX images or thumbnails (:2455-2456); load_cards (:2383-2398)
- Pass 2 scripts/rx_engine.py:2457-2487 (main)
  - LOAD-BEARING: one ffmpeg encoder, raw rgb24 stdin + original as 2nd input for audio (-map 1:a:0?), libx264 crf 17 preset medium yuv420p, aac 192k, -shortest, +faststart (:2459-2462)
  - full-size re-read (:2465); active effects start<=t<end (:2467); Ctx image/mask/face/faces/lt (:2471-2477); EFFECTS[f.name][0](c,f) in plan order (:2478-2479); uint8 to encoder (:2480,:2485); progress every 5 s (:2486); "Done:" (:2487)
  - @effect(name, desc) → EFFECTS. scripts/rx_engine.py:49-53 (effect); rx_effects2 import for R55–R108 (:2491-2494)
- Preview: reel_check → reels.py check scripts/mcp_server.py:233-248; cmd_check --still midpoints or --at, 확인.png width 720 scripts/reels.py:107-111 (cmd_check); still mode skips encoder, saves PNGs, stops after last (rx_engine.py:2468-2470, :2481-2483); 확인_모음.jpg (:241-247)
- SFX: add_sfx renames to <stem>_무음.mp4, rx_sfx.mix, deletes temp. scripts/reels.py:114-120 (add_sfx); cues_for CUES → (time,wav,gain), sfx:false skip, string sfx = one sound, gain×0.55, dedupe 0.08 s scripts/rx_sfx.py:146-163 (cues_for); brand → rx_brand.effects_for (:149-150)
  - LOAD-BEARING: mix -c:v copy; no cues → -c copy; cues → adelay+volume, amix duration=first normalize=0, alimiter=0.95, AAC 192k. scripts/rx_sfx.py:166-176 (mix)
- Poster ffmpeg -ss -frames:v 1 scale=360:-2 at 60%. scripts/reels.py:48-50 (poster)

ffmpeg/ffprobe uses: reels.py:33 ffprobe duration; rx_engine.py:2284-2288 probe (fps cap 30 :2289); rx_engine.py:2295 read_frames filter fps,[crop],scale bicubic,rgb24; pass-2 encode; rx_sfx.mix; poster; graphic_reel_new lavfi; reels.py:180-182 (cmd_fit) blur bg overlay libx264 crf 18 -c:a copy.

Not read: rx_brand bodies (signatures :311, :412, :429, :449), effect bodies, rx_autoplan, cut_edit. 6 of 15 files.
