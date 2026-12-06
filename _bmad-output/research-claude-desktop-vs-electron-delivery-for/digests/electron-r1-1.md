# Digest — Electron standalone app, round 1 (accessed 2026-12-06)

Some claims via search summaries; primary pages fetched for policy, pricing, SmartScreen, ffmpeg. No production retrospective with numbers for Electron + Python ML found.

## Q4 Claude inside the app
1. LB: Developers building products, "including those using the Agent SDK, should use API key authentication through Claude Console or a supported cloud provider"; "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users"; may not collect/store/intermediate Claude.ai credentials or session tokens; may enforce without notice. https://code.claude.com/docs/en/legal-and-compliance (Anthropic, undated) — high, policy
2. LB: Carve-out: end user may sign in to the UNMODIFIED Claude Code binary with own subscription, incl. platform-hosted; product preinstalling/running Claude Code needs Commercial Terms; binary unmodified, sign-in options kept; product can't pay for/resell users' usage. same — high, policy. Researcher interpretation (unverified): shipping real Claude Code binary with user login OK; own UI on Agent SDK/API with subscription login not.
3. Ban clarified ~Feb 19–20 2026: https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access (The Register 2026-02-20); https://winbuzzer.com/2026/02/19/anthropic-bans-claude-subscription-oauth-in-third-party-apps-xcxwbn/ — medium. VentureBeat "reinstates … with a catch" (unread) — low. Help page (Oct 30 2026): paused planned split of programmatic credit pool (June 15 2026); third-party app usage "still counts against subscription limits... nothing has changed"; signed-in Agent SDK and claude -p draw from subscription; Max/Ultra/Team monthly API credits from Oct 7 2026. https://support.claude.com/en/articles/15036540 (Anthropic, 2026-10-30) — high. CONFLICT with legal page unresolved; treat "no third-party login" as binding.
4. LB pricing per MTok in/out: Haiku 5.5 $0.10/$0.50 (≤100k), $0.50/$2.50 above; Sonnet 5.5 $2/$10; Sonnet 5 $2/$10; Opus 5.5 $4/$20; Fable 5.2 $8/$40; Batch 50% off; cache hits 0.05–0.1×; 4.7+ tokenizer ~30% more tokens; no free tier. https://platform.claude.com/docs/en/about-claude/pricing (Anthropic, undated) — high, pricing
5. Key handling: API key via Console/cloud; "pay for, resell, or intermediate" wording is Claude Code context; backend proxy normal for API apps (no explicit Anthropic page found); "never ship our key" unverified belief; BYOK consistent with legal page, friction for non-developers — medium

## Q2 distribution
- Apple Developer Program $99/yr; notarization free. https://developer.apple.com/forums/thread/746992; developer-mdn.apple.com compare-memberships — high, pricing
- Developer ID Sub-CA expires 2027-02-01, generate G2. https://developer.apple.com/news/?id=3x4e8k2 (snippet) — medium
- LB: EV no longer bypasses SmartScreen; any signed app warns until reputation ("several weeks and hundreds of clean installs"); "Paying a premium for EV solely to avoid SmartScreen warnings is no longer justified"; Microsoft Store avoids warnings. https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation (Microsoft, updated 2026-08-17) — high, policy
- Artifact Signing Basic $9.99/mo 5,000 signatures; Premium 100,000. same + regional Azure page (search) — medium, pricing
- Eligibility: orgs USA/Canada/EU/UK; individuals USA/Canada. learn.microsoft.com code-signing-options (via search) — medium. (Korea not listed → relevant)
- Q&A 2026: new SmartScreen warnings after issuing-CA change ~Apr 2026 — low
- electron-builder auto-update: DMG/zip, NSIS, AppImage…; Squirrel.Windows unsupported; macOS needs signed + zip; blockmap differential for NSIS and mac zip, not DMG; stagingPercentage. https://www.electron.build/docs/features/auto-update — high, pattern (96% read)
- Large-app diff risk with compressed app.asar; versionless artifact names force full downloads. unpkg app-builder-lib nsisOptions.d.ts; lightrun.com — low-medium. Implication: keep 2 GB env + model outside app archive.

## Q1 bundling
- Datasette Desktop: python-build-standalone in extraResources, execFile; @electron/notarize. https://til.simonwillison.net/electron/python-inside-electron (Simon Willison) — medium (Py 3.9, no ML)
- Every embedded Python binary/shared lib must be signed (hardened runtime, secure timestamp) or notarization/production fails. developer.apple.com/forums/thread/765679, /799218 — medium, pain-point
- Ship-small-and-download: LTX Desktop downloads Python env + weights on first launch (~10 GB Win/Linux CUDA, 2–3 GB mac) github.com/Lightricks/LTX-Desktop; ComfyUI desktop uv at startup (community fork) github.com/luochris/comfyui-desktop; Kiro Crew python-build-standalone DMG ~350–400 MB raw.githubusercontent.com/kirodotdev/KiroCrew — low-medium (via search)
- PyInstaller one-file flagged as malware. discuss.python.org/t/43171; pythonguis.com — medium
- Non-ASCII Windows usernames break things: CPython bpo-45176, FFmpeg #11240 (open Sept 2025), Krita, Blender; workaround ASCII cache/temp + UTF-8 mode. bugs.python.org/issue45176; ffmpeg-trac 2025-09 — medium (Korean usernames!)

## Q3 rendering / ffmpeg
- Electron offscreen rendering: GPU (bitmap or shared-texture native module) and software mode; 240 fps cap bitmap; no frames when page idle (risk for deterministic rendering). https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering — high
- canvas → IPC → ffmpeg example dev.to/yonatanbd — low-medium; capturePage / deterministic time not verified
- LB: FFmpeg LGPL 2.1+ default; --enable-gpl/nonfree changes; libx264 GPL, not for LGPL-compliant; LGPL obligations dynamic linking, source, configure line, attribution; H.264 patent risk. https://ffmpeg.org/legal.html — high, policy. Implication: LGPL build → no libx264; HW encoders or OpenH264 (unverified)

## Q5 cost / alternatives
- Tauri sidecar NSIS reinstall bug https://github.com/tauri-apps/tauri/issues/15134 — medium; system webview loses consistent Chromium renderer; no ML benchmark
- Electron size/memory: not researched with numbers

## Leads
Anthropic sales/legal on Claude Code embedding; LTX INSTALLER.md; Transformer Lab post; LGPL ffmpeg HW encoders; Electron deterministic offscreen (beginFrameSubscription / virtual time); Artifact Signing for actual entity/country.

## Not found
Production post-mortem numbers; explicit Anthropic backend-proxy guidance; capturePage video; Electron memory/size primary figures; Apple Sept 2026 notarization change.
