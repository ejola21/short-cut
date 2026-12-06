# Locator digest — area: everything except scripts/ @ 2840ecf

(Reply of the non-scripts locator, kept with all citations.)

Inventory: .claude-plugin/plugin.json, .mcp.json, README.md, run/setup.sh, run/start.sh, run/requirements.txt, skills/reelycut/SKILL.md, references/plan-format.md, references/유형분류.md, references/원본_effects_SKILL.md, 릴스효과_목록.md, 릴스_룩_고르기_가이드.md, 템플릿_목록.md, assets/models/NOTICE.md. templates/gallery/ 100 JSON (e.g. 001.json). assets/sfx/ 50 .wav (10.1 MB). assets/fonts/ 22 files (12 fonts, 10 licences, 35.9 MB; OFL-Jua.txt without font). assets/b롤/ 6 jpg. assets/models/ yunet.onnx (232,589 B), selfie_segmenter.tflite (249,537 B). 모션에셋/ 100 folders each index.html + catalog.json + lib/base.css + lib/motion.js + 사진/ 8 jpg. Repo 325 files.

Q1
- .mcp.json:2-6 (mcpServers): server `reelycut` = `bash ${CLAUDE_PLUGIN_ROOT}/run/start.sh`
- run/start.sh:5-25: checks ~/.reelycut/venv/bin/python and `ready` == sha of run/requirements.txt else exits with setup message; sets RC_WORK (default ~/릴리컷), MOTION_CACHE (~/.reelycut/motion_cache), MOTION_PY, PYTHONUNBUFFERED; execs scripts/mcp_server.py (:22)
- Tool names mcp__plugin_reelycut-local_reelycut__* (skills/reelycut/SKILL.md:16)
- run/requirements.txt:2-8: mcp 2.3.0, numpy 2.5.4, opencv-python 5.0.0.93, pillow 13.0.0, mediapipe 1.2.0, faster-whisper 1.2.1, websockets; run/setup.sh:52 import check
- External: ffmpeg/ffprobe (setup.sh:60-63), Chrome/Chromium mac/linux (:68), Edge/Chrome Windows (:64-67), uv (:24-41), Python 3.12, brew/winget
- assets/models/NOTICE.md:3-4: YuNet (MIT), MediaPipe Selfie Segmenter (Apache 2.0)

Q2
- SKILL.md:82 choice 잘라내기/그대로 두기; :107 cut_edit(video, dry=False), first-run download warning, transcript otherwise
- requirements.txt:7 faster-whisper; README.md:5; 릴스효과_목록.md:116 (R110 reads cut json word times)

Q3
- references/plan-format.md:52-63: preset, name, video (absolute), width, effects [{fx,start,end,text,look?}], seconds, overlap in list order; :64-66 `|` line split, `::` subtitle, images folder, `reels.py new` prints options
- SKILL.md:110-114 flow compose_brief / reel_new → reel_check → reel_make; :112 pos bottom/top/auto

Q4
- 릴스효과_목록.md R01–R119 (e.g. R03 :9, R110 :116, R119 :125); sets S1–S12 :129-142 (S1 :131 R03→R06→R12→R13)
- 릴스_룩_고르기_가이드.md:7-18 six looks; SKILL.md:146-151 → mono/warm/navy/showreel/calm/type as top-level "brand" string; colour roles guide :43-49
- assets/sfx 50 wav; SFX only, no BGM (SKILL.md:174)
- "brand" is an object in card-news plan (plan-format.md:11) but a string for reels (SKILL.md:143)

Q5
- SKILL.md:108 fit_video when face > 1/3 or landscape; :110 compose_brief then agent writes plan; order cut_edit → fit_video → compose_brief; :113 graphic scene rule; yunet.onnx (NOTICE.md:3)

Q6
- 모션에셋/catalog.json:2-4: 100 assets M01–M100 {id,name,cat,slots(default),dir,sec}; categories 글자 모션 18, 도형 9, 사진 5, 음악 7, 차트 9, 캐릭터 9, 코드 7, 파티클 9, 폰 9, 화면 시연 9, 흐름도 9; 55 assets 6.0 s
- 모션에셋/01_글자_한방/index.html:1 meta asset; :19 window.DURATION=6; :20 window.seek=t=>{…} (frame = f(t))
- 모션에셋/lib/motion.js:24 (M.P) slot text from window.PARAMS or ?p=; :28 (M.slots) fills data-slot; :49 (M.boot) loop only with ?play; :41-44 wait fonts, set window.__fit
- 모션에셋/lib/base.css:8 (#stage) 1080×1920; :1-5 @font-face from assets/fonts
- SKILL.md:138 needs Chrome; run/setup.sh:64-69 Chrome/Edge check

Q7
- templates/gallery/*.json: preset, name, type, layout, theme, brand, trigger, slides (001.json:2,5,6,7,10); slide kinds text 252, list 146, steps 122, cta 100, cover 100; layouts black_bold 12, white_clean 11, notion_doc 8
- plan-format.md:21-43 slide kinds and eight flows; :48-50 output 완성/01.png…NN.png 1080×1350, 한눈에보기.jpg, 캡션.txt
- 템플릿_목록.md:5; SKILL.md:194, :196-205
- 53 of 100 gallery files contain absolute author paths, e.g. /Users/pyeonjib-yong/카드뉴스의 모든 것/assets/ai/001/0.jpg (001.json:22)

Q8
- plugin.json:2-4 name reelycut-local 0.2.7; .mcp.json:5 and SKILL.md:31 use ${CLAUDE_PLUGIN_ROOT}; SKILL.md:3 skill frontmatter, convention discovery
- Env: RC_HOME (setup.sh:9, start.sh:6), RC_WORK (start.sh:16), RC_FORCE_UV (setup.sh:5,25), LOCALAPPDATA (setup.sh:59, start.sh:20); start.sh:23 exports RC_WORK, MOTION_CACHE, MOTION_PY
- Home paths ~/.reelycut (setup.sh:9, SKILL.md:22), ready (setup.sh:53), ~/릴리컷 (start.sh:16, SKILL.md:209, README.md:14)
- Windows: Git Bash + cygpath (setup.sh:2,11,31), powershell.exe (:32), WinGet links (start.sh:20); setup.sh:6 and start.sh:4 say Windows path not verified end to end

Q9
- show_catalog opens browser, returns sentence to repeat (SKILL.md:89-93, :184); reel_check returns picture (:114, :173); reel_make returns file location (:128); cardnews_make PNGs + overview (plan-format.md:50, SKILL.md:205); *_new return plans, graphic_reel_new takes "M03,M31,M32" (:170); transcript (:107), check_setup (:36)
- SKILL.md:16 warns of a separate server connection also named reelycut (upload_link, my_files, job_status…) never to be called

Q10
- setup.sh:19-20 skip if venv + ready sha match; :22 delete ready, rebuild; :24-43 uv (curl install.sh :39; powershell install.ps1 :32; always uv on Windows); :44-47 venv ~/.reelycut/venv Python 3.12; :49-51 pip install requirements, :52 import check; :53 write sha to ready; :57-69 ffmpeg (brew/winget/manual) and Chrome/Edge; :25 RC_FORCE_UV
- SKILL.md:20-36 branch on ready: none → run setup (:31); exists → fully quit and restart Claude (:38-48)
- Size: README.md:10 and SKILL.md:28 say 2GB; setup.sh:48 says ~600MB

Q11
- SKILL.md:105, :170 agent says "몇 분 걸려요" before long calls
- setup prints 1/4–4/4 (setup.sh:30,45,49,57), elapsed (:71); start.sh:24 PYTHONUNBUFFERED=1
- motion.js:41-44 __fit; MOTION_CACHE (start.sh:17)
- No timeout/in_use/lock in this area

Nothing found: in_use, timeout (0 hits outside scripts/); ffmpeg invocations; cut thresholds; sfx mapping. references/원본_effects_SKILL.md:13,23,35-39 names scripts/setup.sh, words.py, fx.py which do not exist; :6 credits third-party author, 51-effect set.
