# Digest — Claude Desktop integration, round 1 (accessed 2026-12-06)

Anthropic doc pages undated ("live page"). "via search" = summary or mirror, not full read.

## Q1 attach / MCPB / plugins
- LB: .mcpb = zip + manifest.json; install by double-click, drag into window, or Settings > Extensions > Advanced > Install; permission UI and user_config form; per-user. https://claude.com/docs/connectors/building/mcpb.md (Anthropic, undated) — high, feature
- LB: "Desktop extension listings in the directory are deprecated, and the directory no longer accepts MCPB submissions"; directory distribution of local servers now via plugin. same page — high, policy
- Node recommended, "Included with Claude Desktop on macOS and Windows"; extensions support Node, Python, binary; Python bundling/setup not specified. mcpb.md; https://support.claude.com/en/articles/10949351 — high, feature
- LB: manifest spec v0.3 (updated 2025-12-02): server types node, python, binary, uv; Python "All dependencies must be bundled" (server/lib or server/venv); uv needs v0.4+, host installs from pyproject, no lib/venv in bundle; compatibility platforms darwin/win32/linux; user_config string/number/boolean/directory/file, sensitive; no size, signing or update info. https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md (MCP project, 2025-12-02) — high, feature
- uv type called "experimental" by Feb 2026 third-party reference; Windows Desktop starts handshake while uv still installing → fails; older issue: refuses uv bundle without system Python; fix status unknown; no size limit or 2 GB example found. via search mcpb#84, mcpb PR#158 — low-medium, pain-point
- Directory extensions auto-update; private .mcpb "must be reinstalled manually". support 10949351 — high, feature
- Signing: none found in docs (not proven absent)
- Enterprise allowlist Desktop ≥0.13.91; .mcpb installs disabled unless org uploads; "Block all desktop extensions" beta ≥4.29.0. support 12592343; claude.com/docs/connectors/custom/desktop-extensions-admin (via search) — medium-high, policy
- claude_desktop_config.json via Settings > Developer > Edit Config + restart; used by MCP Apps local examples. https://claude.com/docs/connectors/building/mcp-apps/getting-started.md — high, feature
- LB: Plugins (skills, commands, MCP connectors, agents) install from Customize > Plugins in claude.ai or Desktop; directory on Pro, Max, Ultra, Team, Enterprise; Nov 30 changelog Team rollout; upload .zip/.plugin ≤5,000 files, 200 MB; skills load in Chat, Cowork, Claude Code; agents/hooks only Cowork & Code; LOCAL MCP SERVER IN A PLUGIN (incl. .mcpb) IS IGNORED IN CHAT, loads in Cowork when session runs on user's computer, and in Claude Code; top-level bin/ executables can't be installed in Chat or Cowork. https://claude.com/docs/plugins/overview.md, https://claude.com/docs/plugins/platform-support.md — high, feature

## Q2 limits
- LB: ~60 s hard cutoff for stdio tool call in Desktop (1.9659.1, macOS, 2026-05-28): "MCP error -32001: Request timed out"; MCP_TOOL_TIMEOUT and config timeout ignored (Claude Code honours); reporter says progress doesn't extend (unverified); auto-closed not planned 2026-07-13, locked 2026-09-11, no maintainer reply. https://github.com/anthropics/claude-code/issues/63379 — medium-high, limit
- Windows ~4 min cap report; 60 s initialize timeout drops slow-starting stdio servers (relevant to heavy imports). claudeissues.com mirror issue 84136 — low, limit
- LB: Tasks (SEP-1686) client support request for Cowork/Desktop #52137 (2026-04-22) auto-closed not planned 2026-06-19; spec: tasks experimental in 2025-11-25, draft moves to extension SEP-2663. https://github.com/anthropics/claude-code/issues/52137; https://modelcontextprotocol.io/seps/2663 — medium, limit/landscape
- Changelog Nov 24: "MCP tools can start background tasks in new chats and in Claude Code on the web, if the connector supports tasks" — unclear for local stdio in Desktop. https://claude.com/changelog — low, feature
- Cancellation: no evidence

## Q3 display
- LB: image blocks poorly shown: #53256 image hidden in collapsed tool block (closed Apr 29 2026); #53980→#73503 inline image request; #77338 (Jul 14 2026) Windows JPEG not visible to model; #22127 results hidden until panel expanded. via search — low-medium, pain-point
- MCP Apps (ui://) supported in Desktop: sandboxed iframe, inline / side panel / full screen; "save a file from your app to the user's device"; local stdio fine for basic rendering (examples via config + npx); app tools/entry points/embedded websites need remote connector; hosting needs public HTTPS or tunnel. mcp-apps/getting-started.md, quickstart.md — high (support) / medium (limits), feature
- ext-apps #671 (2026-05-27): Windows Desktop fetched UI resource but no iframe. via search — low, pain-point
- Opening browser/local file/video, returning video/file links: no docs found

## Q4 restart
- LB: config servers need save + restart; troubleshooting says restart to refresh extension registry if tools missing. getting-started.md; support 10949351 — high, feature
- Logs ~/Library/Logs/Claude, %LOCALAPPDATA%\Claude\logs; sensitive values to Keychain / Credential Manager. support 10949351 — high
- PATH/"Python not found" for config servers: nothing specific found

## Q5 changes
- DXT → MCPB under modelcontextprotocol/mcpb (301); v0.3 2025-12-02, v0.4 adds uv. MANIFEST.md — high
- MCP Apps official extension, Jan 2026, Claude Desktop host. https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/ (via search) — medium
- Changelog Nov 24 (elicitation GA; MCP servers delivering skills beta; background tasks some surfaces), Nov 30 (Plugins Team), Dec 1 (auto-connect GA). claude.com/changelog — medium
- Tasks experimental 2025-11-25 → extension (SEP-2663) — medium

## Leads
Desktop release notes for timeout/image fixes; mcpb #84/#158 status; mcp-apps download-files.md; test Nov 24 background tasks with local extension; plugins/admin.md; desktop-extensions-admin.md; Windows install test.

## Not found
Official default timeout; progress support; .mcpb size cap/signing; official Python/uv support version; open browser/file/video; PATH issue threads; first-party answer on inline images.
