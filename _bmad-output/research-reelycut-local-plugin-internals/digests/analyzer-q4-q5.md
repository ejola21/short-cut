# Analyzer digest — Q4, Q5 @ 2840ecf

## Q4
Effects
- LOAD-BEARING: effect(name, desc) → EFFECTS[name]=(fn,desc). scripts/rx_engine.py:49-53 (effect); rx_effects2 imports same decorator scripts/rx_effects2.py:7-10; scripts/rx_engine.py:2490-2494 (__main__) aliases sys.modules and imports rx_effects2
- LOAD-BEARING: R table 119 rows (번호, 이름, fx, look, 묶음, 자리, 길이, 설명, 본보기 옵션), assert. scripts/rx_presets.py:13-14, 140 (R); R117/R118 share duo-captions, R118 look="hand" :136-137; MOMENT hook/why/proof/how/cta/any :11; GROUPS camera/text/card/ui/graph/grade :8
- _opts_of parses engine source text for e.o.get('key')/e.o['key'] per @effect body, adds OPT_EXTRA, adds pos if spot(c, e. scripts/rx_presets.py:197-209 (OPT_EXTRA, _opts_of); catalog merges :224-230 (catalog); OPT_DESC :212
- effect_dict scripts/rx_presets.py:246-250; ALIASES/LOOK_NAMES (glitter→spotlight look=sparkle) scripts/rx_engine.py:41-45
Sets
- SETS S1–S24 (id,name,desc,[(R-id,start,end,extra?)]) for 10 s. scripts/rx_presets.py:142-192 (SETS)
- LOAD-BEARING: build_plan set → times × dur/10, end clamped; single → start 0.4, end dur-0.2 or min(start+dur, dur-0.2). scripts/rx_presets.py:253-263 (build_plan)
Captions
- fx_captions scripts/rx_effects2.py:1175-1176; segments = _cut.json path, load → caption_chunks :1184-1188; without segments, text split on | spread evenly :1189-1195
- caption_chunks(max_chars=11, gap=0.3), break on >max_chars, gap, .?!,; start −0.05, end +0.3 capped. scripts/rx_effects2.py:1153-1169
- Options size (0.066×W), emph, fix, emph_scale, max_chars, gap, color; brand defaults style shadow/box/outline, emphasis pop/color/mark, scale 1.55, reveal line/words. scripts/rx_effects2.py:1177-1183, 1197
- Caption sfx pop at emphasized words. scripts/rx_sfx.py:108-121 (_captions)
Looks
- brand = name or dict; colors, fonts, caption style, layout, slant, round, motion. scripts/rx_brand.py:1-31 (docstring); precedence effect option > brand > effect default :22
- LOAD-BEARING: six looks mono, warm, navy, showreel, calm, type. scripts/rx_brand.py:62-83 (BRANDS); dict base+overrides :241-249 (normalize); Korean aliases :120 (BRAND_ALIAS); invalid values dropped with warning :19
- 11 fonts scripts/rx_brand.py:38-50 (FONTS); FOLLOWS :122-135
- LOAD-BEARING: activate writes fonts into rx.FONT/SLANT/THICK as br_title/br_body/br_emph. scripts/rx_brand.py:311-332 (activate)
- Helpers C, K (Pretendard fallback for missing glyphs), V, M. scripts/rx_brand.py:343-409
- MOTIONS/MOTION_OPTS :85-92; shape :412-426 (whip-pan ≥0.5 s → look-cut; intro drops early camera effects per HOOK_CAM, adds hidden intro 0–0.8 s); order_scenes :429-434
- text-scene hidden, rx_motion.py:302; registered by rx_autoplan.sanitize only with a look rx_autoplan.py:97-98
SFX
- CUES fx → fn(effect,dur) → [(offset, name, strength)]. scripts/rx_sfx.py:81-142; assets/sfx/<name>.wav :10
- LOAD-BEARING: cues_for: sfx false silences, string = one sound; brand → rx_brand.effects_for; keep t<d+0.3 and file exists; gain×0.55; dedupe 0.08 s. scripts/rx_sfx.py:146-163
- mix adelay+volume, amix, alimiter=0.95, -c:v copy; no cues stream copy. scripts/rx_sfx.py:166-176
- cmd_make → add_sfx unless --no-sfx / sfx False. scripts/reels.py:123-129, 114-120
Render path
- main loads plan, br.activate, br.describe. scripts/rx_engine.py:2413-2416; unknown fx exit :2424-2427 (only rejection of unknown effect)
- LOAD-BEARING: order_scenes → shape → motion last. scripts/rx_engine.py:2428-2430
- Pass 1 :2440-2454; LOAD-BEARING Pass 2 Ctx + EFFECTS[f.name][0](c,f) in list order, raw RGB → ffmpeg libx264 CRF 17 with source audio. scripts/rx_engine.py:2459-2486
- --still PNGs at midpoints :2457, 2481-2483; reels.py:107-111
Tools: list_reel_effects mcp_server.py:98-107 (filter moment/query); list_reel_sets :144-148; show_catalog :125-141; skill brand only when user names look SKILL.md:140-151

## Q5
compose_brief
- LOAD-BEARING: returns one string COMPOSE_RULES + [효과 목록] + [대본]. scripts/mcp_server.py:183-188 (compose_brief); effect line fx (id name, moment) desc | 옵션 | 본보기 json; transcript prints [start~end] text + word starts :158-166; missing _cut.json → "대본 파일이 없어요 … 먼저 cut_edit" :162
- No model call, no plan built; caller writes plan, then reel_check/reel_make (:185)
- COMPOSE_RULES :169-180: one full captions with segments; other text pos top; jump-cut lean-in (speed 0.001, zoom 1.15–1.22) + 2–3 punch-ins, camera first; pill-title hook 2–3 s; screenshot-slide, big-counter, tap/comment-box CTA; 15–22 effects; motion 1–2, not in hook/CTA; ask user once (keyword, captures, position); sfx by reel_make; shape {"preset":"custom",…,"width":1080}
Generation routes
- Route A MCP: cut_edit → fit_video → compose_brief → model writes plan → reel_check → reel_make. mcp_server.py:151-155,183-188; SKILL.md:107-114
- Route B scripts/rx_autoplan.py (CLI, Anthropic API): args :135-142 (default model claude-opus-5-5); system = RULES + compose_hint(look) + catalog :23-48, 51-61, 150; user msg transcript/captures/handle/brief :151-155; ask streams max_tokens=16000, cached system; parse_json first {...} :72-91
- RULES (Route B) and COMPOSE_RULES (Route A) are separate texts, overlapping
- LOAD-BEARING: sanitize scripts/rx_autoplan.py:94-132 — drops unknown fx, bad times, <0.15 s; unknown option keys kept with note; images not in captures → drop else full path; captions segments forced, size 0.066; ticks absolute→relative; tap handle; camera/grade + screenshot-slide first, sorted, overlaps trimmed (:19-21, 122-129); output + brand if --look
- COMPOSES / compose_hint scripts/rx_brand.py:97-117, 437-446; MCP compose_brief does not call compose_hint (only a docstring note at rx_brand.py:439)
- reel_new deterministic route mcp_server.py:197-200
fit_video
- tool → reels.py fit <video> --face 0.27; --at 1.0, --head 0.36 defaults; out <stem>_fit.mp4. scripts/mcp_server.py:191-194; scripts/reels.py:209-210
- LOAD-BEARING: cmd_fit scripts/reels.py:162-183 — canvas 1080×1920; ffprobe size; one frame at --at via ffmpeg PNG; OpenCV FaceDetectorYN yunet.onnx score 0.6 NMS 0.3 top-k 20 (:171); no face → exit "얼굴을 못 찾았어요…" (:173); largest w*h face (:174); s=clamp(1080*face/fw,0.3,3.0); face centre to (50%,36%), clamped; bg cover scale+crop+boxblur=30:5+eq brightness −0.15, overlay; libx264 CRF 18 fast, audio copy (:180-182)
- Need decided by skill (face > 1/3 or landscape) SKILL.md:108; no automatic check in code read
- Engine separate 4% 9:16 crop rx_engine.py:2433-2436 (no reframing)

Not read: rx_motion bodies, Tracker/smooth, reel_new/check/make past :200; repo-wide compose_hint grep not done. rx_presets.py:1 docstring says 108 vs 119 rows (stale).
