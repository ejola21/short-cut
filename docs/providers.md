# 자동 구성 공급자

2026-12-07에 [Claude Code CLI 공식 참조](https://code.claude.com/docs/en/cli-reference), [Codex 비대화 모드](https://learn.chatgpt.com/docs/non-interactive-mode.md), [Codex 명령 참조](https://learn.chatgpt.com/docs/developer-commands?surface=cli#cli-codex-exec), [Codex 설정 참조](https://learn.chatgpt.com/docs/config-file/config-reference)에서 확인했다.

| 공급자 | 실행 방식 |
|---|---|
| Claude Code CLI | `--print --output-format json --input-format text --tools "" --disallowedTools "mcp__*" --strict-mcp-config --mcp-config '{"mcpServers":{}}' --setting-sources "" --no-chrome --disable-slash-commands --no-session-persistence --max-turns 1`. 훅을 끄고 권한은 `dontAsk`로 설정한다. 공식 CLI의 `auth status --json`에서 로그인 여부만 읽는다. |
| Codex CLI | `codex --ask-for-approval never exec --sandbox read-only --ignore-user-config --ignore-rules --skip-git-repo-check --ephemeral --json -`. `shell_tool`, `hooks`, `plugins`, `remote_plugin`, `multi_agent`, `multi_agent_v2`, `view_image`, `shell_snapshot`을 끄고 웹 검색과 MCP도 끈다. 도구 실행을 나타내는 이벤트가 있으면 응답을 버린다. `login status`의 성공 여부만 판단한다. |

두 CLI는 각각 비어 있는 임시 작업 폴더에서 실행하고 요청서와 대본을 표준입력으로만 보낸다. 표준 오류 원문과 공급자 응답은 작업 로그에 쓰지 않는다. CLI가 사용하는 인증 파일은 short-cut이 읽지 않는다. CLI의 자체 진단 파일 정책은 CLI에 속한다. 응답 상한은 Anthropic 및 OpenAI API의 요청 필드로 걸고, Claude Code에는 `CLAUDE_CODE_MAX_OUTPUT_TOKENS`를 지정한다. Codex CLI에는 문서화된 출력 토큰 상한 플래그가 없어 응답의 보고 사용량과 바이트 수로 초과 응답을 거절한다. [Claude Code 환경 변수](https://code.claude.com/docs/en/env-vars)

직접 API는 사용자 키로 고정 HTTPS 주소에 요청한다. Anthropic Messages에는 도구를 등록하지 않고, OpenAI Responses에는 도구를 등록하지 않으며 `store: false`를 지정한다. 키는 Electron safeStorage로 암호화해 보관한다. [Anthropic Messages](https://platform.claude.com/docs/en/api/messages), [OpenAI Responses](https://platform.openai.com/docs/api-reference/responses/create)

모델과 우선순위는 `apps/desktop/src/main/engine/compose/default-settings.json`의 기본 설정과 사용자 데이터 폴더의 `compose-settings.json`에서 읽는다. 출시 빌드는 [CLI 공급자 확인 기록](legal/cli-providers.md)과 빌드 설정이 모두 갖춰질 때만 CLI를 켠다.

이 Mac에서 계정과 합성 응답을 확인한 Codex 모델은 빠른 등급의 `gpt-5.6-sol`과 높은 등급의 `gpt-6.2-sol`이다. 모델 기본값을 그 이름으로 맞췄다. 다른 계정에서는 데이터 폴더의 설정으로 모델을 선택할 수 있다.
