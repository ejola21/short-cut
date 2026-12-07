---
title: "E3 렌더 워커와 장면 실행 환경 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-06"
updated: "2026-12-06"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e1-engine-host/arch-epic-e1-engine-host.md", "_bmad-output/arch-epic-e2-analysis/arch-epic-e2-analysis.md", "docs/spike-s1-render.md", "docs/spike-s2-encoder.md", "docs/spike-s5-real-footage.md", "packages/schema/plan.schema.json", "apps/desktop/src/main/electron/tracker.ts"]
---

# E3 렌더 워커와 장면 실행 환경 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [현재 코드 기반](#현재-코드-기반)
- [이야기 사이 계약](#이야기-사이-계약) — 장면 모듈, 장면 매니페스트, 계획 v1 보강, preview·render 작업
- [데이터 구조](#데이터-구조)
- [구성 요소와 상태 흐름](#구성-요소와-상태-흐름) — 렌더 파이프라인
- [불변 조건과 결정](#불변-조건과-결정) — AD-33 ~ AD-42
- [기술 스택](#기술-스택)
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것) — 이야기 목록
- [남은 질문](#남은-질문)

## 맥락과 물려받은 뼈대

상위 문서:
- [short-cut 아키텍처 뼈대](../arch-spine-short-cut/arch-spine-short-cut.md)
- [E1 기술 설계](../arch-epic-e1-engine-host/arch-epic-e1-engine-host.md)
- [E2 기술 설계](../arch-epic-e2-analysis/arch-epic-e2-analysis.md)

이 묶음이 따르는 상위 결정:
- **그래픽은 HTML 장면 (상위 AD-4):** 같은 `seek(t)` 에는 늘 같은 화면을 그린다.
- **합성 (상위 AD-5):** 원본 + 투명 장면 프레임 + 마스크를 ffmpeg 가 합친다.
- **계획 검증 (상위 AD-7):** 모든 계획은 렌더 전에 검증기를 지난다.
- **장면 매니페스트 (상위 AD-8):** 장면은 `scene.json` 으로 자기를 설명한다.
- **작업 폴더와 렌더 1개 (상위 AD-9):** 렌더는 한 번에 하나다.
- **인코더 (상위 AD-12):** LGPL ffmpeg, 맥 VideoToolbox, 윈도우 Media Foundation, 대체 OpenH264.
- **분석 결과 (E2 AD-25, AD-30, AD-31):** `analysis/cut.mp4`, `transcript.json`, `track.json`, `mask.mkv` 를 원본으로 쓴다.

근거 수치:
- [S-1](../../docs/spike-s1-render.md): 오프스크린 `paint` 로 1080×1920·30fps 60초를 41.5초에 렌더했다. 같은 t 는 픽셀이 같았다.
- [S-5](../../docs/spike-s5-real-footage.md): 실제 촬영본은 60fps 다.

수치 목표: 1분 영상 렌더 5분 이내(OKR-2).

**이 묶음이 만드는 것**
- 장면 실행 환경(합성 페이지와 장면 모듈 규칙)
- 장면 목록 읽기
- 계획 저장과 검증기
- 프레임 캡처 워커
- ffmpeg 합성·인코딩
- 카메라 움직임 계산
- `preview`·`render` 작업 처리기
- 시험용 장면 2개

**만들지 않는 것**
- 실제 장면 라이브러리(자막 스타일들, 효과, 모션 그래픽): E4
- 카드뉴스: E5
- 효과음: E4 [ASSUMPTION]
- 결과 폴더 고르기 화면: E7

## 현재 코드 기반

- 작업 처리기 틀은 E1 의 `JobHandler`·`JobContext`(`trackChild`, `progress`, `signal`)를 쓴다. 차선은 `render` 다.
- 네이티브 도구 실행기는 E2 의 `engine/native-tools.ts`(ffmpeg, ffprobe)를 쓴다.
- 숨은 창 운영 방식은 E2 의 `electron/tracker.ts` 를 본뜬다. 격리 세션, 외부 요청 차단, `MessagePort` 구조화 복사, 응답 없음 시간 제한이다. 렌더 창은 같은 틀에 오프스크린 렌더링만 다르다.
- `packages/schema/plan.schema.json` v1 은 `items[{id, sceneId, start, end, layer, params}]` 만 있다. 이 묶음은 이 스키마를 v1 안에서 보강한다(AD-35). 아직 계획을 저장한 사용자가 없으므로 버전은 올리지 않는다.
- 시험 코드 `tools/spike-s1/` 는 참고만 하고 제품 코드로 옮기지 않는다.

## 이야기 사이 계약

### 장면 모듈 (E4·E5 가 지킬 규칙)

장면 하나는 `packages/scenes/<분류>/<이름>/` 폴더 하나다.

```
packages/scenes/caption/basic/
  scene.json        매니페스트
  scene.js          ES 모듈
  scene.css         (선택)
  assets/           (선택) 이미지 등. 글꼴은 packages/scenes/_fonts 공용
```

`scene.js` 는 다음 하나만 내보낸다.

```ts
export function create(root: HTMLElement, ctx: SceneContext): SceneInstance

interface SceneContext {
  params: Record<string, unknown>     // scene.json 의 options 스키마로 검증된 값
  size: { width: number; height: number }  // 출력 크기 (1080×1920)
  duration: number                     // 이 항목의 길이(초) = end - start
  seed: number                         // 계획 seed 와 항목 id 로 만든 값
  transcript?: TranscriptWindow        // needs 에 "transcript" 가 있을 때. { words } 이고 항목 구간으로 자르고 시작을 0 으로 맞춤
  face(t: number): FaceBox | null      // needs 에 "track" 이 있을 때. t 는 항목 기준 시간. 평활한 얼굴 위치(비율)
  assetUrl(path: string): string       // 장면 폴더 안 파일 주소
}
interface SceneInstance {
  ready: Promise<void>                 // 글꼴·이미지 로드가 끝나면 이행
  seek(t: number): void                // t 는 항목 시작 기준 0..duration. 같은 t 는 같은 화면
  dispose?(): void
}
```

장면이 지킬 것:
- `Date.now()`, `performance.now()`, `Math.random()`, CSS 애니메이션·전환, 타이머, `requestAnimationFrame` 을 쓰지 않는다.
- 난수는 `ctx.seed` 로 만든 결정적 생성기로 만든다.
- 외부 주소를 요청하지 않는다. 합성 페이지가 모두 막는다.
- `root` 밖의 DOM 을 건드리지 않는다.

### 장면 매니페스트 (`scene.json`, 스키마 `packages/schema/scene.schema.json`)

```json
{
  "schemaVersion": 1,
  "id": "caption.basic",
  "name": "기본 자막",
  "kind": "overlay",
  "category": "caption",
  "uses": ["any"],
  "defaultDuration": null,
  "needs": ["transcript"],
  "layerHint": "front",
  "textSlots": [],
  "options": { "type": "object", "properties": { "size": { "type": "number", "default": 0.066 } }, "additionalProperties": false },
  "license": "own"
}
```

- `kind`:
  - `overlay`: HTML 로 그린다.
  - `camera`: 화면 움직임이다. HTML 이 아니라 카메라 계산기가 처리한다(AD-39).
- `needs`: 장면이 받을 데이터. `transcript`, `track` 중에서 고른다.
- `textSlots`: 사람이 고칠 글자 옵션의 키 목록(문자열 배열).
- `layerHint`: 기본 층. `front` 또는 `behind` 다. 계획 항목의 `layer` 가 이 값을 덮는다(AD-35).
- `uses`: 장면을 어디에 쓰는지. `hook`, `body`, `proof`, `cta`, `any` 중에서 고른다. 자동 구성(E6)과 고르기 화면(E7)이 쓴다.
- `license`: 장면에 든 자원의 출처. `own` 또는 SPDX 식별자다.

### 계획 v1 보강 (`plan.schema.json`)

E1-S6 초안에서 바뀌는 점:
- `items[].layer` 는 정수에서 문자열 `"front"` 또는 `"behind"` 로 바꾼다. 같은 층 안의 그리기 순서는 `items` 배열 순서다.
- 최상위에 `source.kind: "analysis"` 를 둔다. 렌더는 `analysis/cut.mp4` 를 원본으로 쓴다. `source.path` 는 기록용으로만 남긴다.
- `output.fps` 는 30 또는 60 이고 기본은 30 이다(AD-38). 미리보기의 15fps 는 계획 값이 아니라 preview 처리기 내부 값이다.

### `preview` 작업 (차선 `render`)

입력:

```json
{ "planId": "<ULID>", "plan": null, "mode": "stills", "times": [1.5, 8.0], "width": 540 }
```

- `planId` 또는 `plan` 중 하나만 준다. `plan` 은 MCP·자동 구성이 보내는 인라인 계획이다. 엔진 호스트는 인라인 계획을 저장한 뒤 그 id 로 처리한다.
- `mode`:
  - `stills`: `times` 의 각 시각에 최종 합성 화면을 PNG 로 만든다. `times` 가 없으면 각 항목의 가운데 시각을 쓰고(최대 12장), 항목도 없으면 영상 가운데 한 장이다. 영상 범위를 벗어난 `times` 나 12개 초과는 요청 시점 400 `invalid_input` 이다. 결과물은 PNG 들과 한눈에보기 JPG 1장이다.
  - `video`: 폭 `width`(기본 540), 15fps 의 빠른 미리보기 MP4 를 만든다.

### `render` 작업 (차선 `render`)

입력:

```json
{ "planId": "<ULID>", "plan": null, "outputName": "오늘의 영어 표현" }
```

결과물:
- `final.mp4`: video, "완성 영상"
- `poster.jpg`: image, "표지". 영상 길이 30% 지점이다.
- `plan.json`: json, "사용한 계획". 검증 후의 계획이다.

엔진 호스트는 사용자 결과 폴더에 `<outputName>.mp4` 를 복사한다(상위 AD-9). 결과 폴더 위치는 설정의 `outputDir` 이다. 기본값은 맥 `~/Movies/short-cut`, 윈도우 `동영상\short-cut`(`app.getPath('videos')` 아래 `short-cut`)이다(2026-12-06 사용자 확정). 같은 이름이 있으면 ` (2)` 처럼 번호를 붙인다.

### 계획 검증기 (상위 AD-7 의 구현)

`validatePlan(plan, catalog, analysis) → { plan, warnings[] }` 는 순수 함수다. 하는 일은 다음과 같다.
1. 스키마 검사. 실패하면 400 `invalid_input` 이다.
2. 모르는 `sceneId` 항목을 버리고 경고한다.
3. `params` 를 장면의 `options` 스키마로 검사한다. 기본값을 채우고, 모르는 키를 지우고, 맞지 않는 값은 기본값으로 바꾼다. 기본값이 없으면 그 키를 지운다. 그래도 필수 옵션을 채우지 못하면 항목을 버린다. 각각 경고한다.
4. 시간을 `[0, cut.mp4 길이]` 로 자른다. `start >= end` 이거나 0.15초보다 짧은 항목은 버린다.
5. `needs` 에 `transcript` 나 `track` 이 있는데 분석 결과가 없으면, 그 항목을 버리고 경고한다. `mask.mkv` 가 없으면 behind 항목을 front 층으로 옮기고 "사람 뒤 효과를 쓰려면 분석의 추적 단계가 필요해요" 경고를 남긴다.
7. `kind` 가 `reel` 인 계획의 출력은 1080×1920 만 받는다. 다른 크기면 요청 시점 400 `invalid_input` 이다.
6. `camera` 항목끼리 시간이 겹치면 뒤 항목의 시작을 앞 항목의 끝으로 민다.

경고는 `Job.warnings: string[]`(선택 필드) 에 남긴다. 화면(E7)과 MCP(E9)는 경고를 사용자에게 보여 준다.

## 데이터 구조

```
projects/<projectId>/
  analysis/ ...                      E2
  plans/<planId>.json                검증 전 원본 계획 (사람·AI·MCP 가 만든 것)
  plans/latest                       마지막 계획 id 한 줄
  jobs/<jobId>/                      E1. preview·render 의 중간 파일
    plan.validated.json
    layers/front.rgba, behind.rgba   (필요할 때만, 스트리밍이면 파일 없음)
    camera.cmd                       ffmpeg sendcmd 파일
    artifacts/final.mp4, poster.jpg, stills/*.png, contact.jpg
```

- 계획은 덮어쓰지 않는다. 고칠 때마다 새 `planId` 로 저장하고 `latest` 만 바꾼다.
- `render` 결과물은 작업 폴더에 남고, 사용자 결과 폴더에는 복사본만 간다.

## 구성 요소와 상태 흐름

```mermaid
flowchart LR
  PL[plans/planId.json] --> V[계획 검증기]
  CAT[장면 목록 scene.json] --> V
  V --> VP[plan.validated.json]
  VP --> CAM[카메라 계산기 Node]
  TR[analysis/track.json] --> CAM
  CAM --> CMD[camera.cmd]
  VP --> RW[렌더 창 합성 페이지 offscreen]
  TS[analysis/transcript.json] --> RW
  TR --> RW
  RW -->|front RGBA 파이프| FF[ffmpeg 합성·인코딩]
  RW -->|behind RGBA 파이프| FF
  CUT[analysis/cut.mp4] --> FF
  MK[analysis/mask.mkv] --> FF
  CMD --> FF
  FF --> OUT[final.mp4 + poster.jpg]
```

**ffmpeg 합성 순서** (한 번의 ffmpeg 실행)
1. `cut.mp4` 를 출력 fps 로 맞추고 1080×1920 으로 맞춘다.
2. 카메라: `camera.cmd`(sendcmd)로 `crop`·`scale` 값을 프레임마다 바꾼다. 확대, 이동, 흔들림을 여기서 처리한다.
3. behind 층(있을 때): `mask.mkv` 를 같은 카메라 변환과 출력 크기로 맞춘다. behind 층의 알파에 "1 − 사람 마스크"를 곱해, 사람이 있는 곳에서는 글자가 사람 뒤로 가게 한 뒤 덮는다.
4. front 층을 덮는다.
5. 소리는 `cut.mp4` 의 AAC 를 스트림 복사한다. 효과음은 E4 에서 더한다.
7. 같은 ffmpeg 실행에서 영상 길이 30% 지점의 `poster.jpg` 도 쓴다.
6. 인코딩: 상위 AD-12 인코더, 출력 1080×1920 기준 12 Mbps, AAC 192k, faststart.

**렌더 창**
- 하나의 합성 페이지가 계획의 모든 overlay 항목을 층별 컨테이너 두 개(front, behind)에 만든다.
- 프레임 n 의 시각은 `t = n / fps` 다. 페이지는 활성 항목마다 `seek(t - start)` 를 부르고, 비활성 항목은 숨긴다.
- 캡처는 층마다 한 번씩 한다. behind 항목이 없으면 front 만 캡처한다.

**작업 단계와 진행률**

| 단계 | 하는 일 | 비중 |
|---|---|---|
| `validate` | 계획 검증, 카메라 계산 | 2 |
| `load` | 렌더 창 띄우기, 장면 `ready` 대기 | 3 |
| `frames` | 프레임 캡처와 ffmpeg 합성(동시 진행) | 90 |
| `finalize` | 포스터, 결과 폴더 복사 | 5 |

**실패 처리**

| 상황 | 결과 |
|---|---|
| 분석 결과(`cut.mp4`)가 없음 | 요청 시점 400 `invalid_input`. 메시지 "먼저 분석을 끝내 주세요" |
| 장면 `ready` 가 20초 안에 이행되지 않음 | 그 항목을 버리고 경고. 모든 항목이 실패하면 `failed`, `scene_load_failed` |
| 장면 `seek` 가 예외를 던짐 | `failed`, `scene_error`. 메시지에 장면 id 와 시각 |
| 렌더 창이 10초 동안 프레임을 주지 않음 | `failed`, `renderer_unresponsive`, retryable true |
| 인코더가 없음 | `failed`, `runtime_missing` |
| 결과 폴더에 쓸 수 없음 | 작업은 `completed`. 경고와 함께 결과물은 작업 폴더에 남김 |
| 취소 | 렌더 창을 닫고 ffmpeg 를 끝낸다(E1 규칙) |

## 불변 조건과 결정

상위 뼈대의 마지막 번호는 AD-14, E1 은 AD-23, E2 는 AD-32 다. 그래서 AD-33 부터 쓴다.

### AD-33 — 장면은 `create(root, ctx) → { ready, seek }` 하나만 내보내는 ES 모듈이다
- **Binds:** E3, E4, E5
- **Prevents:** 장면마다 다른 방식으로 시간을 다뤄 결정성이 깨지는 문제, 렌더 창이 장면별 예외 처리를 갖는 문제.
- **Rule:** 합성 페이지는 장면 모듈의 `create` 만 부른다. 장면은 `seek(t)` 안에서만 화면을 바꾼다. 장면은 시계·난수·애니메이션·타이머 API 를 쓰지 않는다.
- **Rule:** E3 는 장면 폴더마다 결정성 시험을 자동으로 돌린다. 같은 t 를 두 번 그려 픽셀 해시가 같아야 하고, 금지 API 를 정적 검사한다.

### AD-34 — 장면 목록은 빌드할 때 매니페스트에서 만든다
- **Binds:** E3, E4, E6, E7
- **Prevents:** 런타임에 폴더를 훑다가 깨진 장면이 목록에 들어가는 문제.
- **Rule:** 빌드 단계가 모든 `scene.json` 을 `scene.schema.json` 으로 검사하고 `catalog.json` 하나로 묶는다. 검사에 실패하면 빌드가 실패한다. 엔진 호스트, 자동 구성, 화면은 `catalog.json` 만 읽는다.

### AD-35 — 층은 front 와 behind 두 개이고, 같은 층 안 순서는 배열 순서다
- **Binds:** E3, E4, E6
- **Prevents:** 정수 층 번호를 사람과 AI 가 제각각 써서 겹침 순서가 엉키는 문제.
- **Rule:** `items[].layer` 는 `"front"` 또는 `"behind"` 다. 생략하면 장면의 `layerHint` 를 쓴다. 각 층 안에서는 `items` 배열의 뒤 항목이 위에 그려진다. behind 층은 사람 마스크 뒤에 놓인다.

### AD-36 — 프레임 캡처는 오프스크린 소프트웨어 `paint` 와 프레임 표식으로 한다
- **Binds:** E3
- **Prevents:** `paint` 이벤트가 늦거나 앞 프레임을 다시 보내 영상에 틀린 프레임이 들어가는 문제.
- **Rule:**
  - 렌더 창은 출력 크기보다 2px 높게 만든다.
  - 합성 페이지는 맨 아래 2줄에 프레임 번호를 색으로 새긴다.
  - 캡처 워커는 표식의 번호가 요청한 번호와 같은 이미지만 받고, 표식 줄을 잘라 낸 뒤 ffmpeg 로 보낸다.
  - 번호가 맞는 이미지가 2초 안에 오지 않으면 같은 프레임을 다시 요청한다. 3번 실패하면 `renderer_unresponsive` 다.
- **Why:** S-1 이 같은 방식으로 1,800 프레임을 누락·중복 없이 캡처했다.

### AD-37 — 캡처와 인코딩은 스트리밍하고, 버퍼는 프레임 8장까지다
- **Binds:** E3
- **Prevents:** 1분 영상의 투명 프레임(약 15GB)을 디스크에 쓰는 문제, 메모리가 계속 늘어나는 문제.
- **Rule:** 캡처 워커는 RGBA 원시 프레임을 ffmpeg 표준입력(층이 둘이면 이름 있는 파이프 두 개)으로 바로 쓴다. 쓰기가 막히면 다음 프레임 요청을 멈춘다. 대기 중인 프레임은 층마다 8장까지다.

### AD-38 — 출력 fps 는 기본 30 이고, 원본이 더 높으면 낮춘다
- **Binds:** E2, E3
- **Prevents:** 60fps 원본 때문에 캡처할 프레임이 두 배가 되어 OKR-2 를 넘는 문제.
- **Rule:** `plan.output.fps` 의 기본은 30 이다. 렌더는 `cut.mp4` 를 출력 fps 로 바꿔 쓴다. 장면 캡처도 출력 fps 로만 한다. 사용자가 설정에서 60 을 고르면 60 으로 렌더한다(2026-12-06 사용자 확정).

### AD-39 — 카메라 움직임은 Node 가 키프레임으로 계산하고 ffmpeg 가 적용한다
- **Binds:** E3, E4
- **Prevents:** 원본 영상을 Chromium 으로 보내 화질과 속도를 잃는 문제(상위 AD-5), 카메라 효과마다 ffmpeg 필터 문자열을 손으로 짜는 문제.
- **Rule:**
  - `kind: "camera"` 장면은 `camera.js` 에 순수 함수 `keyframes(params, ctx) → [{ t, scale, cx, cy, rotate }]` 를 둔다.
  - 엔진 호스트(Node)가 이 함수를 실행해 전체 키프레임 목록을 만든다. 얼굴 따라가기는 `ctx.face(t)` 로 한다.
  - 카메라 계산기는 키프레임을 출력 프레임마다 보간해 `camera.cmd`(ffmpeg sendcmd)로 쓴다.
  - 카메라 항목이 없는 구간은 확대 1, 중앙이다.
  - 카메라는 cut 영상과 마스크에 똑같이 적용한다. overlay 장면에는 적용하지 않는다.

### AD-40 — 사람 뒤 효과는 마스크로 behind 층의 알파를 깎아 만든다
- **Binds:** E2, E3, E4
- **Prevents:** 장면이 사람 마스크를 직접 읽어 장면마다 마스크 처리 방식이 달라지는 문제.
- **Rule:** 장면은 마스크를 모른다. 사람 뒤에 놓일 장면은 behind 층에 두기만 한다. ffmpeg 는 behind 층 알파 × (1 − 마스크) 로 합성한다. 마스크는 540px 에서 출력 크기로 키운 뒤 1px 흐림으로 가장자리를 다듬는다. [ASSUMPTION: 흐림 정도는 E3-S7 에서 눈으로 조정]

### AD-41 — 같은 계획과 같은 분석 결과는 같은 장면 프레임을 만든다
- **Binds:** E3, E4
- **Prevents:** 미리보기와 완성본이 다르거나, 다시 렌더할 때 결과가 바뀌는 문제.
- **Rule:** 렌더는 별도 Electron 프로세스(렌더 워커)에서 한다. 엔진 호스트는 같은 Electron 실행 파일을 렌더 전용 진입점과 `--disable-gpu`, `--force-device-scale-factor=1` 로 띄우고 `ctx.trackChild` 로 등록한다. 메인 앱의 GPU 설정과 E2 추적 창은 바꾸지 않는다. 렌더 작업이 없으면 렌더 워커는 뜨지 않는다. 제어는 IPC, RGBA 프레임은 표준출력으로 보낸다(E3-S3 구현). 글꼴은 앱에 든 글꼴만 쓴다. E3 의 회귀 시험은 고정 계획의 장면 프레임 해시를 비교한다(같은 운영체제 안에서만).

### AD-42 — 미리보기는 같은 파이프라인의 축소판이다
- **Binds:** E3, E7, E9
- **Prevents:** 미리보기 전용 코드가 생겨 미리보기와 완성본이 어긋나는 문제.
- **Rule:**
  - `preview` 는 `render` 와 같은 검증기, 카메라 계산기, 합성 페이지, ffmpeg 그래프를 쓴다.
  - 바뀌는 것은 출력 크기, fps, 구간뿐이다.
  - 정지 화면은 그 시각 한 프레임만 렌더한다.

## 시험 장면 기본값 (2026-12-06 사용자 검토 반영)

실제 렌더를 본 사용자 의견으로 정한 기본값이다. E4 의 실제 장면도 이 기본값에서 시작한다.

| 장면 | 기본값 |
|---|---|
| `caption.basic` | 2~3단어 묶음(`wordsPerChunk` 기본 3, 최소 2), 문장부호나 0.4초 넘는 쉼에서 먼저 끊음, 마지막 단어 끝 + 0.3초 넘어 표시하지 않음. 따옴표·괄호를 지우고 ?·! 는 남김. 강조 단어는 노란색(`emphasisColor` #FFE14D). `emphasis`(단어 목록, 계획·자동 구성이 채움)와 `autoEmphasis` 기본 `"latin"`(라틴 문자 단어 자동 강조). 위치는 얼굴 아래 |
| `camera.zoom-in`, `camera.follow-face` | 들어가고 나올 때 각각 0.6초 이상 가속·감속(`rampSec`), 배율 변화는 초당 0.15 이하. 얼굴 따라가기는 평활을 강하게 해 프레임당 이동을 줄임 |

## 기술 스택

새 의존성은 없다. Electron 45.6.1 오프스크린 렌더링, E2 의 LGPL ffmpeg 8.1.1, ajv(E1)를 쓴다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 계약 목록에 다음 두 가지를 등록한다.
  - "장면 모듈과 매니페스트(scene.schema.json)", 담당 E3
  - "계획 v1 보강", 담당 E3
- 상위 AD-5 를 구체화한다. 카메라는 ffmpeg sendcmd(AD-39), 사람 뒤 효과는 behind 층 알파(AD-40)로 한다. 충돌은 없다.
- 작업 API 계약(`contract.yaml`)은 바꾸지 않는다. `preview`·`render` 입력 스키마는 처리기가 등록한다(E1 방식).
- 오류 코드 `scene_load_failed`, `scene_error`, `renderer_unresponsive` 를 계약의 오류 코드 설명에 더한다.

**이 묶음의 이야기** (Codex 구현 단위)

| id | 이야기 | 완료 조건 |
|---|---|---|
| E3-S1 | **장면 실행 환경:** `scene.schema.json`, 장면 모듈 규칙(AD-33), 빌드 시 `catalog.json`(AD-34), 금지 API 정적 검사, 결정성 시험 도구, 시험 장면 2개(`caption.basic` 단어 자막, `fx.title-basic` 제목) | 장면 검사·결정성 시험 통과. 금지 API 를 넣은 가짜 장면은 빌드 실패 |
| E3-S2 | **계획 저장과 검증기:** 계획 v1 보강, `plans/` 저장, `validatePlan` 순수 함수와 경고 | 검증 규칙 1~6 마다 통과·불통과 테스트 |
| E3-S3 | **프레임 캡처 워커:** 렌더 창(오프스크린, 격리, 요청 차단), 합성 페이지, 프레임 표식(AD-36), 스트리밍과 버퍼 제한(AD-37) | 60초 시험 계획에서 누락·중복 0, 메모리 증가 없음 |
| E3-S4 | **ffmpeg 합성·인코딩:** fps 변환(AD-38), behind·front 합성(AD-40), 인코더 선택, 포스터, 결과 폴더 복사 | 합성 결과의 기준 픽셀 검사(사람 마스크 안에서 behind 글자가 가려짐) |
| E3-S5 | **카메라 계산기:** `camera.js` 규칙, 키프레임 보간, sendcmd(AD-39), 시험 카메라 장면 2개(`camera.zoom-in`, `camera.follow-face`) | 키프레임 보간 단위 테스트, 합성 영상에서 확대 비율 검증 |
| E3-S6 | **preview 작업:** 정지 화면, 한눈에보기, 15fps 빠른 미리보기(AD-42) | 같은 시각의 preview 정지 화면과 render 프레임이 같은 장면 해시 |
| E3-S7 | **실제 촬영본 렌더:** `sample_movie.MOV` 분석 결과와 손으로 쓴 계획(자막, 제목, 확대, 사람 뒤 글자)으로 render, 시간과 결정성 기록 | OKR-2 안. 사용자가 완성 영상을 보고 확인 |

**아래 단계로 미룬 것**
- 실제 장면 디자인과 목록, 효과음: E4
- 카드뉴스(정지 이미지 여러 장): E5. E3 의 합성 페이지와 캡처 워커를 재사용한다.
- 계획을 자동으로 만드는 일: E6
- 결과 폴더 고르기와 미리보기 재생 화면: E7

## 남은 질문

- **Q-E3-1 — 한글 글꼴:** 상위 Q-5 와 같다. E3 시험 장면은 임시로 운영체제 기본 글꼴을 쓰고, 결정성 시험은 같은 운영체제 안에서만 비교한다. E4 착수 전에 정한다.

## 개정 2026-12-07 — 릴리컷 효과 옮기기(UP-6)

기준: [효과 대응표](../upgrade-plan-reelycut/effects-map.md) 결정 Q1·Q2·Q3·Q4·Q15. 아래 개정은 기존 규칙을 넓히기만 하고, 이미 있는 장면과 계획의 결과는 바뀌지 않는다(기존 회귀 해시 유지).

### AD-39 개정 — 카메라는 축소·이동·가로 흐림·빠른 훅 모드를 허용한다 (K5)
- **키프레임 확장:** `keyframes()` 는 `{ t, scale, cx, cy, rotate, fill?, blurX? }` 를 돌려준다.
  - `scale < 1` 을 허용한다(최소 0.25. 2026-12-07 R45 3×3 가운데 칸 약 0.302배를 위해 0.5에서 낮춤). 이때 빈 곳은 `fill` 로 채운다: `"blur"`(같은 시각 영상을 크게 흐려 깔기, UP-3 화면 맞추기와 같은 방식), `"color:#RRGGBB"`, `"none"`(검정).
  - 화면 밖 이동을 허용한다. `cx, cy` 는 원본 좌표이고, 잘라 낸 창이 영상 밖으로 나가면 `fill` 로 채운다(R24·R30 아래로 밀기, R56 옆에서 밀려 들어오기).
  - `blurX` 는 가로 방향 움직임 흐림 세기(0~1)다. ffmpeg `dblur`(LGPL 빌드에 있음)로 적용한다.
- **카메라는 cut 영상과 마스크에 똑같이 적용한다**는 규칙은 그대로다. 축소·이동 때 마스크도 같은 변환과 같은 채움(마스크 채움은 0)을 받는다.
- **빠른 훅 모드(Q1, 사용자 결정):** 매니페스트 `uses` 에 `hook` 이 있고 계획 길이가 2초 이하인 카메라 항목만 `speed: "fast"` 를 쓸 수 있다. 이때 E3 기본값의 "배율 변화 초당 0.15 이하, 들어가고 나올 때 0.6초 이상" 제한을 풀고, 0.18~0.6초에 1.3~1.45배로 확대한 뒤 유지하는 릴리컷 동작을 허용한다. 검증기는 조건을 어기면 계획을 거부한다. 그 밖의 카메라 항목과 시험은 지금 제한을 그대로 따른다.

### AD-40 개정 — 사람 뒤 효과에 머리만 피하는 모드를 더한다
- `layer: "behind"` 항목에 `behindMask: "person" | "head"` 를 둔다. 기본은 `"person"`(지금 동작).
- `"head"` 는 E2 얼굴 상자에서 만든 머리 상자(AD-51 의 머리 상자: 얼굴 위로 60%, 양옆 20%)를 사람 마스크와 겹친 부분만 깎는다. 어깨와 몸 위에는 뒤 층이 그대로 보인다(릴리컷 동작).
- 장면은 여전히 마스크를 모른다. 선택은 계획과 매니페스트 `layerHint` 기본값으로만 한다.

### AD-53 — 장면은 엔진이 미리 뽑은 영상 정지 화면을 받을 수 있다 (K4, 새 규칙)
- **Binds:** E2, E3, E4
- **Prevents:** 장면이 영상 화소를 직접 읽어 결정성이 깨지는 문제, 효과마다 프레임 추출 방식이 달라지는 문제.
- **Rule:**
  - 매니페스트 `needs` 에 `"stills"` 를 적은 장면만 받는다. 요청 형식은 `stills: [{ at: "start" | "end" | <초>, count?, spread? }]` 다.
  - 렌더 전에 엔진이 cut 영상에서 해당 시각의 프레임을 ffmpeg 로 뽑아 작업 폴더(ASCII 경로)에 PNG 로 둔다. 같은 계획은 같은 파일을 만든다.
  - 장면은 `ctx.stills[i]` 로 그림 주소를 받는다. 장면 안에서 시간에 따라 다른 프레임을 요청할 수 없다.
  - "내 릴스" 효과(Q3)는 `count: 10` 으로 영상 전체에서 고르게 뽑는다. 영상이 3초보다 짧거나 영상 없이 만들기(UP-3)이면 `_media/photos` 를 대신 넘긴다. 사용자가 고른 사진 폴더(`images` 옵션)가 있으면 그것을 먼저 쓴다.
  - 눈 뜬 얼굴 조각(R13 팔로우 카드)은 E2 얼굴 상자로 잘라 같은 방식으로 넘긴다.

### 계획 보강 — `defaultDuration: "end"` (Q15)
- 매니페스트 `defaultDuration` 은 숫자 또는 `"end"` 다. `"end"` 는 항목 시작부터 말하는 영상 끝까지다. 영상 없이 만들기에서는 3초로 본다.
- `packages/schema/scene.schema.json` 과 E1 계약 정본·사본을 함께 고친다(바이트 일치 유지).

**형식 확정 (2026-12-07, UP-6-0 작업자 질문에 답함)**
- AD-53 `stills` 요청: `{ at?: "start" | "end" | <초>, count?, spread?, crop?: "face" }`.
  - 숫자 `at` 은 그 계획 항목 시작 기준 초다. 항목 범위를 벗어나면 검증기가 거부한다. `start`/`end` 는 항목 경계다.
  - `spread` 는 `at` 이후 고르게 뽑을 초 범위다.
  - `count` 가 2 이상이고 `at` 이 없으면 영상 전체에서 고르게 뽑는다.
  - `crop: "face"` 는 E2 얼굴 상자로 자른다.
