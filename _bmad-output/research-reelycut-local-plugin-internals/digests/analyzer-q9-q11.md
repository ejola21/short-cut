# Analyzer digest — Q9, Q11 @ 2840ecf

## Q9 returns
- MCPServer + Image from mcp.server.mcpserver (scripts/mcp_server.py:17-18). All results plain text except two tools returning [text, Image]. No base64-in-text or file URLs; paths only as text.
- _run merges stdout/stderr, drops W0000/WARN and blank lines (scripts/mcp_server.py:35-39 (_run)); non-zero → RuntimeError("실패(코드 N):\n"+last 3000) (:38)
- _folder WORK/<sub>/<name> or absolute, creates (:42-43); WORK $RC_WORK → ~/릴리컷 if RC_PLUGIN → <root>/작업 (:15); _plan_arg JSON string or .json path (:46-51)
- Text only: check_setup (:54-70); list_* , transcript, compose_brief; cardnews_new plan.json (:84-85); reel_new stdout + plan.json (:201-202); graphic_reel_new summary + plan, writes 바탕.mp4 and plan.json (:219-230); cut_edit stdout (:155) — dry prints summary (cut_edit.py:214-216), else → <out>, → <out>.json (cut_edit.py:222); fit_video "→ <영상>_fit.mp4 (원본 WxH, 얼굴 너비 …)" (reels.py:183)
- LOAD-BEARING: reel_make text only "효과음 N개 섞음" + "→ <folder>/완성.mp4"; poster 완성.jpg written not returned. scripts/reels.py:123-129 (cmd_make), scripts/mcp_server.py:252-257 (reel_make); engine progress not forwarded
- LOAD-BEARING: cardnews_make returns [text + "\n캡션: <folder>/완성/캡션.txt", Image(<folder>/완성/한눈에보기.jpg)] or [text]. scripts/mcp_server.py:88-95 (cardnews_make); script writes 완성/01.png…, 한눈에보기.jpg, 캡션.txt, prints "완성 → <out> (N장 + …)" scripts/cardnews.py:176-180; individual PNGs not returned
- LOAD-BEARING: reel_check writes plan.json, deletes 확인*.png, reels.py check timeout 600 (scripts/mcp_server.py:236-239); stills at midpoints width 720, 확인.png or 확인_<t>.png (reels.py:107-111, rx_engine.py:2481-2483); >1 PNG stitched left→right 확인_모음.jpg, 640 px high, 8 px gaps, PIL (mcp_server.py:240-247); returns [text + "\n(왼쪽부터 효과 구간 순서)", Image(first or stitched)] or [text], text = last stdout line (mcp_server.py:248, reels.py:111)
- LOAD-BEARING: show_catalog substring match 효과/세트/템플릿/에셋 else hint (mcp_server.py:134-135); URL SITE+path, SITE=$RC_SITE or https://reelycut.com, paths /effects, /effects#sets, /templates, /assets (:125-127); webbrowser.open on server machine, exceptions swallowed (:137-139); returns "브라우저에 … 열었어요" or "이 주소를 열어 … 봐 주세요" + URL + login reminder + example number (:140-141); skill repeats verbatim (SKILL.md:89)

## Q11 long-running
- LOAD-BEARING: every tool synchronous def; _run subprocess.run capture_output; no background, polling, job id. scripts/mcp_server.py:35-36 (_run)
- LOAD-BEARING: progress not reported: engine prints "Pass 1: tracking you…" and t/dur every 5 s (rx_engine.py:2442, :2486); run_engine captures, forwards only lines starting "brand" (scripts/reels.py:40-45 (run_engine)); no MCP progress calls in mcp_server.py; only cue is skill line "이제 만들게요. 몇 분 걸려요." (SKILL.md:105); cn_images progress (cn_images.py:205-214) not reachable
- LOAD-BEARING timeouts: _run default 1800 (mcp_server.py:35); cut_edit 3600 (:155); reel_make 3600 (:257); reel_check 600 (:239); graphic_reel_new ffmpeg 300 (:222); TimeoutExpired uncaught; run_engine subprocess no timeout; motion_render proc.wait(timeout=5) (motion_render.py:94)
- LOAD-BEARING: no .in_use reference anywhere (git grep -c in_use empty); no lock/flock/PID in reels.py, cardnews.py, cut_edit.py, motion_render.py
- Output folders not serialized; same plan.json/확인*.png/완성.mp4 overwritten; reel_check deletes 확인*.png (mcp_server.py:237-238)
- Motion: <name>.<pid>.part.mp4 + os.replace (rx_motion.py:752-755); md5 cache names (:743); per-render tempfile profile removed (motion_render.py:37, 96); sweep skips <1 h "만드는 중일 수 있어서", 3 days / 1500 MB (rx_motion.py:713-730)
- gallery ThreadPoolExecutor 3, cn_images pool — not reachable from tools
- mcp.run(transport="stdio") (mcp_server.py:263); MCPServer concurrency scheduling in external package, not checked

Not found: .in_use; locks; streaming/progress notifications.
