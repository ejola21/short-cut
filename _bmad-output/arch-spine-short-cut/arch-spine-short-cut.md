---
title: "short-cut 아키텍처 뼈대"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
category: delivery
status: final
created: "2026-12-06"
updated: "2026-12-06"
sources: ["_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md", "_bmad-output/research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md", "https://code.claude.com/docs/en/legal-and-compliance", "https://learn.chatgpt.com/codex/non-interactive-mode.md", "https://learn.chatgpt.com/codex/auth.md", "https://developers.openai.com/siwc/token-sharing-open-source.md"]
---

# short-cut 아키텍처 뼈대

## 목차

- [맥락과 물려받은 불변 조건](#맥락과-물려받은-불변-조건) — 사용자, 통과 조건, 정책 제약
- [설계 방식과 경계](#설계-방식과-경계) — 프로세스 구성, 의존 방향
- [AI 와 확률적 요소의 경계](#ai-와-확률적-요소의-경계) — AI 연결 어댑터, 검증기, 대체 경로
- [불변 조건과 결정](#불변-조건과-결정) — AD-1 ~ AD-14
- [일관성 규약](#일관성-규약) — 이름, 경로, 시간, 오류
- [기술 스택](#기술-스택) — 확정 버전과 착수 시 확인할 버전
- [구조 씨앗과 운영](#구조-씨앗과-운영) — 폴더 구조, 배포, 운영 범위, 핵심 개체
- [계약 목록](#계약-목록) — 묶음 사이 계약 파일 위치
- [기능 지도](#기능-지도) — E1 ~ E9 와 담당 결정
- [명시적으로 미룬 결정](#명시적으로-미룬-결정) — 아래 단계 문서로 넘길 것
- [남은 질문](#남은-질문) — 출시 전 확인할 것

## 맥락과 물려받은 불변 조건

short-cut 은 말하는 영상으로 인스타 릴스와 카드뉴스를 만드는 데스크톱 도구다. 모든 영상 처리는 사용자 컴퓨터에서 한다. 이 문서는 두 조사에 근거한다.

- [릴리컷 내부 구조 조사](../research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md): 쇼트컷이 업그레이드하는 원래 제품(릴리컷)의 동작 조사.
- [Claude Desktop 과 Electron 비교 조사](../research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md): 형태 결정의 근거. 결정은 혼합형이며 단계를 나눈다.

PRD 는 아직 없다. 아래 불변 조건(INV)은 사용자가 2026-12-06 에 확인한 요구 사항이다.

- **INV-1 — 두 운영체제:** short-cut 은 macOS 와 Windows 에서 같은 기능을 제공한다.
- **INV-2 — 비개발자 설치:** 사용자는 설치 프로그램 실행과 화면 안내만으로 첫 영상을 만든다. 터미널, 설정 파일 편집, 별도 Python 설치를 요구하지 않는다.
- **INV-3 — 로컬 처리:** 영상과 음성은 사용자 컴퓨터를 떠나지 않는다. AI 에는 대본 글과 효과 목록만 보낸다.
- **INV-4 — 구독 자격 중계 금지:** short-cut 은 Claude.ai 나 ChatGPT 로그인 정보를 받거나 저장하거나 중계하지 않는다. 근거는 [Anthropic 법률·준수 문서](https://code.claude.com/docs/en/legal-and-compliance)다.
- **INV-5 — 릴리컷 계승:** 쇼트컷은 릴리컷을 업그레이드한 제품이다. 권리자가 릴리컷의 코드와 자원(효과, 템플릿, 모션 에셋, 효과음) 사용을 허락했다(2026-12-07 사용자 확인). 릴리컷 기능은 가져와 개선한다. 사용자에게 보이는 설명은 "릴리컷 기능을 더 쉽고 좋게 업그레이드"라는 관점으로 쓴다.
- **INV-6 — 한국어:** 화면, 안내, 오류 문구는 한국어다. 한글 사용자 이름이 들어간 경로에서도 동작한다.

수치 목표(OKR)는 PRD 가 없어 아직 없다. 아래 값은 사용자가 2026-12-06 에 확인한 설계 목표다.
- **OKR-1 — 첫 영상까지 시간:** 설치 시작부터 첫 완성 영상까지 30분 이내(내려받기 포함)
- **OKR-2 — 렌더 속도:** 1분 세로 영상 렌더가 최근 3년 안의 노트북에서 5분 이내
- **OKR-3 — 응답성:** 작업 API 의 모든 요청은 2초 안에 응답한다. Claude Desktop 의 약 60초 차단을 넉넉히 피하는 값이다.

## 설계 방식과 경계

**설계 방식:** 하나의 데스크톱 앱 안에 "엔진 호스트"를 두는 로컬 서비스 구조다. 화면(UI)과 MCP 어댑터는 엔진 호스트의 같은 작업 API 를 쓰는 손님이다.

| 구성 요소 | 실행 위치 | 맡는 일 | 맡지 않는 일 |
|---|---|---|---|
| **엔진 호스트** | Electron 메인 프로세스(Node). 창 없이도 돈다 | 작업 API(HTTP), 작업 큐, 작업 상태 저장, 워커 감독, AI 연결 어댑터, 계획 검증기 | 화면 그리기, 받아쓰기 계산 |
| **분석 도구** | whisper.cpp 실행 파일(자식 프로세스) + Electron 숨은 분석 창(MediaPipe 웹) + 엔진 호스트의 컷 계획 코드 | 받아쓰기, 컷 계획, 얼굴·사람 추적, 마스크 만들기 | 렌더링, 네트워크 |
| **렌더 워커** | Electron 숨은 창(Chromium) + ffmpeg | 장면 HTML 을 시간 t 로 찍어 프레임 만들기, 합성, 인코딩 | 작업 순서 결정 |
| **화면(UI)** | Electron 창 | 영상 고르기, 미리보기, 진행 표시, 결과 열기 | 작업 실행 로직 |
| **MCP 어댑터** (2단계) | Node stdio MCP 서버 | MCP 도구 ↔ 작업 API 변환, 엔진 호스트가 꺼져 있으면 띄우기 | 작업 실행 |
| **장면 라이브러리** | 앱에 들어 있는 HTML/JS/CSS | 자막·효과·모션 그래픽·카드뉴스 장면 | 상태 보관 |

```mermaid
flowchart LR
  UI[화면 UI] -->|작업 API HTTP| HOST[엔진 호스트]
  MCP[MCP 어댑터 2단계] -->|작업 API HTTP| HOST
  CLAUDE[Claude Desktop / Claude Code] -->|stdio MCP| MCP
  HOST -->|자식 프로세스| WC[whisper.cpp]
  HOST -->|IPC| AW[분석 창 MediaPipe 웹]
  HOST -->|IPC| RW[렌더 워커 숨은 창]
  RW -->|장면 로드| SCN[장면 라이브러리]
  RW -->|프레임 파이프| FF[ffmpeg]
  HOST -->|AI 연결 어댑터| AI[(claude CLI / codex CLI / API 키)]
```

의존 방향은 한쪽뿐이다. 화면과 MCP 어댑터는 작업 API 만 안다. 워커들은 엔진 호스트를 모른다. 장면 라이브러리는 아무것도 부르지 않는다.

**핵심 개체의 주인**
- 작업(Job), 프로젝트(Project), 계획(Plan): 엔진 호스트
- 대본(Transcript), 컷 목록(CutList), 추적 데이터(Track): 분석 도구가 만들고, 엔진 호스트가 프로젝트 폴더에 저장
- 장면(Scene): 장면 라이브러리

**인증과 감사**
- 작업 API 는 127.0.0.1 에만 열고 접근 토큰을 요구한다(AD-3).
- 작업 기록은 작업 폴더의 로그 파일이 감사 기록이다.

**측정 고리:** 작업마다 단계별 소요 시간(분석, 렌더, 인코딩)을 작업 기록에 남긴다. OKR-2 를 확인하는 근거가 된다. 사용 통계를 밖으로 보내는 기능은 없다 1단계에는 원격 사용 통계가 없다(사용자 확인)..

## AI 와 확률적 요소의 경계

확률적 요소는 두 가지다. 받아쓰기(whisper)와 자동 구성(LLM)이다.

- **AI 는 제안만 한다.** 자동 구성의 결과는 계획 초안이다. 결정적 코드인 계획 검증기가 초안을 스키마에 맞추고, 고칠 수 없는 항목은 버린다(AD-7). 렌더는 검증을 통과한 계획만 받는다.
- **AI 연결 어댑터:** 공급자 네 가지를 같은 인터페이스(`compose(대본, 효과 목록, 지시) → 계획 초안`)로 감싼다.

| 공급자 | 사용자 준비 | 비용을 내는 쪽 | 1단계 상태 |
|---|---|---|---|
| Claude Code CLI (`claude -p`) | Claude Code 설치와 로그인 | 사용자 구독 또는 사용자 키 | 정식. 출시 전 Anthropic 확인 필수(Q-1) |
| Codex CLI (`codex exec`) | Codex 설치와 로그인 | 사용자 ChatGPT 요금제 또는 키 | 정식. 출시 전 OpenAI 확인 필수(Q-2) |
| Anthropic API 키 | 키 입력 | 사용자 | 정식 |
| OpenAI API 키 | 키 입력 | 사용자 | 정식 |

- **모델 이름:** 코드에 고정하지 않는다. 설정 파일에 "빠름"과 "고품질" 두 등급으로 둔다.
- **AI 가 없거나 실패할 때:** 규칙 기반 구성기가 대신한다. 규칙 기반 구성기는 전체 자막, 첫 3초 제목, 숫자·순서 문장의 효과만으로 계획을 만든다.
- **AI 가 망가진 응답을 낼 때:** 검증기가 거부하면 같은 공급자로 1번만 다시 시도한다. 그래도 실패하면 규칙 기반 구성기로 넘어간다.
- **자격 정보:** API 키는 macOS 키체인과 Windows 자격 증명 관리자에만 저장한다. CLI 공급자는 사용자의 CLI 가 자기 로그인을 쓰고, short-cut 은 CLI 의 인증 파일을 읽지 않는다(INV-4).
- **도구 권한:** CLI 공급자는 도구 사용 없이 글만 받는 모드로 실행한다. 프롬프트로 파일 수정이나 명령 실행이 일어나지 않게 한다. 정확한 플래그는 E6 에서 정한다.
- **사용량 제동:** 자동 구성 1회에 AI 호출은 최대 2번이다. 대본은 최대 20,000자까지만 보낸다 [ASSUMPTION: 수치는 E6 에서 조정].
- **평가 관문:** 고정 대본 20개에 대해 검증기 통과율 95% 이상을 출시 조건으로 둔다 [ASSUMPTION: E6 에서 확정].
- **받아쓰기:** 결과가 비거나 말이 없으면 컷편집을 건너뛰고 사용자에게 알린다. 받아쓰기 결과는 사용자가 화면에서 고칠 수 있다.

## 불변 조건과 결정

### AD-1 — 엔진 호스트는 앱 안의 백그라운드 서비스다
- **Binds:** all
- **Prevents:** 화면과 MCP 어댑터가 서로 다른 엔진을 띄워 작업 상태가 갈라지는 문제.
- **Rule:** 엔진 호스트는 Electron 메인 프로세스에서 돈다. 엔진 호스트는 창이 없어도 트레이에서 실행을 유지한다. 컴퓨터 한 대에 엔진 호스트는 하나만 실행한다.
- **Why:** 렌더에 Chromium 이 필요하므로(AD-4) 엔진과 Electron 을 분리하면 프로세스만 늘어난다.

### AD-2 — 작업 API 는 짧은 요청과 작업 번호로 동작한다
- **Binds:** E1, E7, E9
- **Prevents:** 몇 분 걸리는 렌더가 Claude Desktop 의 약 60초 차단이나 UI 멈춤을 일으키는 문제.
- **Rule:** 작업 API 는 모든 요청에 2초 안에 응답한다(OKR-3). 긴 일은 `작업 시작` 이 작업 번호를 돌려주고, `상태`·`결과`·`취소` 요청으로 다룬다. 작업 상태 값은 `working`, `input_required`, `completed`, `failed`, `cancelled` 다.
- **Why:** 상태 값을 MCP tasks 확장과 같게 두면 2단계 MCP 어댑터가 그대로 옮기기만 하면 된다.

### AD-3 — 작업 API 는 127.0.0.1 무작위 포트와 접근 토큰을 쓴다
- **Binds:** E1, E7, E9
- **Prevents:** 같은 컴퓨터의 다른 프로그램이나 웹 페이지가 작업 API 를 부르는 문제. 고정 포트 충돌.
- **Rule:** 엔진 호스트는 127.0.0.1 의 빈 포트에서 작업 API 를 연다. 엔진 호스트는 실행할 때마다 새 접근 토큰을 만든다. 엔진 호스트는 포트와 토큰을 데이터 폴더의 `engine.json` 에 쓴다. 이 파일은 현재 사용자만 읽을 수 있다.
- **Why:** Figma 의 고정 포트 방식은 방화벽과 충돌 문제가 보고됐다(비교 조사 [24]).

### AD-4 — 그래픽은 HTML 장면으로 만들고 Chromium 이 렌더한다
- **Binds:** E3, E4, E5
- **Prevents:** 효과마다 Python 그리기 코드를 짜는 비용, 사용자 컴퓨터에 Chrome 이 따로 필요한 문제.
- **Rule:** 모든 자막, 효과, 모션 그래픽, 카드뉴스 장면은 HTML/JS/CSS 장면이다. 장면은 `seek(t)` 를 제공하고, 같은 t 에 항상 같은 화면을 그린다. 렌더 워커는 Electron 숨은 창에서 장면을 찍는다.
- **Why:** 사용자가 2026-12-06 에 고름. 첫 작업은 정확한 프레임 렌더 검증이다(E3 의 S-1).

### AD-5 — 합성은 "원본 + 투명 장면 프레임 + 마스크"로 한다
- **Binds:** E2, E3, E4
- **Prevents:** 렌더 워커와 분석 워커가 서로 다른 방식으로 영상을 합쳐 결과가 갈라지는 문제.
- **Rule:**
  - 렌더 워커는 장면을 투명 배경 프레임으로 찍는다.
  - ffmpeg 가 원본 영상 위에 그 프레임을 합성한다.
  - 확대·흔들림 같은 화면 움직임은 계획에서 계산한 ffmpeg 필터로 처리한다.
  - "사람 뒤 글자" 같은 효과는 분석 도구가 만든 사람 마스크 영상을 합성 단계에서 쓴다.
- **Why:** 원본 영상을 Chromium 으로 다시 보내지 않아도 되고, 원본 화질이 유지된다. [ASSUMPTION: S-1 에서 속도 확인]

### AD-6 — 분석은 Python 없이 whisper.cpp 와 MediaPipe 웹으로 한다 (2026-12-06 S-4 결과로 개정)
- **Binds:** E1, E2, E8
- **Prevents:** 약 2GB Python 런타임 배포·서명 부담, PyAV 에 든 GPL 코덱(libx264·libx265) 문제, 분석 도구가 네트워크나 작업 폴더 밖 파일을 건드리는 문제.
- **Rule:**
  - 받아쓰기는 우리가 빌드해 앱에 넣은 whisper.cpp 실행 파일(MIT)을 작업마다 자식 프로세스로 실행한다.
  - 얼굴 검출과 사람 마스크는 Electron 숨은 분석 창에서 `@mediapipe/tasks-vision`(Apache-2.0)을 앱에 든 WASM·모델로 실행한다. 분석 창은 외부 주소를 요청하지 않는다.
  - 컷 계획은 엔진 호스트의 TypeScript 코드가 결정적으로 계산한다.
  - 분석 도구는 엔진 호스트가 지정한 작업 폴더와 프로젝트 분석 폴더에만 쓴다.
- **Why:** S-4 에서 맥 기준 받아쓰기 약 4배 빠름, 설치 450~550MB 감소, 마스크 결과 일치도 0.997 이상. 대신 단어 끝 시각 오차가 커서(평균 약 0.5초) E2 가 소리 크기로 보정한다. 처음 결정(Python 분석 워커)은 S-4 결과로 사용자가 바꿨다.

### AD-7 — 계획은 하나의 JSON 스키마로 정하고, 검증기를 반드시 거친다
- **Binds:** E1, E3, E4, E6, E9
- **Prevents:** AI 초안, UI 편집, MCP 입력이 서로 다른 계획 형식을 만드는 문제. 릴리컷의 MCP 경로에 검증기가 없던 문제(내부 조사 5번).
- **Rule:** 계획 스키마 파일은 하나다(`packages/schema/plan.schema.json`). 모든 계획은 렌더 전에 계획 검증기를 통과한다. 계획 검증기는 모르는 장면을 버린다. 계획 검증기는 시간을 영상 길이 안으로 자른다. 계획 검증기는 0.15초보다 짧은 항목을 버린다.

### AD-8 — 장면은 매니페스트로 자기를 설명한다
- **Binds:** E4, E5, E6
- **Prevents:** 효과 옵션을 소스 코드에서 정규식으로 긁어내는 방식(릴리컷 `_opts_of`)처럼 목록과 실제가 어긋나는 문제.
- **Rule:** 장면 폴더마다 `scene.json` 매니페스트를 둔다. 매니페스트에는 id, 이름, 분류, 길이, 글자 칸, 옵션 스키마, 쓰임(훅·근거·권유 등)이 들어간다. 효과 목록, AI 에 보내는 목록, UI 고르기 화면은 모두 매니페스트에서 만든다.

### AD-9 — 작업마다 자기 폴더를 가진다
- **Binds:** E1, E3, E5
- **Prevents:** 같은 폴더로 동시에 부르면 `plan.json` 과 결과물이 서로 덮어써지는 문제(내부 조사 11번).
- **Rule:** 엔진 호스트는 작업마다 `projects/<프로젝트id>/jobs/<작업id>/` 폴더를 만든다. 완성 파일만 사용자가 고른 결과 폴더로 복사한다. 렌더 작업은 한 번에 하나만 실행하고, 나머지는 대기열에서 기다린다.

### AD-10 — whisper 모델은 첫 실행 때 내려받아 앱 밖에 둔다 (2026-12-06 S-4 결과로 개정)
- **Binds:** E8
- **Prevents:** 설치 파일이 수백 MB 더 커지는 문제, 작은 코드 수정에도 업데이트가 커지는 문제(비교 조사 2번).
- **Rule:**
  - 설치 파일에는 Electron 앱, 장면 라이브러리, LGPL ffmpeg, whisper.cpp 실행 파일, MediaPipe 웹 WASM·모델(약 31MB)을 넣는다.
  - 엔진 호스트는 첫 실행 때 whisper 모델(기본 medium 약 1.5GB, 선택 small 약 488MB)을 데이터 폴더에 내려받는다. Python 런타임은 배포하지 않는다.
  - 각 묶음은 버전과 SHA-256 으로 확인한다.
  - 내려받기는 화면에 진행률을 보여 주고, 끊기면 이어서 받는다.

### AD-11 — 한글 경로를 피하는 작업 경로를 쓴다
- **Binds:** all
- **Prevents:** 한글 사용자 이름 경로에서 네이티브 도구(ffmpeg, whisper.cpp)가 깨지는 문제(비교 조사 [23]).
- **Rule:**
  - 엔진 호스트는 시작할 때 데이터 폴더 경로가 ASCII 인지 확인한다.
  - ASCII 가 아니면 엔진 호스트는 캐시, 임시 파일, 런타임을 ASCII 경로에 둔다. Windows 는 `C:\ProgramData\ShortCut\<사용자 해시>`, macOS 는 `/Users/Shared/ShortCut/<사용자 해시>` 다.
  - ffmpeg 와 whisper.cpp 에 넘기는 경로는 작업 폴더 안의 ASCII 이름만 쓴다.
  - 사용자 결과 폴더는 한글이어도 되며, 마지막에 복사만 한다.
- [ASSUMPTION: 공용 폴더 권한은 E8 에서 확인]

### AD-12 — ffmpeg 는 LGPL 빌드를 쓰고 H.264 는 운영체제 인코더로 만든다
- **Binds:** E3, E8
- **Prevents:** GPL 인 libx264 를 상용 앱에 넣는 라이선스 문제(비교 조사 [20]).
- **Rule:**
  - short-cut 은 LGPL ffmpeg 를 동적 링크로 넣는다.
  - H.264 인코딩은 macOS 에서 VideoToolbox, Windows 에서 Media Foundation 을 쓴다.
  - 하드웨어 인코더가 없으면 OpenH264 로 대신한다.
  - 앱 정보 화면에 ffmpeg 고지를 넣는다.
  - 받아쓰기용 오디오는 앱의 LGPL ffmpeg 로 16kHz 모노 WAV 로 풀어 whisper.cpp 에 넘긴다.
- [ASSUMPTION: 화질·속도는 S-2 에서 확인, 법률 검토는 Q-3]

### AD-13 — 모든 실행 파일을 서명한다
- **Binds:** E8
- **Prevents:** 공증 실패, 백신 오탐, 설치 경고로 비개발자가 포기하는 문제.
- **Rule:**
  - macOS 는 Developer ID 서명과 공증을 한다. 앱에 든 ffmpeg·whisper.cpp 실행 파일과 라이브러리도 하나하나 서명한다.
  - Windows 는 Azure Artifact Signing 으로 설치 파일과 모든 exe·dll 을 서명한다.
  - PyInstaller 한 파일 빌드는 쓰지 않는다.

### AD-14 — CLI 공급자는 사용자가 설치한 수정되지 않은 CLI 만 부른다
- **Binds:** E6
- **Prevents:** Claude Code·Codex 를 앱에 넣거나 고쳐서 약관을 어기는 문제. 로그인 정보를 앱이 다루는 문제(INV-4).
- **Rule:**
  - short-cut 은 Claude Code 나 Codex 를 설치 파일에 넣지 않는다.
  - AI 연결 어댑터는 사용자 PATH 와 알려진 설치 위치에서 CLI 를 찾는다.
  - AI 연결 어댑터는 CLI 를 수정 없이 실행한다.
  - CLI 가 로그인되어 있지 않으면 AI 연결 어댑터는 사용자에게 CLI 에서 로그인하라고 안내한다.
  - 출시 빌드는 Q-1, Q-2 의 확인 결과가 기록되기 전까지 CLI 공급자를 켜지 않는다.
- **Why:** 사용자가 2026-12-06 에 CLI 방식을 1단계 정식 기능으로 고름. Anthropic 문서는 Claude Code 를 "실행"하는 제품에 상업 약관을 요구한다.

## 일관성 규약

| 관심사 | 규약 |
|---|---|
| 언어 | 화면·안내·오류 문구는 한국어. 코드 식별자, 로그 키, 파일 이름은 영어 |
| id | 프로젝트·작업 id 는 ULID 문자열. 장면 id 는 `fx.<이름>`, `motion.<이름>`, `card.<이름>`, `caption.<이름>` |
| 시간 | 계획과 대본의 시간은 초 단위 소수(float). 기록 시각은 ISO 8601 UTC |
| 좌표 | 장면 좌표는 출력 해상도 기준 비율(0~1). 릴스 1080×1920, 카드뉴스 1080×1350 |
| 오류 형식 | 작업 API 오류는 `{ "error": { "code": "<영문_코드>", "message": "<한국어 문장>", "retryable": true/false } }` |
| 작업 API 경로 | `/v1/...`. 버전이 바뀌면 경로 접두사를 올린다 |
| 파일 쓰기 | 결과 파일은 `.part` 로 쓴 뒤 이름을 바꾼다. 완성되지 않은 파일을 다른 쪽이 읽지 않게 한다 |
| 로그 | 엔진 호스트, 분석 도구, 렌더 워커가 한 줄 JSON 로그를 데이터 폴더 `logs/` 에 쓴다. 대본 본문과 API 키는 기록하지 않는다 |
| 설정 | 사용자 설정은 데이터 폴더 `settings.json`. 비밀 값은 운영체제 자격 증명 저장소에만 둔다 |
| 장면 결정성 | 장면 코드는 `Date.now()`, `Math.random()`, CSS 애니메이션, 타이머를 쓰지 않는다. 난수는 계획의 seed 로 만든다 |
| 경로 | 프로세스 사이에 넘기는 경로는 절대 경로. ffmpeg·whisper.cpp 에 넘기는 경로는 AD-11 을 따른다 |

## 기술 스택

| 이름 | 버전 | 비고 |
|---|---|---|
| whisper.cpp | v1.9.6 | 받아쓰기. MIT. 우리가 빌드(macOS Metal, Windows 는 E2 에서 결정) |
| whisper 모델 | GGML small / medium | MIT. 첫 실행 때 내려받기 |
| @mediapipe/tasks-vision | 1.3.0 | 얼굴 검출(BlazeFace)·사람 마스크(Selfie Segmenter). Apache-2.0 |
| Electron | 45.6.1 | 엔진 호스트, UI, 렌더 워커. electron-vite 6.0.0 으로 빌드 |
| TypeScript | 7.0.2 | Node 쪽 전부 |
| React + Vite | React 19.3.1, Vite 8.4.1 | UI [ASSUMPTION: Sally 의 UX 결정 전 임시] |
| electron-builder | 26.18.0 | 설치 파일, 자동 업데이트 |
| MCP TypeScript SDK | 착수 시 최신 안정판 | 2단계 MCP 어댑터. 규격 2026-07-28 대상 |
| ffmpeg | LGPL 빌드, 착수 시 최신 | AD-12 |
| JSON Schema 검증기 | 착수 시 결정(예: ajv) | AD-7 |

Node.js 22.13 이상, pnpm 11.28.2 로 개발한다. 위 버전은 T-1(2026-12-06)에서 npm 으로 확인해 고정했다. 남은 "착수 시" 항목은 해당 묶음을 시작할 때 고정한다.

## 구조 씨앗과 운영

**폴더 구조 씨앗**

```
short-cut/
  apps/desktop/            # Electron: main(엔진 호스트), renderer(UI), render-worker
  packages/schema/         # plan.schema.json, scene.schema.json, 작업 API 타입
  packages/scenes/         # 장면 라이브러리: fx/, motion/, caption/, card/ (각 폴더에 scene.json)
  packages/mcp-adapter/    # 2단계 MCP 서버 (Node, .mcpb 로 배포)
  tools/native/            # whisper.cpp·ffmpeg 빌드 스크립트 (engine-py 는 S-4 결정으로 폐기)
  tools/                   # 런타임 묶음 만들기, 서명, 장면 미리보기
  docs/                    # 결정 기록
```

**배포와 환경**
- 배포 채널은 웹사이트에서 받는 설치 파일이다(macOS dmg/zip, Windows NSIS).
- 자동 업데이트는 electron-builder 의 차등 업데이트를 쓴다.
- whisper 모델은 정적 파일 서버(CDN)에 둔다. 앱 업데이트와 따로 버전을 올린다.
- 환경은 개발과 출시 두 가지다. 서버는 묶음 배포용 정적 저장소 하나뿐이다.

**운영 범위**
- 백업: 사용자 프로젝트는 사용자 컴퓨터에만 있다. 앱은 프로젝트 폴더를 지우지 않는다.
- 비용 상한: 1단계 서버 비용은 정적 파일 전송뿐이다. AI 비용은 모두 사용자 쪽이다.
- 출시 전 확인:
  - S-1~S-3 시험 통과
  - 한글 사용자 이름 계정에서 설치부터 렌더까지 성공(macOS, Windows 각각)
  - 서명·공증 통과
  - AI 평가 관문 통과
  - Q-1, Q-2 확인 결과 기록

**핵심 개체 관계**

```mermaid
erDiagram
  PROJECT ||--o{ JOB : has
  PROJECT ||--|| SOURCE_VIDEO : uses
  PROJECT ||--o| TRANSCRIPT : has
  PROJECT ||--o| CUTLIST : has
  PROJECT ||--o{ PLAN : has
  PLAN }o--o{ SCENE : references
  JOB ||--o{ ARTIFACT : produces
```

## 계약 목록

| 계약 | 상태 | 담당 | 정본 위치 |
|---|---|---|---|
| 작업 API v1 | 구현됨(E1), health 는 E2 에서 변경 | E1 | [contract.yaml](../arch-epic-e1-engine-host/contract.yaml) |
| 분석 결과 파일(대본·컷 목록·추적) | 구현됨 | E2 | [E2 설계 — 분석 결과 파일](../arch-epic-e2-analysis/arch-epic-e2-analysis.md#분석-결과-파일-다른-묶음이-읽는-계약), 스키마는 `packages/schema` |
| 장면 모듈과 매니페스트(scene.schema.json) | 구현됨 | E3 | [E3 설계 — 장면 모듈](../arch-epic-e3-render/arch-epic-e3-render.md#장면-모듈-e4e5-가-지킬-규칙) |
| 계획 v1 보강(층 front/behind, source.kind) | 구현됨 | E3 | [E3 설계 — 계획 v1 보강](../arch-epic-e3-render/arch-epic-e3-render.md#계획-v1-보강-planschemajson) |
| 장면 도구 모음·룩·효과음 신호·grade 종류·자리 계산 | 구현됨 | E4 | [E4 설계 — 이야기 사이 계약](../arch-epic-e4-scenes/arch-epic-e4-scenes.md#이야기-사이-계약) |
| 덱 형식(deck.schema.json) | 확정(구현 전) | E5 | [E5 설계](../arch-epic-e5-cardnews/arch-epic-e5-cardnews.md#덱-형식-packagesschemadeckschemajson) |
| compose 작업 입력·결과 | 확정(구현 전) | E6 | [E6 설계](../arch-epic-e6-compose/arch-epic-e6-compose.md#compose-작업-차선-ai) |
| 화면용 작업 API 추가 요청·sc-media 프로토콜 | 확정(구현 전) | E7 | [E7 설계](../arch-epic-e7-ui/arch-epic-e7-ui.md#화면이-쓰는-작업-api) |
| MCP 도구 목록 | 확정(구현 전) | E9 | [E9 설계](../arch-epic-e9-mcp/arch-epic-e9-mcp.md#도구-목록) |

## 기능 지도

| 묶음 | 내용 | 위치 | 따르는 결정 | 단계 |
|---|---|---|---|---|
| **E1 — 엔진 호스트와 작업 API** | 작업 큐, 상태, 폴더, 토큰, 트레이 실행 | `apps/desktop/main` | AD-1, AD-2, AD-3, AD-9 | 1 |
| **E2 — 분석** | 받아쓰기, 컷 계획(침묵·더듬음·다시 찍기), 얼굴·사람 추적 | `apps/desktop/src/main/engine/analysis`, 분석 창, `tools/native` | AD-6, AD-11 | 1 |
| **E3 — 렌더 워커** | 숨은 창 렌더, 합성, 인코딩, 미리보기 정지 화면 | `apps/desktop/render-worker` | AD-4, AD-5, AD-12 | 1 |
| **E4 — 장면 라이브러리** | 자막, 화면 효과, 모션 그래픽 장면 (직접 제작) | `packages/scenes` | AD-4, AD-8 | 1 |
| **E5 — 카드뉴스** | 카드 장면, 여러 장 PNG, 한눈에보기, 캡션 글 | `packages/scenes/card` + E3 | AD-4, AD-8, AD-9 | 1 |
| **E6 — AI 연결과 자동 구성** | 공급자 4종, 계획 검증기, 규칙 기반 구성기 | `apps/desktop/main/ai` | AD-7, AD-14 | 1 |
| **E7 — 화면(UI)** | 영상 고르기, 컷 확인, 효과 고르기, 미리보기, 진행 표시 | `apps/desktop/renderer` | AD-2 | 1 |
| **E8 — 설치·첫 실행·업데이트·서명** | 모델 내려받기, 한글 경로, 서명, 자동 업데이트 | `tools`, `apps/desktop` | AD-10, AD-11, AD-12, AD-13 | 1 |
| **E9 — MCP 어댑터** | 작업 API 를 MCP 도구로 제공, .mcpb·Claude Code 플러그인 배포 | `packages/mcp-adapter` | AD-2, AD-3 | 2 |

**먼저 할 시험(spike)** — 각 묶음 착수 전에 결과를 `docs/` 에 남긴다.
- **S-1 — 정확한 프레임 렌더:** Electron 숨은 창에서 `seek(t)` 장면을 투명 PNG 로 1080×1920·30fps 로 뽑는다. 1분 분량이 OKR-2 안에 드는지 잰다.
- **S-2 — LGPL 인코더 품질:** VideoToolbox·Media Foundation·OpenH264 의 화질과 속도를 비교한다.
- **S-3 — 한글 경로:** 한글 사용자 이름 계정에서 python-build-standalone, faster-whisper, ffmpeg 가 도는지 확인한다. (완료)
- **S-4 — 분석 엔진 비교:** whisper.cpp·MediaPipe 웹 대 Python 조합. 결과로 AD-6·AD-10 개정(완료, `docs/spike-s4-analysis-engine.md`).

## 명시적으로 미룬 결정

| 미룬 결정 | 담당 | 다시 볼 때 |
|---|---|---|
| 작업 API 의 경로별 요청·응답 필드 | E1 arch-epic | E1 착수 |
| 계획 스키마의 필드 | E1·E3 arch-epic | S-1 결과 후 |
| 장면 목록(몇 개, 무엇)과 디자인 | E4·E5, Sally(UX) | 장면 매니페스트 확정 후 |
| 화면 흐름과 디자인 | E7, Sally(UX) | E1 작업 API 확정 후 |
| whisper 모델 크기 | E2 | 기본 medium(약 1.5GB), 선택 small(약 488MB). 2026-12-06 실제 촬영본(영어 섞인 말)에서 medium 이 맞아 사용자가 결정 |
| CLI 공급자의 정확한 실행 플래그와 출력 파싱 | E6 | Q-1, Q-2 답 이후 |
| 우리 서버 중계와 결제 | 3단계 이후 | 사용자 요청이 있을 때 |
| MCP 도구 목록과 MCP Apps 화면 | E9 | 1단계 출시 후 |
| 원격 사용 통계 | 별도 결정 | 출시 후 |

## 남은 질문

- **Q-1 — Anthropic 확인:** short-cut 이 사용자가 설치한 Claude Code CLI 를 `claude -p` 로 부르는 것이 허용되는가? 상업 약관 동의가 필요한가? Anthropic 영업팀에 묻는다. CLI 공급자 출시 전 필수다.
- **Q-2 — OpenAI 확인:** 유료 앱이 사용자의 `codex exec` 로그인을 쓰는 것이 허용되는가? "Sign in with ChatGPT – 요금제 사용" 신청이 필요한가? OpenAI 에 묻는다. CLI 공급자 출시 전 필수다.
- **Q-3 — ffmpeg·코덱 법률 검토:** LGPL 고지 방식과 H.264 특허 문제를 확인한다. 출시 전 필수다.
- **Q-4 — 제품 이름과 브랜드:** "short-cut" 을 제품 이름으로 쓸지, 한국어 이름을 따로 둘지 정한다. 사용자가 답한다.
- **Q-5 — 글꼴 라이선스:** (닫힘 2026-12-06) E4 AD-50 — OFL 글꼴만 원본 그대로. Pretendard, Black Han Sans, LINE Seed Sans KR, SUIT.
