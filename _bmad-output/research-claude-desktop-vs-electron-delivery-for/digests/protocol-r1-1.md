# Digest — MCP long jobs, Apps, hybrid, remote, market — round 1 (accessed 2026-12-06)

Client matrix page rendered without check marks. "via search" = summary only.

## Q1 long-running
1. LB: latest spec 2026-07-28 (prev 2025-11-25); stateless — initialize and Mcp-Session-Id removed, server/discover added, SSE resumability removed; broken stream loses in-flight request. https://modelcontextprotocol.io/specification/latest/changelog — high, version
2. LB: Tasks moved to extension io.modelcontextprotocol/tasks (SEP-2663); tasks/get polling, tasks/update input, cooperative tasks/cancel, optional notifications/tasks; tasks/result, tasks/list removed; statuses working/input_required/completed/failed/cancelled; server decides per request; client must declare extension. https://modelcontextprotocol.io/specification/draft/basic/utilities/tasks — high
3. Spec rationale: clients time out beyond a few seconds; task id survives disconnects. same — high, pattern
4. Sampling, Roots, Logging deprecated (SEP-2577); call LLM APIs directly. changelog — high
5. Elicitation/sampling replaced by MRTR (resultType input_required, inputResponses); client adoption unverified. changelog — high spec / low adoption
6. 2025-11-25 URL-mode elicitation for OAuth/API keys. https://workos.com/blog/mcp-2025-11-25-spec-update (WorkOS, 2025-11-26, via search) — medium
7. LB: Claude Desktop ~60 s tool-call timeout, ignores config timeout and MCP_TOOL_TIMEOUT (CLI honours); Windows ~4 min hard cancel; Cowork -32001 at ~60 s. claude-code #22542, claudeissues 44032, 73955, 63379 (via search) — medium, pain-point
8. Progress extending timeout in Desktop unconfirmed; TS SDK resets timeouts on progress by default (PR #849); Cursor similar complaints. forum.cursor.com 145697, 163925 (via search) — low
9. ChatGPT remote MCP 424 on timeout; OpenAI Secure MCP Tunnel 120 s deadline, 600 rpm. community.openai.com 1364167; developers.openai.com secure-mcp-tunnels — medium
10. No source says Claude Desktop, ChatGPT, Cursor or VS Code ship tasks; matrix unreadable. https://modelcontextprotocol.io/extensions/client-matrix.md — low
Pattern (researcher inference, unsourced): calls return in seconds; start_render → job id; render_status poll; get_result/cancel; detached engine process.

## Q2 MCP Apps
11. LB: official extension io.modelcontextprotocol/ui; tool → ui:// resource via _meta.ui.resourceUri; sandboxed iframe HTML, postMessage JSON-RPC; app can call server tools (forms, pickers). https://modelcontextprotocol.io/extensions/apps/overview.md — high
12. Hosts: Claude web, Claude Desktop, VS Code Copilot, M365 Copilot, Goose, Postman, MCPJam, Archestra; not Claude Code or Cursor. same — high
13. ChatGPT implements MCP Apps (Apps SDK reuses _meta.ui.resourceUri; window.openai optional); PiP recommended for ongoing activity such as video; no explicit video API. developers.openai.com apps-sdk pages (via search) — medium
14. ext-apps examples video-resource-server, pdf-server, shadertoy-server, transcript-server; camera/mic permissions; CSP. overview — medium
15. ext-apps #671 UI not rendering in Desktop/claude.ai. (via search) — low
Not found: whether iframe CSP allows file:// or localhost media.

## Q3 hybrid
16. LB: Figma desktop hosts local HTTP MCP at http://127.0.0.1:3845/mcp; client connects to running app; stops when app closes; Figma now recommends remote https://mcp.figma.com/mcp first. developers.figma.com local-server-installation; help.figma.com 35281186390679 (via search) — high, pattern
17. Figma pain: enable option missing/renamed, "connected" but nothing on 3845 (firewall); desktop server for orgs/enterprise. Figma forum 56762, 57726, 60534 (via search) — medium
18. Blender MCP: addon TCP socket 9876 + stdio server launched by Desktop via uvx blender-mcp; Blender must be open; clients compete. https://github.com/ahujasid/blender-mcp — high, pattern
19. GUI clients don't inherit shell PATH; bare uvx fails. Blender MCP guides (via search) — medium
20. LB: MCPB zip + manifest, Node/Python/binary; Python needs uv type for deps, plain python pure-Python only; repo recommends Node. github.com/modelcontextprotocol/mcpb; anthropic.com/engineering/desktop-extensions; claude.com/docs/connectors/building/mcpb (via search) — medium
21. MCPB directory listings deprecated; remote servers recommended; drag/double-click install still works. mcpb.md (via search) — medium

## Q4 remote vs local
22. LB: Claude custom connectors (remote MCP) on Free (1), Pro, Max, Ultra, Team, Enterprise; connect FROM ANTHROPIC'S SERVERS, localhost unreachable. https://support.claude.com/en/articles/11175166 (via search) — medium
23. ChatGPT custom connectors plan availability conflicting; developer mode beta. (via search) — low
24. LB: OpenAI Secure MCP Tunnel: hosted endpoint + local tunnel-client long-polling outbound, forwards to local stdio/HTTP MCP; ChatGPT, Codex, Responses API; 120 s, 10 MiB, 600 rpm. https://developers.openai.com/api/docs/guides/secure-mcp-tunnels.md — high mechanics
25. DCR deprecated for Client ID Metadata Documents; iss validation; Streamable HTTP, HTTP+SSE deprecated. changelog — high
No Anthropic relay equivalent found.

## Q5 market
26. Descript remote MCP (api.descript.com/v2/mcp, OAuth, Claude/ChatGPT/Cursor buttons); OpusClip hosted mcp.opus.pro/mcp OAuth; Submagic community Python server with API key. All cloud; MCP is add-on. help.descript.com/api-and-mcp/mcp; opus.pro/mcp; pypi submagic-mcp-server (via search) — medium
27. JSON config editing is where non-technical users quit; no independent adoption data. dev.to/remoet (vendor-biased) — low
CapCut, Vrew not checked.

## Leads
Client matrix source on GitHub; timeout issue statuses + live progress test; video-resource-server + CSP for localhost media; ChatGPT plan matrix; Anthropic relay; Claude Code progress/tasks/Apps.

## Not found
Readable client support table; any client honouring tasks extension; non-technical user data; Obsidian/DaVinci/CapCut; MCPB Python+ffmpeg on Windows.
