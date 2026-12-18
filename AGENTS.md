# short-cut — 에이전트 공통 규칙

## 프로젝트

short-cut 은 말하는 영상으로 인스타 릴스와 카드뉴스를 만드는 데스크톱 앱이다. 대상은 비개발자 한국 크리에이터이고, macOS 와 Windows 를 모두 지원한다. 영상 처리는 전부 사용자 컴퓨터에서 한다.

- 설계 정본: [`_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md`](_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md) — 불변 조건(INV), 결정(AD-1 ~ AD-14), 규약, 기능 묶음(E1 ~ E9)
- 조사 근거:
  - [릴리컷 내부 구조](_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md)
  - [Claude Desktop 과 Electron 비교](_bmad-output/research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md)
- 할 일과 현황: [`TODO.md`](TODO.md)

## 역할 분담

- **Claude Code:** 조사, 설계(arch-spine, arch-epic), 계획, 문서, Codex 결과 리뷰를 맡는다. 소스 코드는 수정하지 않는다.
- **Codex:** `TODO.md` 의 항목 단위로 구현, 테스트, 빌드를 맡는다. 설계 문서와 어긋나거나 설계 결정이 필요하면 임의로 정하지 말고 사용자에게 확인한다.
- 같은 폴더에서 두 에이전트가 동시에 파일을 고치지 않는다.

## 반드시 지킬 것

- **릴리컷 계승(INV-5):** 쇼트컷은 릴리컷을 업그레이드한 제품이다. 권리자가 릴리컷의 코드와 자원(효과, 템플릿, 모션 에셋, 효과음) 사용을 허락했다(2026-12-07 사용자 확인). 릴리컷 기능은 가져와 개선한다. 사용자에게 보이는 설명은 "릴리컷 기능을 더 쉽고 좋게 업그레이드했다"는 관점으로, 개발 용어 없이 쉽게 쓴다.
- **바코드랩 스킬 계승:** 바코드랩이 `what-if-3d-reels`·`barcode-overseas-shorts` 스킬의 코드와 자원(키트, 효과음, 배경음악, 글꼴) 사용을 승인했다(2026-12-18 사용자 확인). 가져와 개선한다. 계획: `_bmad-output/plan-new-formats/plan-what-if-and-overseas.md`
- **구독 로그인 정보 금지:** Claude.ai·ChatGPT 로그인 정보나 CLI 인증 파일(`~/.codex/auth.json` 등)을 읽거나 저장하거나 중계하지 않는다(INV-4, AD-14).
- **CLI 공급자 출시 금지 조건:** CLI 공급자(`claude -p`, `codex exec`)는 Anthropic·OpenAI 확인 결과(설계 Q-1, Q-2)가 기록되기 전까지 출시 빌드에서 꺼 둔다.
- **ffmpeg 라이선스:** LGPL 빌드만 쓴다. libx264 등 GPL 구성 요소를 넣지 않는다(AD-12).
- **장면 결정성:** 장면 코드에서 `Date.now()`, `Math.random()`, CSS 애니메이션, 타이머를 쓰지 않는다. 같은 `seek(t)` 에는 항상 같은 화면이 나와야 한다.
- **응답 시간:** 작업 API 는 모든 요청에 2초 안에 응답한다. 긴 일은 작업 번호로 처리한다(AD-2).
- **한글 경로:** FFmpeg와 whisper.cpp에 ASCII 작업 경로만 넘긴다(AD-11).
- **사용자에게 보이는 문구는 한국어로 쓴다.** 코드 식별자, 로그 키, 파일 이름은 영어로 쓴다.

## 폴더 구조 (설계의 "구조 씨앗")

```
apps/desktop/          Electron: main(엔진 호스트), renderer(UI), render-worker
packages/schema/       plan.schema.json, scene.schema.json, 작업 API 타입
packages/scenes/       장면 라이브러리 (폴더마다 scene.json)
packages/mcp-adapter/  2단계 MCP 서버
tools/                 런타임 묶음, 서명, 장면 미리보기
docs/                  시험 결과와 결정 기록
_bmad-output/          조사·설계 문서 (BMad 산출물)
```

## 실행·검증 명령

저장소 루트에서 Node.js 22.13 이상과 pnpm 11.28.2로 실행한다.

| 작업 | 명령 |
|---|---|
| 의존성과 Electron 바이너리 설치 | `pnpm install --frozen-lockfile` |
| 개발 앱 실행 | `pnpm dev` |
| 장면 카탈로그 생성 | `pnpm --filter @short-cut/scenes build` |
| 동봉 글꼴 해시 확인 | `node tools/fonts/fetch.mjs --check` |
| Electron과 장면 미리보기 빌드 | `pnpm build` |
| 빌드된 Electron으로 미리보기 다시 생성 | `pnpm build:previews` |
| Claude Desktop 확장과 Claude Code 플러그인 묶기 | `pnpm build:mcp` |
| 타입 검사 | `pnpm typecheck` |
| 린트 | `pnpm lint` |
| 앱 수명 주기·엔진 API·스키마 테스트 | `pnpm test` |
| 작업 API 계약과 계획 스키마만 검사 | `pnpm --filter @short-cut/schema test` |
| MCP 어댑터 계약과 응답 시간 검사 | `pnpm --filter @short-cut/mcp-adapter test` |
| 고정 대본 구성 평가(외부 호출 없이) | `pnpm --filter @short-cut/scenes build && node --experimental-strip-types tools/compose/evaluate.cjs --rules-only` |
| 빌드된 앱을 트레이로 시작 | `pnpm build && pnpm --filter @short-cut/desktop exec electron . --background` |
| macOS arm64 네이티브 도구 빌드 | `tools/native/build-macos.sh` |
| 오프라인 추적 모델과 WASM 준비 | `tools/native/install-tracking-models.sh` |

색 보정 필터와 미리보기를 빌드하려면 LGPL FFmpeg와 ffprobe가 필요하다. Windows 점검 키트는 한글 계정에서도 ASCII 임시 폴더를 지정한다.

macOS 네이티브 빌드에는 Xcode 명령줄 도구, CMake, meson·ninja(dav1d AV1 해독기용)가 필요하다. 개발 앱은 저장소의 `native/darwin-arm64/`에서 도구를 찾는다. 필요하면 `SHORTCUT_FFMPEG`, `SHORTCUT_FFPROBE`, `SHORTCUT_WHISPER`로 실행 파일을 지정한다. `SHORTCUT_MODELS_DIR`로 `ggml-small.bin`, `ggml-medium.bin`을 둔 폴더를 지정한다.

한·영 확률을 함께 출력하는 whisper.cpp는 위 네이티브 빌드 명령으로 준비한다. 이전 도구를 쓰는 개발 환경에서는 도구를 다시 빌드한다.

오프라인 추적 모델은 `native/models/`에 둔다. 개발할 때는 `SHORTCUT_TRACKING_MODELS_DIR`로 대체 폴더를 지정할 수 있다.

실제 받아쓰기 통합 테스트는 `SHORTCUT_WHISPER`와 medium 모델을 지정한 상태에서 `pnpm test`로 실행한다.

개발 앱 창을 닫으면 트레이에 남는다. 트레이 메뉴에서 `창 열기` 또는 `종료`를 선택한다.

## 함정

- Claude Desktop 은 로컬 MCP 도구 호출을 약 60초에 끊는다. 설정으로 늘릴 수 없다.
- Codex 격리 환경에서는 Electron 렌더 워커가 시작 단계에서 죽는다(macOS 충돌 팝업 반복). 외부 네트워크와 `say` 음성 생성도 막힌다. 렌더·음성 실측은 격리 밖에서 한다(2026-12-18 NF-S5·S6).
- 3D(WebGL) 장면은 GPU를 켠 워커에서만 그려진다. 기존 워커는 가속을 꺼 두어 WebGL이 없다([S-5](docs/spike-s5-webgl-render.md)).
- GUI 로 실행한 프로그램은 셸 PATH 를 물려받지 않는다. CLI 를 찾을 때는 알려진 설치 위치도 확인한다.
- macOS 공증에서는 앱 안에 넣은 모든 실행 파일과 라이브러리가 서명되어 있어야 한다.
- Windows SmartScreen 경고는 EV 인증서로도 바로 사라지지 않는다.
