# Claude와 다른 MCP 앱에서 쇼트컷 쓰기

먼저 이 컴퓨터에 쇼트컷 앱을 설치하고 한 번 열어 받아쓰기 모델 준비를 마쳐 주세요. 이후 앱이 닫혀 있으면 확장이 백그라운드로 실행해 연결합니다. 맥에서는 응용 프로그램 폴더, Windows에서는 사용자 프로그램 폴더에서 앱을 찾습니다.

## Claude Desktop 채팅

1. `short-cut.mcpb`를 두 번 눌러 Claude Desktop에서 열고 설치를 확인해 주세요. 열리지 않으면 Claude Desktop 설정의 확장 관리 화면에 파일을 끌어다 놓으세요. [Claude Desktop 확장 설치 안내](https://claude.com/docs/connectors/building/mcpb)
2. 새 채팅에서 “쇼트컷으로 이 영상에서 릴스 만들어 줘”라고 말하고 영상의 절대 경로를 알려 주세요. 릴스 질문에 답하면 분석이 시작됩니다.
3. 한눈에보기 그림과 경로를 확인한 뒤 “이대로 만들기”라고 말하세요. 채팅에 그림이 표시되지 않으면 함께 안내한 경로에서 열 수 있습니다. 만들기가 끝나면 쇼트컷에서 재생되고 완성 파일 경로가 나옵니다.

확장이 설치된 뒤에는 Claude Desktop이 제공하는 Node.js로 서버를 실행합니다. 렌더와 분석을 기다리는 중에는 같은 작업 번호로 진행 상태를 확인합니다.

## Claude Code

1. `claude-code` 플러그인 폴더를 보관하고 Node.js 20.3 이상을 준비하세요.
2. 터미널에서 `claude --plugin-dir "/플러그인/claude-code"`를 실행하세요. 이 옵션은 해당 세션에서 플러그인을 불러옵니다. [Claude Code 플러그인 옵션](https://code.claude.com/docs/en/cli-reference)
3. `/short-cut:reel`을 실행하거나 쇼트컷으로 릴스를 만들어 달라고 말하세요. 질문에 답한 뒤 미리보기에서 결과를 확인하세요.

## 다른 MCP 클라이언트

stdio 서버 명령으로 `node`를, 인수로 압축을 푼 확장의 `src/index.mjs` 절대 경로를 지정하세요. 같은 출력 폴더의 `node_modules`도 함께 보관하세요. 로컬 개발 앱을 확인할 때는 서버 환경 변수 `SHORTCUT_APP_EXECUTABLE`에 실행 파일 절대 경로를 지정하고, 별도 프로필이면 `SHORTCUT_ENGINE_FILE`에 해당 `engine.json`의 절대 경로를 지정하세요.

사용자가 요청서를 받아 대화에서 계획을 만들면 대본과 구성 요청서가 해당 MCP 클라이언트에 전달됩니다. 영상 파일은 쇼트컷에서 분석하고 렌더합니다. 앱 내 AI를 쓰는 `compose_auto`와 카드뉴스 자동 구성은 쇼트컷에서 저장한 동의를 확인합니다. 기본 규칙 구성도 선택할 수 있습니다.

## 저장소에서 묶음 만들기

저장소 루트에서 `pnpm install --frozen-lockfile`과 `pnpm build:mcp`를 실행하세요. `dist/mcp/short-cut.mcpb`와 `dist/mcp/claude-code/`가 생성됩니다. 묶음은 공식 MCPB의 매니페스트 0.4와 공식 검증 도구 `@anthropic-ai/mcpb@2.1.2`를 사용합니다. `server.type`은 `node`이며 진입점과 실행 인수, 지원 운영체제와 Node 버전을 명시합니다. Claude Code는 플러그인 루트의 `.mcp.json`을 읽습니다. 안내 스킬의 질문은 빌드할 때 앱과 같은 한국어 문구에서 가져옵니다. [MCPB 매니페스트 명세](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md) · [Claude Code 플러그인 형식](https://code.claude.com/docs/en/plugins/manifest-reference)

stdio는 공식 MCP TypeScript SDK 2.4.0으로 실행합니다. 2026-07-28 규격을 쓰며 SDK에서 제공하는 이전 버전 호환 경로가 있습니다. 연결 직후에는 쇼트컷 작업 API `v1` 응답을 확인합니다. `job_wait`는 기본 20초, 최대 40초이고 다른 도구는 2초 안에 작업 번호나 결과를 돌려줍니다. [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) · [MCP 2026-07-28 명세](https://modelcontextprotocol.io/specification/2026-07-28)
