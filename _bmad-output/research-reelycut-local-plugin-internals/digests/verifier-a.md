# Verifier digest — refs 1–13 @ 2840ecf
All 13 verified; none disputed or overturned.
- [1] run/start.sh:5-14 start.sh — exit 1 at 11-14; sha compare line 10
- [2] scripts/mcp_server.py:17-32 mcp — stdio at :263 (outside range)
- [3] scripts/mcp_server.py:35-39 _run
- [4] scripts/cut_edit.py:27-32 transcribe
- [5] scripts/cut_edit.py:94-107 plan_cuts — FILLERS <0.6 s :98; gap cut :106-107
- [6] scripts/cut_edit.py:216-222 main — dry return :216; outputs :190, :219-221
- [7] scripts/rx_presets.py:253-263 build_plan — k = dur/10.0
- [8] scripts/rx_engine.py:2459-2487 main — order :2478-2479; encoder :2460-2462
- [9] scripts/rx_engine.py:2413-2440 main — Unknown effect :2427; motion last :2430
- [10] scripts/rx_brand.py:62-83 BRANDS
- [11] scripts/rx_sfx.py:146-163 cues_for — skip :152; dedupe :160-161; DEFAULT_GAIN 0.55 at :143
- [12] scripts/mcp_server.py:184-188 compose_brief — transcript :159-166 only reads _cut.json
- [13] scripts/reels.py:162-183 cmd_fit — YuNet :171, :169; defaults :209-210; boxblur :180
