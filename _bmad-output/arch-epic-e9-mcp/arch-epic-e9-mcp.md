---
title: "E9 MCP 어댑터(2단계) 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-07"
updated: "2026-12-07"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e1-engine-host/arch-epic-e1-engine-host.md", "_bmad-output/arch-epic-e6-compose/arch-epic-e6-compose.md", "_bmad-output/research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md", "_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md"]
---

# E9 MCP 어댑터(2단계) 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [이야기 사이 계약](#이야기-사이-계약) — 도구 목록, 연결, 배포
- [불변 조건과 결정](#불변-조건과-결정) — AD-81 ~ AD-86
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것)

## 맥락과 물려받은 뼈대

상위 결정:
- 혼합형 2단계(뼈대 결정). MCP 어댑터는 작업 API 의 손님이다(AD-1, AD-2, AD-3).
- 작업 상태 값은 MCP tasks 와 같다(AD-2).
- AI 구성은 MCP 경로에서 요청서를 돌려준다(E6 AD-64, AD-65).

근거([배포 방식 비교 조사](../research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md)):
- Claude Desktop 은 로컬 도구 호출을 약 60초에 끊는다. tasks 지원 근거는 없다.
- 플러그인의 로컬 MCP 는 일반 채팅에서 무시되고 Cowork·Claude Code 에서 돈다.
- `.mcpb` 확장은 Desktop 이 Node 를 함께 제공하므로 Node 서버가 설치 문제가 가장 적다.
- MCP 도구가 돌려준 그림은 Desktop 에서 잘 안 보인다는 보고가 있다. 결과는 파일 경로와 "앱에서 열기"로 알려 준다.

**판단 기준:** 도구 흐름은 [릴리컷 조사 1·9번](../research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md)의 도구 순서를 따른다.
- 릴리컷 도구 순서: 컷편집 → 대본 → 구성 요청서 → 확인 그림 → 만들기
- 릴리컷은 도구 하나가 렌더 끝까지 기다렸다. 우리는 작업 번호로 바꾼다.

## 이야기 사이 계약

### 도구 목록

모든 도구는 2초 안에 돌려준다. 오래 걸리는 일은 작업 번호를 돌려준다.

| 도구 | 하는 일 | 돌려주는 것 |
|---|---|---|
| `shortcut_status` | 앱 상태, 모델 준비 여부 | 글 |
| `reel_start` | 영상 절대 경로로 프로젝트를 만들고 분석 시작 | projectId, jobId |
| `job_wait` | 작업 상태를 최대 `seconds`(기본 20, 최대 40)초 기다렸다 돌려줌 | 상태, 진행률, 다음 할 일 문장 |
| `compose_brief` | 구성 요청서(규칙, 장면 목록 요약, 대본) | 글 |
| `plan_submit` | Claude 가 쓴 계획 JSON 저장과 검증 | planId, 경고 목록 |
| `compose_auto` | 앱 안 AI 로 구성(사용자가 원할 때) | jobId |
| `preview_start` | 정지 화면 미리보기 시작 | jobId |
| `preview_result` | 미리보기 결과: 한눈에보기 그림(이미지 내용)과 경로 | 그림 + 글 |
| `render_start` | 완성 렌더 시작 | jobId |
| `result_open` | 완성 파일 경로, 앱에서 열기 | 글 |
| `scenes_list` | 장면 목록(분류·쓰임으로 거르기) | 글 |
| `cardnews_start` | 주제·키워드로 카드뉴스(앱 안 AI 또는 `deck_submit` 뒤) | jobId |
| `deck_submit` | Claude 가 쓴 덱 저장과 검증 | deckId, 경고 목록 |

### 연결

1. 어댑터는 `engine.json` 을 읽고 `GET /v1/health` 를 부른다.
2. 실패하면 앱을 `--background` 로 띄우고 15초 동안 다시 시도한다(E1 계약).
3. 앱 위치는 다음 순서로 찾는다.
   - 맥: `/Applications/short-cut.app`, `~/Applications`
   - 윈도우: `%LOCALAPPDATA%\Programs\short-cut`
4. 찾지 못하면 "short-cut 앱을 먼저 설치해 주세요"와 내려받기 주소를 돌려준다.

### 배포

| 대상 | 형태 | 비고 |
|---|---|---|
| Claude Desktop 채팅 | `.mcpb`(Node 서버) | 더블클릭 설치. 공식 디렉터리는 닫혀 있어 우리 사이트에서 배포 |
| Claude Code·Cowork | Claude Code 플러그인(같은 서버 + 사용 안내 스킬) | 플러그인 업로드 또는 마켓플레이스 |
| 그 밖의 MCP 클라이언트 | `npx`/실행 파일 stdio 서버 | 설정 안내 문서 |

## 불변 조건과 결정

### AD-81 — 어댑터는 Node 하나의 얇은 서버이고 일을 하지 않는다
- **Binds:** E9
- **Prevents:** 어댑터가 엔진 기능을 복제해 두 구현이 갈리는 문제. Python·ffmpeg 를 어댑터가 따로 요구하는 문제.
- **Rule:**
  - 어댑터는 MCP TypeScript SDK 로 만든 stdio 서버이고, 작업 API 를 부르는 일만 한다.
  - 어댑터는 영상·모델·장면 파일을 읽거나 쓰지 않는다. 예외는 미리보기 그림을 이미지 내용으로 돌려주기 위해 읽는 것뿐이다.

### AD-82 — 긴 일은 시작 도구와 `job_wait` 로 나누고, 기다림은 40초 이하다
- **Binds:** E9
- **Prevents:** Claude Desktop 의 약 60초 차단에 걸리는 문제.
- **Rule:**
  - 시작 도구는 작업을 만들고 바로 돌려준다.
  - `job_wait` 는 최대 40초 동안 작업 상태를 보다가 끝나거나 시간이 다 되면 돌려준다.
  - 돌려주는 글에 다음 할 일 문장을 넣는다. 예: "아직 만드는 중이에요(62%). job_wait 를 다시 불러 주세요."
  - 클라이언트가 MCP tasks 를 지원하면, 어댑터는 같은 작업을 tasks 로도 알린다(선택).

### AD-83 — Claude 가 쓴 계획·덱은 앱 AI 결과와 같은 검증을 지난다
- **Binds:** E3, E5, E6, E9
- **Prevents:** MCP 경로만 검증을 건너뛰는 문제(릴리컷의 문제).
- **Rule:** `plan_submit`·`deck_submit` 은 E3·E5 검증기와 E6 구성 규칙 검사기를 지나고, 경고를 그대로 돌려준다. 스키마가 깨지면 고칠 점을 문장으로 돌려주고 저장하지 않는다.

### AD-84 — 결과는 경로와 "앱에서 열기"로 알려 주고, 그림은 미리보기 한 장만 보낸다
- **Binds:** E9
- **Prevents:** Desktop 에서 도구 그림이 잘 보이지 않는 문제에 기대는 흐름.
- **Rule:**
  - `preview_result` 만 이미지 내용(한눈에보기 JPG, 최대 1장, 긴 변 1080px)을 돌려주고 경로도 함께 적는다.
  - 완성 영상은 경로 글과 `result_open`(앱 창에서 재생)으로 알린다.

### AD-85 — 어댑터 안내 스킬은 정해진 질문 순서를 쓴다
- **Binds:** E7, E9
- **Prevents:** Claude 가 매번 다른 순서로 묻거나 도구 순서를 틀리는 문제.
- **Rule:**
  - 플러그인의 스킬 문서는 E7 의 2단계 질문 4개와 자료 질문을 같은 순서로 묻게 한다.
  - 이어서 도구를 `reel_start` → `job_wait` → `compose_brief` → `plan_submit` → `preview_start` → `job_wait` → `preview_result` → (확인) → `render_start` → `job_wait` → `result_open` 순서로 부르게 한다.
  - 질문 문장은 E7 의 `strings.ko.ts` 와 같은 문장을 쓴다.

### AD-86 — 어댑터 버전은 작업 API 버전과 맞춰 확인한다
- **Binds:** E1, E9
- **Prevents:** 앱과 어댑터 버전이 달라 도구가 조용히 실패하는 문제.
- **Rule:** 어댑터는 시작할 때 `health.apiVersion` 을 확인한다. 맞지 않으면 모든 도구가 "앱을 업데이트해 주세요" 또는 "확장을 업데이트해 주세요"를 돌려준다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 뼈대 기능 지도 E9 의 따르는 결정에 AD-81~AD-86 을 더한다. 충돌은 없다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E9-S1 | **어댑터 서버와 연결:** stdio 서버, `engine.json` 연결과 앱 띄우기, 버전 확인(AD-86), `shortcut_status`, `scenes_list` | 앱 꺼진 상태에서 자동 기동 시험 |
| E9-S2 | **작업 도구:** 나머지 도구, `job_wait`(AD-82), 제출 검증(AD-83), 미리보기 그림(AD-84) | 모든 도구 2초 이내(job_wait 제외), 계약 테스트 |
| E9-S3 | **배포 묶음:** `.mcpb`, Claude Code 플러그인과 안내 스킬(AD-85) | Claude Desktop 과 Claude Code 에서 촬영본으로 끝까지 만들기 |
| E9-S4 | **사용자 검토:** Claude Desktop 채팅에서 "이 영상으로 릴스 만들어 줘"로 완성까지 | 사용자 확인 |

**미룬 것**
- MCP Apps(대화 안 장면 고르기 화면): 1차 검토 뒤
- 원격 커넥터: 하지 않음(로컬 엔진에 닿지 않음)
