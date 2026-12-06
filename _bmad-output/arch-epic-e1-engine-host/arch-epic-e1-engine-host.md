---
title: "E1 엔진 호스트와 작업 API 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-06"
updated: "2026-12-06"
companions: ["contract.yaml"]
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "docs/spike-s1-render.md", "docs/spike-s2-encoder.md", "docs/spike-s3-korean-path.md", "apps/desktop/src/main/index.ts", "apps/desktop/test/main.test.cjs"]
---

# E1 엔진 호스트와 작업 API 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대) — 상위 결정과 이 묶음의 범위
- [현재 코드 기반](#현재-코드-기반) — 이미 있는 모듈과 테스트 방식
- [이야기 사이 계약](#이야기-사이-계약) — 작업 API, engine.json, 작업 처리기, 분석 워커 연결, 화면 연결
- [데이터 구조](#데이터-구조) — 프로젝트·작업 파일과 폴더
- [구성 요소와 상태 흐름](#구성-요소와-상태-흐름) — 작업 상태, 대기열, 재시작
- [불변 조건과 결정](#불변-조건과-결정) — AD-15 ~ AD-23
- [기술 스택](#기술-스택) — 새로 고정할 의존성
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것) — arch-spine 갱신, 이야기 목록
- [남은 질문](#남은-질문)

## 맥락과 물려받은 뼈대

상위 문서는 [short-cut 아키텍처 뼈대](../arch-spine-short-cut/arch-spine-short-cut.md)다. 이 묶음(E1)은 기능 지도의 **E1 — 엔진 호스트와 작업 API** 다. epic 티켓과 PRD 는 아직 없다.

이 묶음이 따르는 상위 결정은 다음과 같다. 다시 정하지 않는다.
- 엔진 호스트는 앱 안의 백그라운드 서비스 (AD-1)
- 짧은 요청과 작업 번호 (AD-2)
- 127.0.0.1 무작위 포트와 접근 토큰 (AD-3)
- 분석 워커는 표준입출력 JSON-RPC (AD-6)
- 계획 스키마 하나와 검증기 (AD-7)
- 작업마다 자기 폴더 (AD-9)
- 한글 경로 회피 (AD-11)

수치 목표:
- 응답성 (OKR-3): 작업 API 의 모든 요청은 2초 안에 응답한다.
- 렌더 속도 (OKR-2): 1분 영상 렌더 5분 이내. S-1 에서 맥 기준 41.5초로 확인했다([S-1](../../docs/spike-s1-render.md)).

**이 묶음이 만드는 것**
- 작업 API (HTTP 와 화면용 IPC)
- `engine.json`
- 프로젝트·작업 저장소
- 작업 대기열
- 작업 처리기 등록 인터페이스
- 분석 워커 감독기
- 계획 스키마 v1 초안과 검증기 자리

**다른 묶음이 채우는 것**
- 실제 작업 처리기: 분석(E2), 렌더(E3), 장면 목록(E4), 카드뉴스(E5), 자동 구성(E6)
- 런타임 내려받기(E8)
- MCP 어댑터(E9)

## 현재 코드 기반

- `apps/desktop/src/main/index.ts`
  - 트레이, 한 번만 실행 잠금(`requestSingleInstanceLock`), 창 닫힘 후 실행 유지가 이미 있다.
  - `startEngineHost()` 가 트레이와 창을 만든다. 엔진 서비스는 아직 없다.
- `apps/desktop/test/main.test.cjs`
  - `node --test` 로, 빌드된 `out/main` 을 가짜 `electron` 모듈과 `vm` 으로 실행해 수명 주기를 검사한다.
  - E1 의 HTTP·저장소 테스트는 Electron 없이 Node 만으로 돌도록 모듈을 나눈다(AD-22).
- 빌드는 electron-vite 6.0.0, 린트는 oxlint, 타입 검사는 TypeScript 7.0.2 다.
- `engine-py/src/shortcut_engine/__init__.py` 는 비어 있다. 분석 워커의 JSON-RPC 진입점은 이 묶음에서 `ping` 만 만든다.
- 시험 코드 `tools/spike-s1/capture.cjs` 는 버린다. E3 가 오프스크린 `paint` 방식을 정식으로 다시 만든다.

## 이야기 사이 계약

기계가 읽는 정본은 [contract.yaml](contract.yaml)(OpenAPI 3.1)이다. 아래는 요약이다.

### 작업 API (HTTP, `/v1`)

| 요청 | 하는 일 | 성공 응답 |
|---|---|---|
| `GET /v1/health` | 엔진 상태 | 200 `{ apiVersion, engineVersion, runtime: { python: ready\|missing\|installing, models: … } }` |
| `POST /v1/projects` | 프로젝트 만들기 (`kind`: `reel`\|`cardnews`, `title`·`sourcePath` 선택, 제목이 없으면 "제목 없는 프로젝트") | 201 Project |
| `GET /v1/projects/{projectId}` | 프로젝트 읽기 | 200 Project |
| `GET /v1/projects` | 최근 프로젝트 목록 (최대 50) | 200 Project[] |
| `POST /v1/jobs` | 작업 시작 (`projectId`, `type`, `input`) | 202 Job |
| `GET /v1/jobs/{jobId}` | 작업 상태 | 200 Job |
| `GET /v1/jobs` | 작업 목록 (`projectId`, `status` 거르기) | 200 Job[] |
| `GET /v1/jobs/{jobId}/result` | 결과물 목록 | 200 `{ artifacts: Artifact[] }`, `completed` 가 아니면 409 |
| `POST /v1/jobs/{jobId}/cancel` | 취소 요청 | 202 Job |
| `POST /v1/jobs/{jobId}/input` | `input_required` 인 작업에 답 주기 | 202 Job |

- 작업 종류(`type`): `analyze`(E2), `compose`(E6), `preview`(E3), `render`(E3), `cardnews`(E5), `selftest`(E1, 시험용).
- 처리기가 등록되지 않은 종류로 요청하면 엔진 호스트는 400 `job_type_unavailable` 을 돌려준다.
- **Job** 필드:
  - `id`, `projectId`, `type`, `status`, `createdAt`, `updatedAt`, `input`
  - `progress { stage, percent, message }`
  - `error { code, message, retryable }`
  - `question { prompt, schema }`: `input_required` 일 때만 있다.
  - `timings { <단계>: 초 }`
  - `artifacts`: `status=completed` 일 때만 있다. `job.json` 에도 저장하므로 재시작 뒤에도 `/result` 가 같은 값을 돌려준다.
- **Artifact** 필드: `kind`(`video`\|`image`\|`json`\|`text`), `path`(절대 경로), `bytes`, `label`(한국어).
- 오류 형식은 상위 규약 그대로다: `{ "error": { "code", "message", "retryable" } }`.

### `engine.json` (AD-3)

- 위치: 데이터 폴더(`app.getPath('userData')`) 바로 아래.
- 내용: `{ "schemaVersion": 1, "apiVersion": "v1", "pid": 123, "port": 49731, "token": "<43자 base64url>", "startedAt": "<ISO 8601 UTC>", "engineVersion": "0.1.0" }`
- 엔진 호스트는 시작할 때 새로 쓰고, 정상 종료할 때 지운다.
- 손님(MCP 어댑터 등)이 연결하는 순서:
  1. `engine.json` 을 읽는다.
  2. `GET /v1/health` 를 부른다.
  3. 실패하면 앱을 `--background` 인자로 띄우고 15초 동안 다시 시도한다.

### 작업 처리기 인터페이스 (TypeScript)

```ts
interface JobHandler<I, O> {
  type: JobType                       // 'analyze' | 'compose' | 'preview' | 'render' | 'cardnews' | 'selftest'
  lane: 'analysis' | 'render' | 'ai' // 대기열 차선 (AD-19)
  inputSchema: JSONSchema             // POST /v1/jobs 의 input 검증
  run(ctx: JobContext<I>): Promise<O> // O 는 Artifact[] 를 포함
}
interface JobContext<I> {
  job: Readonly<Job>; input: I
  jobDir: string                       // projects/<p>/jobs/<j>/  (ASCII 경로, AD-11)
  signal: AbortSignal                  // 취소
  progress(stage: string, percent: number | null, message: string): void  // 초당 최대 4회 저장
  ask(question: { prompt: string; schema: JSONSchema }): Promise<unknown> // input_required
  log: Logger
  python: PythonWorkerClient           // AD-20
  trackChild(child: ChildProcess): () => void  // 강제 종료 대상 등록, 해제 함수 반환
}
```

### 분석 워커 연결 (AD-6, AD-20)

- 줄 단위 JSON-RPC 2.0 을 표준입력과 표준출력으로 주고받는다. 표준오류는 로그다.
- E1 이 정하는 메서드:
  - `ping` → `{ "pong": true, "python": "3.12.x" }`
  - `shutdown`
- E2 가 더할 메서드(예: `transcribe`, `plan_cuts`, `track`)의 이름과 필드는 E2 가 정한다.
- 긴 계산의 진행은 알림 `{"jsonrpc":"2.0","method":"progress","params":{"requestId":…,"stage":…,"percent":…}}` 로 보낸다.

### 화면 연결 (AD-21)

- preload 가 `window.shortcut.api.request(method, path, body)` 와 `window.shortcut.api.onJobUpdate(cb)` 를 노출한다.
- 메인 프로세스는 HTTP 와 같은 라우터 함수로 처리한다.
- 화면은 토큰을 모른다.

## 데이터 구조

데이터베이스를 쓰지 않는다. 파일이 정본이고, 엔진 호스트는 시작할 때 파일을 읽어 메모리 색인을 만든다.

```
<데이터 폴더>/
  engine.json
  settings.json
  logs/engine-YYYYMMDD.jsonl
  projects/<projectId>/
    project.json        { schemaVersion, id, kind, title, sourcePath, createdAt, updatedAt }
    inputs/             원본 사본 또는 ASCII 이름의 링크 (AD-11, E2 가 사용)
    jobs/<jobId>/
      job.json          Job 전체 (API 응답과 같은 모양)
      artifacts/        결과물 (.part → 이름 바꾸기)
      worker.log
```

- id 는 ULID(26자, 시간순 정렬)다.
- `job.json` 은 상태가 바뀔 때마다 임시 파일로 쓴 뒤 이름을 바꾼다. 진행률 저장은 초당 4번으로 제한한다.
- 보관: 1단계에서는 자동 삭제가 없다. 사용자가 프로젝트를 지울 때만 폴더를 지운다(E7). [ASSUMPTION]
- 데이터 폴더 경로에 ASCII 가 아닌 글자가 있을 때 `projects/` 를 옮길 위치는 E8 이 정한다(AD-11). E1 은 경로를 `paths.ts` 한 곳에서만 계산한다(AD-22).

```mermaid
erDiagram
  PROJECT ||--o{ JOB : has
  JOB ||--o{ ARTIFACT : produces
  JOB }o--|| JOB_TYPE : "is of"
```

## 구성 요소와 상태 흐름

**작업 상태** (상위 AD-2 의 다섯 값)

```mermaid
stateDiagram-v2
  [*] --> working: POST /v1/jobs (stage=queued)
  working --> input_required: ctx.ask()
  input_required --> working: POST /input
  working --> completed: run() 성공
  working --> failed: run() 예외 / 시간 초과 / 엔진 재시작
  working --> cancelled: POST /cancel
  input_required --> cancelled: POST /cancel
  completed --> [*]
  failed --> [*]
  cancelled --> [*]
```

- 대기 중인 작업은 `status=working`, `progress.stage="queued"` 다. 상태 값을 늘리지 않는다.
- 취소:
  1. `AbortSignal` 을 보낸다.
  2. 처리기는 5초 안에 멈춘다.
  3. 멈추지 않으면 엔진 호스트가 `ctx.trackChild()` 로 등록된 하위 프로세스(Python, ffmpeg)를 모두 강제 종료하고 `cancelled` 로 만든다. 분석 워커는 요청을 처리하는 동안 그 작업에 등록되고, 강제 종료되면 다음 요청 때 다시 뜬다.
- 엔진이 재시작될 때 `job.json` 이 `working` 이나 `input_required` 이면 `failed` 로 바꾼다. 오류는 `engine_restarted`, `retryable: true` 다.
- 처리기 시간 제한: `analyze` 30분, `compose` 3분, `preview` 5분, `render` 60분, `cardnews` 10분, `selftest` 60초. 시계는 `working` 으로 실행하는 시간만 세고, `input_required` 동안은 멈춘다. 넘으면 `failed`, 오류는 `job_timeout` 이다. [ASSUMPTION: 수치는 각 묶음에서 조정]
- `input_required` 대기는 따로 60분 제한이 있다. 넘으면 `failed`, 오류는 `job_timeout` 이다.

**요청 흐름** (MCP 어댑터 기준, 화면도 같다)

```mermaid
sequenceDiagram
  participant C as 손님(MCP/화면)
  participant H as 엔진 호스트
  participant Q as 대기열
  participant P as 처리기
  C->>H: POST /v1/jobs {type: render}
  H->>H: 입력 검증, job.json 쓰기
  H-->>C: 202 {id, status: working, stage: queued}
  H->>Q: 넣기 (render 차선)
  Q->>P: run(ctx)
  loop 2초 미만 간격
    C->>H: GET /v1/jobs/{id}
    H-->>C: 200 {status, progress}
  end
  P-->>H: 결과물
  H->>H: status=completed
  C->>H: GET /v1/jobs/{id}/result
  H-->>C: 200 {artifacts}
```

## 불변 조건과 결정

상위 뼈대의 마지막 번호가 AD-14 이므로 AD-15 부터 쓴다.

### AD-15 — 작업 API 는 Node 기본 `http` 모듈로 만든다
- **Binds:** E1
- **Prevents:** 웹 프레임워크 의존성이 늘어 서명·업데이트 대상이 커지는 문제.
- **Rule:** 엔진 호스트는 `node:http` 와 작은 라우터 표로 작업 API 를 제공한다. 엔진 호스트는 JSON 본문을 최대 1 MiB 까지만 받는다.
- **Why:** 경로가 10개뿐이고 손님은 같은 컴퓨터에 있다.

### AD-16 — 모든 HTTP 요청은 토큰, Host, Origin 을 검사한다
- **Binds:** E1, E9
- **Prevents:** 웹 페이지가 DNS 리바인딩이나 교차 출처 요청으로 작업 API 를 부르는 문제.
- **Rule:**
  - 엔진 호스트는 `Authorization: Bearer <token>` 이 `engine.json` 의 토큰과 다르면 401 을 돌려준다.
  - 엔진 호스트는 `Host` 가 `127.0.0.1:<port>` 가 아니면 403 을 돌려준다.
  - 엔진 호스트는 `Origin` 헤더가 있는 요청에 403 을 돌려준다.
  - 엔진 호스트는 CORS 헤더를 보내지 않는다.
  - 엔진 호스트는 토큰을 상수 시간 비교로 확인한다.

### AD-17 — `engine.json` 은 원자적으로 쓰고 현재 사용자만 읽는다
- **Binds:** E1, E9
- **Prevents:** 손님이 반쯤 쓰인 파일을 읽거나, 다른 사용자가 토큰을 읽는 문제.
- **Rule:** 엔진 호스트는 `engine.json.tmp` 에 쓴 뒤 이름을 바꾼다. macOS 에서 파일 권한은 0600 이다. Windows 에서는 사용자 프로필 폴더의 기본 권한을 따른다. [ASSUMPTION: Windows ACL 은 E8 에서 확인]

### AD-18 — 파일이 정본이고 메모리 색인은 캐시다
- **Binds:** E1, E2, E3, E5, E6
- **Prevents:** 데이터베이스 엔진을 함께 배포하는 부담, 강제 종료 후 상태가 어긋나는 문제.
- **Rule:** 엔진 호스트는 프로젝트와 작업 상태를 `project.json` 과 `job.json` 에만 영속한다. 엔진 호스트는 시작할 때 모든 `job.json` 을 읽어 색인을 다시 만든다.

### AD-19 — 대기열은 세 차선이고 차선마다 동시 실행은 1개다
- **Binds:** E1, E2, E3, E6
- **Prevents:** 렌더 두 개가 GPU 와 메모리를 다투는 문제, AI 호출 때문에 받아쓰기가 막히는 문제.
- **Rule:** 엔진 호스트는 `analysis`, `render`, `ai` 차선을 둔다. 각 차선은 작업을 들어온 순서대로 하나씩 실행한다. 서로 다른 차선은 동시에 실행할 수 있다.

### AD-20 — 분석 워커는 필요할 때 띄우고 1개만 유지한다 (폐기: 2026-12-06 상위 AD-6 개정으로 Python 분석 워커를 쓰지 않는다. 네이티브 도구 실행 규칙은 E2 설계가 정한다)
- **Binds:** E1, E2
- **Prevents:** Python 시작 비용(모델 로드)이 작업마다 반복되는 문제, 여러 워커가 메모리를 다투는 문제.
- **Rule:**
  - 감독기는 첫 분석 요청 때 분석 워커를 띄운다.
  - 감독기는 분석 워커가 10분 동안 쉬면 `shutdown` 을 보낸다.
  - 감독기는 분석 워커가 비정상 종료하면 진행 중이던 요청을 `worker_crashed`(`retryable: true`)로 실패시킨다. 다음 요청 때 다시 띄운다.
  - 감독기는 분석 워커를 `PYTHONUTF8=1` 로 띄운다.
- [ASSUMPTION: 쉬는 시간 10분은 E2 에서 조정]

### AD-21 — 화면은 HTTP 가 아니라 preload IPC 로 같은 라우터를 부른다
- **Binds:** E1, E7
- **Prevents:** 화면 코드에 토큰이 노출되는 문제, 화면과 MCP 가 다른 규칙을 쓰는 문제.
- **Rule:** 메인 프로세스는 HTTP 요청과 IPC 요청을 같은 라우터 함수와 같은 입력 검증으로 처리한다. 화면 창은 `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` 로 만든다.

### AD-22 — 엔진 코드는 Electron 없이 테스트할 수 있게 나눈다
- **Binds:** E1
- **Prevents:** 모든 테스트가 Electron 실행에 묶여 느려지고 CI 에서 깨지는 문제.
- **Rule:** `apps/desktop/src/main/engine/` 아래 모듈은 `electron` 을 import 하지 않는다. Electron 의존(경로, 트레이, IPC)은 `src/main/index.ts` 와 `src/main/electron/` 에서만 주입한다. 경로 계산은 `engine/paths.ts` 한 곳에서만 한다.

### AD-23 — 작업 API 응답 시간을 테스트로 지킨다
- **Binds:** E1
- **Prevents:** 처리기가 요청 처리 중에 무거운 일을 해서 2초 응답(OKR-3)을 어기는 문제.
- **Rule:** `POST /v1/jobs` 는 입력 검증과 `job.json` 쓰기만 하고 바로 응답한다. 계약 테스트는 렌더 처리기가 실행 중인 동안 모든 경로의 응답이 200ms 안에 오는지 확인한다.

## 기술 스택

| 이름 | 버전 | 쓰임 |
|---|---|---|
| ajv | 착수 시 최신 안정판 | JSON Schema 검증 (AD-7, 작업 입력 검증) |
| ulid | 착수 시 최신 안정판 | id 만들기 |

- 그 밖에는 T-1 에서 고정한 스택(Electron 45.6.1, TypeScript 7.0.2, electron-vite 6.0.0)과 Node 기본 모듈만 쓴다.
- 두 의존성은 착수 이야기(E1-S1)에서 `npm view` 로 확인해 고정한다.

## 뼈대 영향과 미룬 것

**arch-spine 에 반영할 것**
- 계약 목록 섹션을 다시 열고 다음 줄을 등록한다: 작업 API v1, `[contract.yaml](../arch-epic-e1-engine-host/contract.yaml)`, 담당 E1, 상태 초안.
- 상위 AD-2 의 "2초 응답"은 바꾸지 않는다. E1 은 더 엄격한 200ms 테스트 기준을 둔다(AD-23).
- 상위 결정과 충돌하는 것은 없다.

**이 묶음의 이야기** (Codex 구현 단위. 파일별 계획은 구현할 때 세운다)

| id | 이야기 | 완료 조건 |
|---|---|---|
| E1-S1 | **엔진 서비스 기동:** `engine/paths.ts`, `engine.json` 쓰기·지우기, `node:http` 서버, 인증 검사(AD-16), `GET /v1/health`, `--background` 실행 | 계약 테스트: 토큰 없음 401, 잘못된 Host 403, Origin 있음 403, health 200 |
| E1-S2 | **프로젝트·작업 저장소:** ULID, `project.json`·`job.json` 원자적 쓰기, 시작 시 색인 재구성, 재시작 시 `engine_restarted` 처리 | 강제 종료를 흉내 낸 테스트에서 상태 복구 |
| E1-S3 | **대기열과 처리기:** 세 차선, 처리기 등록, 입력 검증(ajv), 진행률, 취소(5초 후 강제), 시간 제한, `selftest` 처리기, 결과 API | 계약 테스트 전체와 200ms 응답 테스트(AD-23) 통과 |
| E1-S4 | **분석 워커 감독기:** `engine-py` 에 `python -m shortcut_engine.worker` JSON-RPC 진입점과 `ping`·`shutdown`, Node 감독기(띄우기, 10분 쉼 종료, 비정상 종료 처리) | Python 3.12 가 있는 개발 환경에서 `ping` 왕복 테스트. 런타임이 없으면 health 의 `runtime.python=missing` |
| E1-S5 | **화면 연결:** preload IPC 다리(AD-21), 화면에 엔진 상태와 `selftest` 작업 진행률 표시(임시 화면) | 앱에서 selftest 시작 → 진행률 → 완료 확인 |
| E1-S6 | **계약 파일:** `packages/schema` 에 `contract.yaml` 복사본과 TypeScript 타입 생성, `plan.schema.json` v1 초안(아래) | 타입 검사 통과, 스키마 예제 1개 검증 통과 |

`plan.schema.json` v1 초안의 범위:
- 최상위 필드: `schemaVersion`(1), `kind`(`reel`), `output`(`width`, `height`, `fps`), `source`(`path`, `durationSec`), `seed`, `items[]`
- `items[]` 필드: `id`, `sceneId`, `start`, `end`, `layer`, `params`
- `params` 의 세부 필드는 장면 매니페스트(E4)가 정하므로 v1 에서는 `object` 로 둔다.
- 자료형과 범위(E1-S6 에서 확정): 명시 필드는 모두 필수이고 `layer` 만 선택(정수, 기본 0)이다. `width`·`height` 는 1 이상 정수, `fps`·`durationSec` 은 0 초과 숫자, `start`·`end` 는 0 이상 숫자, `seed` 는 0~2147483647 정수다. `params` 외의 객체는 정해진 필드만 받는다. `start < end`, `end <= durationSec` 같은 시간 관계는 스키마가 아니라 계획 검증기(상위 AD-7)가 검사한다.

**아래 단계로 미룬 것**
- 작업 종류별 `input` 과 결과물 모양: 각 처리기를 맡은 묶음(E2, E3, E5, E6)
- 화면에 진행률을 밀어 보내는 방식(IPC 이벤트 주기): E7
- MCP 도구 이름과 작업 API 연결: E9
- 데이터 폴더가 한글 경로일 때 옮기는 위치, Windows ACL: E8

## 남은 질문

- 없음. 이 묶음을 막는 질문은 없다. 표시한 [ASSUMPTION] 은 해당 묶음에서 조정한다.
