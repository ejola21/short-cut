---
title: "E6 AI 연결과 자동 구성 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-07"
updated: "2026-12-07"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e3-render/arch-epic-e3-render.md", "_bmad-output/arch-epic-e4-scenes/arch-epic-e4-scenes.md", "_bmad-output/arch-epic-e5-cardnews/arch-epic-e5-cardnews.md", "_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md", "https://code.claude.com/docs/en/legal-and-compliance", "https://learn.chatgpt.com/codex/non-interactive-mode.md"]
---

# E6 AI 연결과 자동 구성 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [이야기 사이 계약](#이야기-사이-계약) — compose 작업, 공급자 어댑터, 구성 요청서, 규칙 기반 구성기
- [구성 규칙](#구성-규칙) — 릴스와 카드뉴스
- [AI 와 확률적 요소의 경계](#ai-와-확률적-요소의-경계) — 검증, 재시도, 비용, 평가
- [불변 조건과 결정](#불변-조건과-결정) — AD-59 ~ AD-66
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것)

## 맥락과 물려받은 뼈대

상위 결정(뼈대):
- "AI 와 확률적 요소의 경계" 절: 공급자 4종(Claude Code CLI, Codex CLI, Anthropic API 키, OpenAI API 키), AI 는 제안만, 규칙 기반 대체, 사용량 제동
- INV-3(대본 글과 장면 목록만 보냄), INV-4(구독 자격 중계 금지)
- AD-7(검증기), AD-14(CLI 는 사용자가 설치한 수정되지 않은 것만, 출시 전 Q-1·Q-2 확인)

물려받는 계약:
- E3 계획 검증기와 계획 저장
- E4 장면 목록(`catalog.json` 의 `uses`, `textSlots`, `options`)
- E4 자막 강조(`emphasis`), 두 줄 자막(`meanings`)
- E5 덱 형식과 템플릿

**판단 기준:** 사용자는 2026-12-07 "판단이 어려우면 릴리컷 규칙을 따르라"고 했다. 구성 규칙(훅 위치, 장면 수, 권유 위치, 전체 화면 장면 제한)은 [릴리컷 조사 5번](../research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md)의 `COMPOSE_RULES` 동작을 우리 장면에 맞춰 다시 쓴 것이다. 릴리컷에는 MCP 경로에 검증기가 없었는데, 우리는 모든 경로에서 검증기를 거친다(AD-7).

**이 묶음이 만드는 것**
- 공급자 어댑터 4종과 공급자 찾기
- `compose` 작업(릴스 계획, 카드뉴스 덱)
- 구성 요청서(프롬프트)와 출력 파싱
- 규칙 기반 구성기
- 평가 묶음

**만들지 않는 것**
- 공급자 설정 화면, API 키 입력 화면: E7. 저장 방식은 이 문서가 정한다.
- MCP 로 Claude 가 직접 계획을 쓰는 경로: E9. E9 는 이 문서의 구성 요청서를 그대로 돌려준다(AD-65).

## 이야기 사이 계약

### `compose` 작업 (차선 `ai`)

입력:

```json
{
  "target": "reel",
  "brief": { "topic": "bored vs boring", "keyword": "표현", "look": "clean", "notes": "" },
  "provider": "auto",
  "quality": "fast"
}
```

- `target`: `reel` 이면 분석 결과(`transcript.json`, `track.json`)로 릴스 계획을 만든다. `cardnews` 면 덱을 만든다. 카드뉴스는 `brief.topic` 만 있어도 되고, 대본이 있으면 대본을 근거로 쓴다.
- `provider`: `auto`, `claude-cli`, `codex-cli`, `anthropic-api`, `openai-api`, `rules` 중 하나다.
  - `auto` 는 설정의 우선순위에서 쓸 수 있는 첫 공급자를 고른다.
  - `rules` 는 AI 없이 규칙 기반 구성기만 쓴다.
- `quality`: `fast` 또는 `best`. 설정에서 등급별 모델 이름을 정한다(코드에 고정하지 않음).

결과물:
- 릴스면 `plans/<planId>.json` 을 저장하고 `{ planId }` 와 검증 경고를 돌려준다.
- 카드뉴스면 `decks/<deckId>.json` 을 저장하고 `{ deckId }` 와 검증 경고를 돌려준다.
- `compose-log.json`(json, "구성 기록"): 공급자, 모델, 시도 횟수, 걸린 시간, 토큰 수(알 수 있을 때), 대체 여부. 대본 본문과 키는 넣지 않는다.

### 공급자 어댑터

```ts
interface ComposeProvider {
  id: 'claude-cli' | 'codex-cli' | 'anthropic-api' | 'openai-api'
  detect(): Promise<{ available: boolean; reason?: string; version?: string }>
  complete(req: { system: string; user: string; maxOutputTokens: number; tier: 'fast' | 'best' },
           ctx: { signal: AbortSignal; trackChild: (c: ChildProcess) => () => void }): Promise<{ text: string; usage?: { input: number; output: number } }>
}
```

| 공급자 | 찾기 | 실행 | 자격 |
|---|---|---|---|
| `claude-cli` | PATH 와 알려진 설치 위치에서 `claude` 를 찾고 `--version` 확인 | 자식 프로세스, 비대화 모드, 도구 사용 끔, 출력 JSON. 요청서는 표준입력으로 | 사용자의 Claude Code 로그인. short-cut 은 읽지 않음 |
| `codex-cli` | `codex` 를 찾고 `--version` 확인 | 자식 프로세스 `codex exec`, 읽기 전용 샌드박스, 작업 폴더는 비어 있는 임시 폴더 | 사용자의 Codex 로그인. short-cut 은 읽지 않음 |
| `anthropic-api` | 운영체제 자격 증명 저장소에 키가 있는지 | HTTPS 요청 | 사용자 API 키 |
| `openai-api` | 같음 | HTTPS 요청 | 사용자 API 키 |

정확한 CLI 플래그는 구현 첫 이야기에서 각 공식 문서로 확인하고 `docs/providers.md` 에 기록한다. 원칙은 세 가지다.
- 도구를 쓰지 못하게 한다.
- 파일을 고치지 못하게 한다.
- 한 번 응답하면 끝나게 한다.

### 구성 요청서

- **system:** 구성 규칙([구성 규칙](#구성-규칙)), 장면 목록 요약, 출력 JSON 스키마.
  - 장면 목록 요약은 장면마다 한 줄이다: id, 이름, 쓰임, 글자 칸, 주요 옵션과 기본값.
  - 출력 JSON 스키마는 릴스면 계획 스키마, 카드뉴스면 덱 스키마다.
- **user:** brief, 대본(문장마다 `[시작~끝 언어] 글`), 영상 길이, 얼굴 추적 여부.
- 대본은 최대 20,000자다. 넘으면 앞에서부터 자르고 경고한다.
- 응답 형식은 JSON 하나다. 파서는 첫 번째 완전한 JSON 객체를 꺼낸다.

### 규칙 기반 구성기

AI 가 없거나 실패할 때 쓰는 결정적 함수다. `composeByRules(transcript, catalog, brief) → plan`.
- 영상 전체에 `caption.basic` 을 놓는다. 영어 문장은 강조한다(E4 기본값).
- 첫 문장으로 `title.hook` 을 0~2.5초에 놓는다(첫 문장 앞 20자).
- 영어 문장 다음에 한국어 문장이 오면 그 구간에 `expr.card`(영어 + 한국어 뜻)를 놓는다. 최대 3개다.
- 마지막 3초에 `brief.keyword` 가 있으면 `cta.comment` 를 놓는다.
- 카메라: 7초마다 한 번 `camera.zoom-in`(3초)을 놓는다. 훅과 권유 구간은 뺀다.
- 카드뉴스는 템플릿 `tpl.today-expression` 의 견본 글자를 brief 로 바꾼다.

## 구성 규칙

### 릴스

릴리컷의 구성 동작을 우리 장면 기준으로 다시 정리했다.

| 규칙 | 내용 |
|---|---|
| 자막 | 영상 전체에 자막 장면 1개(`caption.*`). 영어 문장의 핵심 단어를 `emphasis` 에 넣는다 |
| 훅 | 첫 2~3초에 `uses` 가 `hook` 인 제목 장면 1개 |
| 장면 수 | 영상 10초당 3~4개(자막·색 보정 제외). 60초면 18~24개 |
| 카메라 | 카메라 장면 사이 간격 2초 이상, 한 번에 3초 이하. 갑작스러운 확대 금지(E4 기본값) |
| 표현 장면 | 영어 표현이 처음 나오는 구간에 `expr.card` 나 `caption.dual`. 같은 표현을 다시 설명하는 구간에 `expr.compare` 나 `expr.quiz` |
| 전체 화면 장면 | 1~2개. 훅과 마지막 권유 구간에는 넣지 않는다 |
| 권유 | 마지막 3~5초에 `uses` 가 `cta` 인 장면 1개. 키워드가 있으면 `cta.comment` |
| 사람 뒤 글자 | 1개 이하. 얼굴 추적이 없으면 넣지 않는다 |
| 겹침 | 같은 시간에 글자 장면은 자막 외 1개까지 |
| 시간 | 모든 시간은 초 단위이고 `start < end`, 영상 길이 안 |

### 카드뉴스

| 규칙 | 내용 |
|---|---|
| 장 수 | 5~8장 |
| 순서 | 표지 → 본문 → 마무리 권유. 템플릿 중 하나를 골라 그 순서를 따른다 |
| 강조 | 장마다 핵심어 1~2개만 `{ }` 로 강조 |
| 글자 양 | 카드 매니페스트의 글자 칸 최대 길이를 넘지 않는다 |
| 근거 | 대본이 있으면 대본에 나온 표현과 예문을 우선 쓴다. 대본에 없는 사실을 지어내지 않는다 |

## AI 와 확률적 요소의 경계

- **결정적 코드가 마지막 판단을 한다.** 모든 AI 출력은 E3 계획 검증기 또는 E5 덱 검증기를 지난다. 이어서 구성 규칙 검사기가 위 표의 규칙을 검사한다.
- **검사기 결과의 처리:**
  - 검증기가 항목을 고치거나 버린 것은 경고로 남긴다.
  - 규칙 위반(훅 없음, 권유 없음, 장면 수 범위 밖)은 경고로 남긴다.
  - 스키마 자체가 깨지면 실패로 본다.
- **재시도:** 실패하면 같은 공급자에게 한 번 더 요청한다. 이때 검증 오류 목록을 요청서에 붙인다. 두 번째도 실패하면 규칙 기반 구성기로 넘어가고 "AI 구성에 실패해 기본 규칙으로 만들었어요" 경고를 남긴다.
- **비용과 시간 제동:**
  - 구성 1회에 공급자 호출은 최대 2번이다.
  - 응답 토큰 상한은 8,000 이다.
  - `compose` 작업 시간 제한은 3분(E1)이다. CLI 는 호출마다 90초 제한이다.
- **개인정보:**
  - 공급자에는 대본 글, brief, 장면 목록 요약만 보낸다. 영상, 음성, 얼굴 데이터, 파일 경로는 보내지 않는다.
  - 처음 AI 구성을 쓸 때 화면(E7)이 "대본 글을 선택한 AI 서비스로 보냅니다" 동의를 받는다.
- **평가 관문:**
  - 직접 쓴 대본 20개(한국어 10, 한·영 혼합 10)를 고정 자료로 둔다.
  - 공급자마다 다음을 잰다: 검증기 통과율, 구성 규칙 위반 수, 걸린 시간, 토큰 수.
  - 출시 조건은 검증기 통과율 95% 이상, 규칙 위반 평균 1개 이하다.
  - 평가는 API 키나 CLI 가 있는 개발 환경에서만 돈다. 자동 테스트에서는 녹화한 응답으로 파서와 검증 경로만 검사한다.

## 불변 조건과 결정

### AD-59 — 구성은 `compose` 작업 하나이고 결과는 계획·덱 저장소에 새 id 로 남긴다
- **Binds:** E1, E3, E5, E6, E7, E9
- **Prevents:** AI 결과를 화면이나 MCP 가 따로 받아 저장 방식이 갈리는 문제.
- **Rule:** `compose` 처리기는 검증한 계획이나 덱을 E3·E5 저장소에 새 id 로 저장하고, 그 id 를 결과로 돌려준다. 화면과 MCP 는 그 id 로 `preview`·`render`·`cardnews` 를 요청한다.

### AD-60 — 공급자 어댑터는 같은 인터페이스이고, CLI 는 도구 없이 한 번만 응답하게 실행한다
- **Binds:** E6
- **Prevents:** CLI 가 사용자 파일을 고치거나 명령을 실행하는 문제. 공급자마다 처리기가 갈리는 문제.
- **Rule:**
  - CLI 공급자는 비어 있는 임시 작업 폴더에서, 도구와 파일 쓰기를 끈 비대화 모드로 실행한다.
  - 요청서는 표준입력으로 넘긴다. 명령줄 인자에 대본을 넣지 않는다.
  - CLI 자식 프로세스는 `ctx.trackChild` 로 등록한다.
  - short-cut 은 CLI 의 인증 파일과 설정 파일을 읽지 않는다(INV-4).

### AD-61 — API 키는 운영체제 자격 증명 저장소에만 둔다
- **Binds:** E6, E7, E8
- **Prevents:** 키가 설정 파일, 로그, 작업 기록에 평문으로 남는 문제.
- **Rule:** 엔진 호스트는 Electron `safeStorage` 또는 운영체제 자격 증명 저장소로 키를 보관한다. 키는 로그, `compose-log.json`, 오류 메시지에 넣지 않는다. 화면은 키의 앞 4자와 뒤 4자만 보여 준다.

### AD-62 — 출시 빌드의 CLI 공급자는 확인 기록이 있어야 켜진다
- **Binds:** E6, E8
- **Prevents:** Anthropic·OpenAI 확인(뼈대 Q-1, Q-2) 없이 CLI 공급자를 출시하는 문제(상위 AD-14).
- **Rule:**
  - 빌드 설정 `providers.cli.release` 의 기본은 `false` 다.
  - 출시 빌드 단계는 `docs/legal/cli-providers.md` 에 두 회사의 확인 결과와 날짜가 적혀 있을 때만 이 값을 `true` 로 바꿀 수 있다.
  - 개발 빌드는 항상 켠다.

### AD-63 — AI 출력은 검증기와 구성 규칙 검사기를 지나고, 두 번 실패하면 규칙 기반 구성기를 쓴다
- **Binds:** E3, E5, E6
- **Prevents:** 깨진 AI 출력이 렌더까지 가는 문제. AI 가 없으면 아무것도 못 만드는 문제.
- **Rule:**
  - 처리기는 AI 출력을 파싱하고 스키마 검증을 한다. 실패하면 오류 목록을 붙여 한 번 다시 요청한다.
  - 다시 실패하면 규칙 기반 구성기의 결과를 저장한다.
  - 구성 규칙 위반은 결과를 막지 않고 경고로만 남긴다.

### AD-64 — 구성 규칙과 장면 목록 요약은 한 곳에서 만든다
- **Binds:** E6, E9
- **Prevents:** 앱 내 AI 와 MCP 경로(Claude 가 직접 계획을 쓰는 경우)가 서로 다른 규칙을 쓰는 문제(릴리컷은 두 규칙 글이 따로 있었다).
- **Rule:** `compose/rules.ts` 가 구성 규칙 글, 장면 목록 요약, 출력 스키마 설명을 만든다. 앱 내 공급자와 E9 의 MCP 구성 요청서 도구는 이 함수만 쓴다.

### AD-65 — MCP 경로는 앱이 AI 를 부르지 않고 구성 요청서를 돌려준다
- **Binds:** E6, E9
- **Prevents:** Claude Desktop 안에서 쓰는데도 앱이 별도 AI 를 또 부르는 문제.
- **Rule:**
  - E9 의 `compose_brief` 도구는 AD-64 의 요청서 글을 돌려준다.
  - Claude 가 그 요청서로 쓴 계획은 `plan_submit` 도구로 받는다.
  - 받은 계획은 같은 검증기와 구성 규칙 검사기를 지난다.

### AD-66 — 공급자 우선순위의 기본은 CLI 다음 API 키다
- **Binds:** E6, E7
- **Prevents:** 사용자가 이미 가진 구독을 두고 API 비용이 먼저 나가는 문제.
- **Rule:** `provider: "auto"` 의 기본 순서는 `claude-cli` → `codex-cli` → `anthropic-api` → `openai-api` → `rules` 다. 사용자는 설정(E7)에서 순서를 바꿀 수 있다. 출시 빌드에서 CLI 가 꺼져 있으면(AD-62) CLI 를 건너뛴다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 뼈대 "AI 와 확률적 요소의 경계" 절의 수치를 이 문서 값으로 맞춘다. 대본 20,000자, 호출 2번은 그대로다. 응답 토큰 8,000, CLI 90초를 더한다.
- 계약 목록에 "compose 작업 입력·결과", 담당 E6 를 등록한다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E6-S1 | **공급자 어댑터 4종과 찾기:** 공식 문서로 CLI 플래그 확인(`docs/providers.md`), 키 보관(AD-61), 출시 빌드 게이트(AD-62) | 공급자별 찾기·실행 테스트(가짜 CLI), 키가 로그에 없음 |
| E6-S2 | **구성 요청서와 규칙:** `compose/rules.ts`(AD-64), 출력 파서, 구성 규칙 검사기 | 녹화 응답으로 파서·검사기 테스트 |
| E6-S3 | **규칙 기반 구성기** (릴스, 카드뉴스) | 고정 대본 20개로 검증기 통과 100% |
| E6-S4 | **compose 작업:** 재시도와 대체(AD-63), 저장(AD-59), 구성 기록 | 실패 경로 테스트 |
| E6-S5 | **평가 묶음과 실측:** 고정 대본 20개, 개발 환경의 공급자로 평가. 촬영본으로 AI 구성 → 렌더 | 평가 표, 사용자가 AI 구성 결과 영상 확인 |

**미룬 것**
- 공급자 설정·API 키 입력·동의 화면: E7
- MCP 도구: E9
- 이미지 생성 AI: 2차
