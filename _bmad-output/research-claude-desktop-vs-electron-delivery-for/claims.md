---
topic: Claude Desktop integration vs Electron app for delivering a local video/card-news tool
type: technical
decision: 'Which delivery form to build for non-developer creators on macOS and Windows: Claude Desktop extension/MCP, Claude Code plugin, standalone Electron app with built-in Claude, or a hybrid'
preset: standard
created: 2026-12-06T18:16
---

- (decision) Plan approved: technical type, select shape, breadth-first, 3 researchers, standard preset (8 sources/round, depth 2), validation normal, red team off; Electron app added at user request
- (decision) Requirements (from user): users are non-developer creators; macOS + Windows both required (hard gate); AI cost should be payable either via the user's Claude subscription or our API (both); top priority is ease of install and use
- (decision) Candidates: A Claude Desktop extension/MCP server; B Claude Code plugin (current ReelyCut form); C standalone Electron app with built-in Claude (API / Agent SDK); D hybrid Electron app that also exposes MCP to Claude Desktop
- (assumption) Weights derived by lead, user can re-weight: install & use ease 35, long-job and preview UX 20, bundling local deps (Python ML, ffmpeg, browser) 15, payment flexibility (subscription and API) 15, build & maintenance cost 15
- (source) Round 1: desktop digest (≈14 sources, Anthropic docs/support/changelog, mcpb repo, claude-code issues), protocol digest (≈20 sources, MCP spec, OpenAI, Figma, Blender, vendors), electron digest (≈20 sources, Anthropic legal/pricing, Apple, Microsoft, electron.build, ffmpeg.org); verifier pass 6 claims
- (claim) ref=[1] status=verified class=limit pub=2026-05 — Claude Desktop cancels a local stdio MCP tool call at about 60 s and ignores timeout settings; issue closed not planned
- (claim) ref=[2] status=verified class=policy pub=2026-12 — Third-party apps may not offer Claude.ai login or route requests through users' subscription plans; use API keys
- (claim) ref=[3] status=verified class=feature pub=2026-12 — Local MCP server in a plugin is ignored in Chat, loads in Cowork on the user's computer and in Claude Code
- (claim) ref=[4] status=verified class=policy pub=2026-08 — EV certificates no longer bypass SmartScreen; reputation builds over time
- (claim) ref=[5] status=verified class=policy pub=2026-11 — Azure Artifact Signing public trust certificates are available to organizations in South Korea
- (claim) ref=[6] status=verified class=landscape pub=2026-12 — MCPB directory listings are deprecated and the directory no longer accepts submissions
- (claim) ref=[7] status=verified class=feature pub=2026-12 — MCP Apps render inline in Claude Desktop for local stdio servers configured via claude_desktop_config.json
- (claim) ref=[8] status=unverified class=limit pub=2026-06 — Claude Desktop does not implement MCP tasks client support (#52137 closed not planned)
- (claim) ref=[9] status=unverified class=version pub=2025-12 — MCPB Python servers must bundle all dependencies; uv server type needs manifest v0.4
- (claim) ref=[10] status=unverified class=pricing pub=2026-12 — API price Sonnet 5.5 $2/$10 and Haiku 5.5 $0.10/$0.50 per MTok
- (claim) ref=[11] status=unverified class=policy pub=2026-12 — libx264 is GPL; an LGPL ffmpeg build cannot include it
- (claim) ref=[12] status=unverified class=pricing pub=2026-12 — Apple Developer Program $99/yr, notarization free; Artifact Signing Basic $9.99/mo
- (claim) ref=[13] status=unverified class=pain-point pub=2026-05 — MCP-returned images are shown poorly in Claude Desktop (collapsed or not rendered)
- (event) Report written in Korean; citations check ok (32 markers); semantic citation pass, HTML briefing, red team and formal staleness script skipped to bound cost; staleness given by hand from pack windows (earliest 2027-03-06)
- (event) Verdict: D hybrid, phased (C first, MCP adapter second); runner-up C
