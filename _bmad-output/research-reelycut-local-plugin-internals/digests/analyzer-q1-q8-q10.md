# Analyzer digest — Q1, Q8, Q10 @ 2840ecf

## Q1 launch / exposure / routing
- LOAD-BEARING: .mcp.json:3-6 (mcpServers.reelycut) — host runs `bash ${CLAUDE_PLUGIN_ROOT}/run/start.sh`
- LOAD-BEARING: run/start.sh:5-14 — ROOT, DATA=${RC_HOME:-$HOME/.reelycut}; PY venv/bin/python or venv/Scripts/python.exe (Git Bash); exits 1 with setup message if PY not executable or $DATA/ready ≠ sha256(run/requirements.txt)
- LOAD-BEARING: run/start.sh:15-25 — $DATA/ffmpeg on PATH if present; exports RC_WORK, MOTION_CACHE, MOTION_PY, PYTHONUNBUFFERED, PYTHONUTF8; exec "$PY" scripts/mcp_server.py
- scripts/mcp_server.py:260-263 (__main__) — --selftest else mcp.run(transport="stdio")
- LOAD-BEARING: scripts/mcp_server.py:17-32 (mcp) — MCPServer("cardnews-reels", instructions=…) from mcp.server.mcpserver, Image from utilities.types; @mcp.tool() signature+docstring → schema. Internal name cardnews-reels; .mcp.json key reelycut
- 16 tools: check_setup, list_cardnews_templates, cardnews_new, cardnews_make, list_reel_effects, list_motion_assets, show_catalog, list_reel_sets, cut_edit, transcript, compose_brief, fit_video, reel_new, graphic_reel_new, reel_check, reel_make
- LOAD-BEARING: _run scripts/mcp_server.py:35-39 (_run) — subprocess.run(cwd=ROOT, capture_output, timeout=1800), drops W0000/WARN lines, non-zero → RuntimeError("실패(코드 N)…") last 3000 chars
- PY scripts/mcp_server.py:13-14 — ROOT/.venv-reels if exists else sys.executable (plugin: server venv)
- Subprocess routing: list_cardnews_templates :76 cardnews.py presets; cardnews_new :84 cardnews.py new; cardnews_make :93 cardnews.py make; cut_edit :154-155 cut_edit.py (3600); fit_video :194 reels.py fit --face; reel_new :201 reels.py new; reel_check :239 reels.py check (600); reel_make :256-257 reels.py make (3600)
- In-process: list_reel_effects/list_reel_sets/compose_brief import rx_presets (:101, :147, :186); list_motion_assets (:115), graphic_reel_new (:210) read 모션에셋/catalog.json; transcript (:161-166) reads <video>_cut.json; show_catalog (:138) webbrowser.open RC_SITE (default https://reelycut.com)+path
- graphic_reel_new ffmpeg lavfi base scripts/mcp_server.py:217-222
- _plan_arg :46-51; _folder :42-43 absolute name as-is else WORK/<sub>/<name>
- Motion: scripts/rx_motion.py:749-753 spawns [MOTION_PY|python3|sys.executable] motion_render.py index.html tmp.mp4; cache MOTION_CACHE (:744); fallback bundled out/<id>.mp4 (:760)
- Rejecting checks: show_catalog kind (:135); graphic_reel_new unknown id (:215), count 2–8 (:216), no ffmpeg (:218); transcript missing _cut.json (:162); _run raises (:38)
- External: ffmpeg/ffprobe (cut_edit.py:33,116,168; reels.py:50,169,182; rx_sfx.py:169-170; motion_render.py:84; mcp_server.py:217); Chromium-family for motion only (motion_render.py:13-27, headless DevTools); uv or python3.12 for setup; brew/winget suggested
- Packages run/requirements.txt:2-8: mcp==2.3.0, numpy==2.5.4, opencv-python==5.0.0.93, pillow==13.0.0, mediapipe==1.2.0, faster-whisper==1.2.1, websockets (unpinned); :1 Python 3.12. Use: cv2/mediapipe rx_engine.py:13,2317; faster_whisper cut_edit.py:29-32; websockets motion_render.py:11

## Q8 host environment
- LOAD-BEARING: .claude-plugin/plugin.json:2,4 name reelycut-local 0.2.7; skill skills/reelycut/SKILL.md; tool prefix mcp__plugin_reelycut-local_reelycut__ (SKILL.md:14,16) = plugin name + .mcp.json key
- .mcp.json:5 ${CLAUDE_PLUGIN_ROOT} expanded by host — only place the server path is set
- SKILL.md:31 model runs bash "${CLAUDE_PLUGIN_ROOT}/run/setup.sh"
- SKILL.md:22,24,26 ready check of ~/.reelycut/ready done by the model, not code
- SKILL.md:24,40-48 tools attach only at Claude startup → full quit/restart (⌘Q, Windows tray, /exit)
- SKILL.md:16 do not call other server's tools (upload_link, my_files, my_plan, job_status, cut_edit_start, reel_make_start)
- start.sh bash → Windows needs Git Bash (uname MINGW/MSYS/CYGWIN start.sh:7); cygpath -w for WORK/CACHE/PY/MAIN (:19-21); WinGet Links on PATH (:20); start.sh:4 / setup.sh:6 say Windows branch added 2026-11-18, not verified on Windows
- Env set by start.sh: RC_WORK, MOTION_CACHE, MOTION_PY, PYTHONUNBUFFERED, PYTHONUTF8, PATH
- Env read: RC_HOME (start.sh:6, setup.sh:9), RC_WORK (start.sh:16, default ~/릴리컷), RC_FORCE_UV (setup.sh:25), RC_SITE (mcp_server.py:125), CHROME (motion_render.py:15), PROGRAMFILES/PROGRAMFILES(X86)/LOCALAPPDATA (motion_render.py:20), MOTION_CACHE (rx_motion.py:744), MOTION_PY (:749), MOTION_CACHE_DAYS=3 / MOTION_CACHE_MB=1500 (:719), WINDIR/SystemRoot (rx_engine.py:1447), RC_PLUGIN (mcp_server.py:15; only if RC_WORK unset), FAL_KEY (cn_images.py:139,194; cn_images not referenced by mcp_server)
- ~/.reelycut: venv/, uv/, ready, optional ffmpeg/, motion_cache/ (start.sh:6,17; setup.sh:9)
- ~/릴리컷 (start.sh:16): 카드뉴스/ (mcp_server.py:81,89), 릴스/ (:198,234,252), 그래픽릴스/ (:206); fallback ROOT/작업 (mcp_server.py:15)
- cn_images.py:164 reads ~/.shopping-shorts.env, ROOT/.env
- Absolute: /Applications/Google Chrome.app (motion_render.py:17, setup.sh:68); emoji fonts (rx_engine.py:1446-1448); Linux --no-sandbox (motion_render.py:32)
- Leftovers: mcp_server.py:4-6, reels.py:11,19,29, mcp_server.py:62 refer to scripts/setup_reels.sh and .venv-reels, neither in commit

## Q10 setup
- Not run by start.sh (exits 1, start.sh:11-13); skill runs setup.sh when ready absent (SKILL.md:26-32); README "릴리컷 준비해 줘"
- run/setup.sh (set -e, idempotent): :13 WANT=sha256(requirements); :14 VPY per OS
- LOAD-BEARING: :19-20 ready match → "이미 준비돼 있어요", skip to tool check
- :22 delete ready before rebuild
- 1/4 :24-43 uv / python3.12; RC_FORCE_UV blanks; Windows always uv; downloads uv to ~/.reelycut/uv via curl install.sh (:39) or powershell install.ps1 (:32), exit 1 on failure (:33)
- 2/4 :44-47 uv venv --python 3.12 or python3.12 -m venv
- 3/4 :49-51 uv pip install -r / pip install; echo says ~600MB; README & SKILL.md:28 say ~2GB
- LOAD-BEARING: :52 import cv2, mediapipe, PIL, numpy, faster_whisper, websockets, mcp.server.mcpserver; exit 1 "꾸러미 확인에 실패했어요"
- LOAD-BEARING: :53 echo WANT > ready; start.sh:10-11 compares same hash
- 4/4 :56-69 ffmpeg/browser reported, non-blocking: macOS/Linux brew install ffmpeg or URL (NEED=1); Windows winget hint; browser Windows via motion_render._chrome(), else /Applications/Google Chrome.app or chromium/google-chrome; missing browser disables motion assets only
- :71-72 elapsed + disk; restart message unless NEED=1; missing ffmpeg still exit 0
- OS: venv path, uv install method, always-uv Windows, ffmpeg hint, browser lookup
- check_setup scripts/mcp_server.py:55-70: ffmpeg/ffprobe, import mediapipe/cv2/numpy, motion_render._chrome(), yunet.onnx exists, PIL; prints WORK; does not check ready, whisper, uv
- Models: no download code; yunet.onnx and selfie_segmenter.tflite bundled (NOTICE.md:3-4); "첫 실행 때 내려받음" message (mcp_server.py:68) has no downloader; rx_engine.py:2324, reels.py:171 load bundled yunet
- LOAD-BEARING: whisper weights fetched lazily by library on first cut_edit (cut_edit.py:32 WhisperModel("medium", cpu, int8)); setup doesn't pre-fetch; no HF_/cache_dir/download_root settings → first cut_edit needs network (library behaviour not confirmed from source)

Not found: scripts/setup_reels.sh; yunet downloader; whisper pre-download; .venv-reels; CLAUDE_PLUGIN_ROOT in Python. ~11 of 15 files.
