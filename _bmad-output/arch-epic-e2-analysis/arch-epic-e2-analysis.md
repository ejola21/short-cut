---
title: "E2 분석(받아쓰기·컷 계획·추적) 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-06"
updated: "2026-12-06"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e1-engine-host/arch-epic-e1-engine-host.md", "_bmad-output/arch-epic-e1-engine-host/contract.yaml", "docs/spike-s3-korean-path.md", "docs/spike-s4-analysis-engine.md", "_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md", "apps/desktop/src/main/engine/"]
---

# E2 분석(받아쓰기·컷 계획·추적) 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대) — 상위 결정과 범위
- [현재 코드 기반](#현재-코드-기반) — E1 에서 바꿀 것
- [이야기 사이 계약](#이야기-사이-계약) — analyze 작업, 분석 결과 파일, 네이티브 도구 실행기, 분석 창
- [데이터 구조](#데이터-구조) — 프로젝트 분석 폴더와 파일 형식
- [구성 요소와 상태 흐름](#구성-요소와-상태-흐름) — 분석 단계 순서와 실패 처리
- [불변 조건과 결정](#불변-조건과-결정) — AD-24 ~ AD-32
- [기술 스택](#기술-스택)
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것) — 계약 변경, 이야기 목록
- [남은 질문](#남은-질문)

## 맥락과 물려받은 뼈대

상위 문서는 [short-cut 아키텍처 뼈대](../arch-spine-short-cut/arch-spine-short-cut.md)와 [E1 기술 설계](../arch-epic-e1-engine-host/arch-epic-e1-engine-host.md)다.

이 묶음이 따르는 상위 결정은 다음과 같다.
- **분석은 Python 없이 (상위 AD-6, 2026-12-06 개정):** 받아쓰기는 whisper.cpp, 얼굴·사람 마스크는 MediaPipe 웹, 컷 계획은 TypeScript.
- **합성 방식 (상위 AD-5):** 사람 마스크 영상을 합성 단계에서 쓴다.
- **whisper 모델 (상위 AD-10):** 첫 실행 때 내려받는다.
- **한글 경로 (상위 AD-11):** 네이티브 도구에는 ASCII 경로만 넘긴다.
- **ffmpeg (상위 AD-12):** LGPL 빌드를 쓴다.
- **E1 계약:** 작업 처리기와 `ctx.trackChild` (E1 AD-18, AD-19, AD-23).

근거가 된 시험은 [S-3](../../docs/spike-s3-korean-path.md)과 [S-4](../../docs/spike-s4-analysis-engine.md)다. S-4 에서 whisper.cpp 는 문장 끝 시각이 평균 약 0.5초 늦었다. 이 묶음은 그 오차를 소리 크기로 보정한다(AD-27).

**이 묶음이 만드는 것**
- `analyze` 작업 처리기
- 네이티브 도구 실행기(ffmpeg, whisper.cpp)
- 받아쓰기
- 침묵 찾기
- 컷 계획기
- 컷 적용(컷 영상과 시간 재배치)
- 얼굴·사람 추적용 숨은 분석 창

**만들지 않는 것**
- 모델 내려받기 화면과 내려받기 기능: E8
- 컷 확인 화면: E7
- 렌더: E3

## 현재 코드 기반

- E1 에서 만든 `engine/` 모듈(`queue.ts`, `running-job.ts`, `handlers.ts`, `store.ts`, `router.ts`, `paths.ts`)을 그대로 쓴다.
- **바꾸는 것:** E1-S4 의 Python 분석 워커는 상위 AD-6 개정으로 쓰지 않는다. 다음을 지운다(E2-S1).
  - `engine/python-worker.ts`
  - `handlers.ts` 의 `PythonWorkerClient`·`PythonJobHooks`, `JobContext.python`
  - `paths.ts` 의 `resolvePython`
  - `engine-py/` 폴더
  - 관련 테스트
- `GET /v1/health` 의 `runtime.python` 필드를 `runtime.tools`·`runtime.models` 로 바꾼다. 이것은 작업 API 계약 변경이다([뼈대 영향](#뼈대-영향과-미룬-것)).
- 시험 코드 `tools/spike-s4/` 는 참고만 하고 제품 코드로 옮기지 않는다. 빌드 스크립트(`build-whisper.sh`, `build-ffmpeg.sh`)는 `tools/native/` 로 정리해 옮긴다.
- 테스트는 E1 과 같이 `node --test` 를 쓴다. 엔진 모듈은 Electron 을 import 하지 않는다(E1 AD-22).

## 이야기 사이 계약

### `analyze` 작업 (작업 API `type: "analyze"`, 차선 `analysis`)

입력(`input`):

```json
{
  "steps": ["audio", "silences", "transcribe", "plan_cuts", "apply_cuts", "track"],
  "model": "medium",
  "cut": { "enabled": true, "params": {} },
  "cutListOverride": null
}
```

- 실행 순서는 항상 `audio` → `silences` → `transcribe` → `plan_cuts` → `apply_cuts` → `track` 이다. `steps` 에 적은 순서와 관계없이 이 순서로 정렬한다.
- `steps` 는 생략하면 구현된 단계 전부를 실행한다. 일부만 주면 그 단계만 실행한다. 앞 단계 결과는 프로젝트 분석 폴더에 있어야 한다.
- 엔진 호스트는 다음 요청을 요청 시점에 400 `invalid_input` 으로 거절하고, 메시지에 단계 이름을 넣는다: 구현되지 않은 단계, 앞 단계 파일이 없는 단계, 프로젝트 원본이 없는 요청. `job_type_unavailable` 은 작업 종류 전용이다.
  - 예: 화면에서 컷을 고친 뒤 `["apply_cuts", "track"]` 만 다시 실행한다.
- `model` 은 `small` 또는 `medium` 이다. 기본은 `medium` 이다(2026-12-06 실제 촬영본 시험 후 사용자 결정: 영어가 섞인 말에서 medium 이 맞았다).
- `cut.enabled` 가 `false` 이면 컷 계획은 빈 컷 목록을 만든다. `apply_cuts` 는 원본을 그대로 쓴다.
- `cut.params` 는 [컷 계획 매개변수](#컷-계획-매개변수)의 일부를 덮어쓴다.
- `cutListOverride` 는 화면에서 고친 컷 목록이다. 이 값이 있으면 `plan_cuts` 대신 이 값을 쓴다.

결과물(`artifacts`):
- `cut.mp4`(video, "컷편집 영상")
- `transcript.json`(json, "대본")
- `cutlist.json`(json, "컷 목록")

결과물은 프로젝트 분석 폴더에 있는 파일을 가리킨다(AD-25).

### 분석 결과 파일 (다른 묶음이 읽는 계약)

| 파일 | 읽는 묶음 | 내용 |
|---|---|---|
| `transcript.source.json` | E7, E6 | 원본 시간 기준 대본 |
| `silences.json` | E2 내부, E7 | 원본 시간 기준 침묵 구간 `[{ "start", "end" }]` |
| `cutlist.json` | E3, E7 | 남길 구간과 자를 구간 |
| `transcript.json` | E3(자막), E6(자동 구성), E7 | 컷 영상 시간 기준 대본 |
| `cut.mp4` | E3, E7 | 컷을 적용한 영상(원본 해상도, 원본 소리) |
| `track.json` | E3 | 컷 영상 기준 프레임별 얼굴 위치 |
| `mask.mkv` | E3 | 컷 영상 기준 사람 마스크(흑백 영상) |

**대본 형식** (`transcript.json`, `transcript.source.json` 공통)

```json
{
  "schemaVersion": 1,
  "language": "ko",
  "model": "small",
  "durationSec": 61.9,
  "segments": [
    {
      "id": "s0",
      "start": 0.42,
      "end": 3.10,
      "text": "오늘은 세 가지만 말할게요",
      "words": [
        { "start": 0.42, "end": 0.80, "text": "오늘은", "p": 0.93 }
      ]
    }
  ]
}
```

**컷 목록 형식** (`cutlist.json`)

```json
{
  "schemaVersion": 1,
  "sourceDurationSec": 61.9,
  "keeps": [ { "start": 0.30, "end": 12.4 } ],
  "cuts": [ { "start": 12.4, "end": 15.0, "reason": "retake", "detail": "같은 문장 다시 말함" } ],
  "params": { },
  "outputDurationSec": 48.2
}
```

- `reason` 값: `retake`, `filler`, `silence`, `lead_trail`, `manual`
- `keeps` 와 `cuts` 는 겹치지 않고, 합치면 원본 전체를 덮는다.
- 자를 곳이 없으면(`cut.enabled=false`, 말소리 없음) `cuts=[]` 와 전체 길이 `keeps` 1개다. 자동 계획이 전부를 자르게 되면 원본 전체를 남기고 진행 메시지로 알린다.
- `cutListOverride` 는 스키마, 원본을 겹침 없이 정확히 덮는지, 남는 길이 > 0 을 검사한다. 어기면 400 `invalid_input` 이다. `apply_cuts` 만 요청해도 적용하고 `cutlist.json` 으로 게시한다.
- 컷 경계에 걸친 단어는 겹치는 길이가 가장 긴 남김 구간에 한 번만 남긴다. 같으면 앞쪽이다.

**추적 형식** (`track.json`)

```json
{
  "schemaVersion": 1,
  "fps": 30,
  "analysisWidth": 540,
  "frames": [ { "t": 0.0, "face": { "cx": 0.51, "cy": 0.34, "w": 0.22, "h": 0.28, "score": 0.97 } } ]
}
```

- 좌표는 프레임 크기에 대한 비율(0~1)이다.
- 얼굴이 없는 프레임은 `face: null` 이다.
- E3 는 이 값을 평활해서 쓴다.

**스키마 파일:** 세 형식의 JSON Schema 는 `packages/schema` 에 둔다(`transcript.schema.json`, `cutlist.schema.json`, `track.schema.json`).

### 네이티브 도구 실행기

```ts
interface NativeTools {
  ffmpeg(args: string[], ctx: ToolContext): Promise<ToolResult>    // LGPL ffmpeg
  ffprobe(args: string[], ctx: ToolContext): Promise<ToolResult>
  whisper(args: string[], ctx: ToolContext): Promise<ToolResult>   // whisper-cli
  status(): Promise<{ ffmpeg: ToolState; whisper: ToolState }>    // 'ready' | 'missing'
}
type ToolContext = Pick<JobContext<unknown>, 'signal' | 'trackChild' | 'log'> & {
  cwd: string                                    // ASCII 작업 폴더
  onStderrLine?: (line: string) => void           // 진행률 해석용
}
```

- 실행 파일 위치는 `engine/paths.ts` 가 정한다. 순서는 다음과 같다.
  1. 개발용 환경 변수 `SHORTCUT_FFMPEG`, `SHORTCUT_WHISPER`
  2. 앱 리소스의 `native/<platform>-<arch>/`
- 실행 파일이 없으면 `status` 는 `missing` 을 돌려주고, 도구를 부르는 작업은 `runtime_missing` 으로 실패한다.

### 분석 창 (얼굴·사람 마스크)

- 엔진 호스트는 `analysis` 차선 작업이 추적 단계를 시작할 때 숨은 BrowserWindow 하나를 띄운다. 창 설정: `sandbox: true`, `contextIsolation: true`, `offscreen: false`, `show: false`.
- 분석 창은 앱 리소스의 `@mediapipe/tasks-vision` WASM·모델만 불러온다. 외부 요청은 `session.webRequest` 로 모두 막는다.
- 프레임 전달:
  1. 메인 프로세스가 ffmpeg 로 컷 영상을 폭 540px rgb24 로 디코딩한다.
  2. 프레임 묶음(최대 8장, 동시 요청 1개)을 `MessagePort` 로 구조화 복사해 보낸다. Electron 45 의 `MessagePortMain` 은 `ArrayBuffer` 전송(transfer)을 지원하지 않는다. S-6 구현에서 복사·전송은 프레임당 약 0.56ms(전체의 약 3%)였다.
  3. 분석 창은 프레임마다 얼굴 상자와 마스크(Uint8, 0~255)를 돌려준다.
- 마스크 영상: 메인 프로세스가 마스크를 ffmpeg 로 `mask.mkv`(FFV1, gray, 540px 폭, 컷 영상과 같은 fps)로 쓴다.

## 데이터 구조

```
projects/<projectId>/
  project.json
  inputs/source.<ext>              원본 사본 또는 하드링크, ASCII 이름 (AD-26)
  analysis/                        프로젝트 분석 폴더 (AD-25)
    audio.wav                      16 kHz 모노 PCM
    transcript.source.json
    silences.json
    cutlist.json
    transcript.json
    cut.mp4
    track.json
    mask.mkv
    analysis.json                  { schemaVersion, steps: { <단계>: { jobId, finishedAt, inputsHash } } }
  jobs/<jobId>/                    E1 그대로. 단계 중간 파일과 로그
```

- `analysis.json` 은 단계마다 어떤 작업이 언제, 어떤 입력으로 만들었는지 기록한다.
- 앞 단계의 `inputsHash` 가 바뀌면 그 뒤 단계 결과는 낡은 것으로 본다. 화면은 이 정보로 "다시 분석"을 안내한다.
- 보관 규칙은 E1 과 같다. 프로젝트를 지울 때만 지운다.

## 구성 요소와 상태 흐름

```mermaid
flowchart LR
  SRC[inputs/source] -->|ffmpeg| AUD[audio.wav]
  AUD -->|ffmpeg silencedetect| SIL[silences.json]
  SIL --> WC[조각 나누기]
  AUD --> WC
  WC -->|whisper-cli| TS[transcript.source.json]
  TS --> PC[컷 계획기 TS]
  SIL --> PC
  PC --> CL[cutlist.json]
  CL -->|ffmpeg| CUT[cut.mp4]
  CL --> RM[시간 재배치]
  TS --> RM
  RM --> TC[transcript.json]
  CUT -->|ffmpeg 540px| AW[분석 창 MediaPipe]
  AW --> TR[track.json]
  AW -->|ffmpeg FFV1| MK[mask.mkv]
```

**단계와 진행률 비중** (`progress.stage`, 전체 대비 %)

| 단계 | 하는 일 | 비중 |
|---|---|---|
| `audio` | 원본 → 16 kHz 모노 WAV | 5 |
| `silences` | ffmpeg `silencedetect`(초기값 -35 dB, 최소 0.25초) | 5 |
| `transcribe` | 조각 나누기와 whisper-cli. 표준오류의 진행 표시를 해석 | 45 |
| `plan_cuts` | 순수 함수. 1초 미만 | 1 |
| `apply_cuts` | 컷 영상 인코딩(AD-12 인코더) | 20 |
| `track` | 프레임 분석과 마스크 영상 | 24 |

**실패 처리**

| 상황 | 결과 |
|---|---|
| 원본에 소리 트랙이 없음 | `failed`, `no_audio`, retryable false. 메시지 "영상에 소리가 없어요" |
| 받아쓰기 결과에 단어가 없음 | `transcribe` 는 성공으로 끝난다. `plan_cuts` 는 빈 컷 목록을 만들고, 진행 메시지로 "말소리를 찾지 못했어요"를 남긴다 |
| whisper 모델이 없음 | `failed`, `runtime_missing`, retryable true. E8 의 내려받기 화면으로 안내 |
| 분석 창이 응답하지 않음 | 30초 동안 응답이 없으면 창을 닫고 `failed`, `tracker_unresponsive`, retryable true |
| 얼굴을 찾지 못한 프레임 | `face: null`. 실패가 아니다 |
| 취소 | E1 규칙대로 등록한 하위 프로세스를 끝낸다. 분석 창도 닫는다. 프로젝트 분석 폴더의 완성 파일은 건드리지 않는다(AD-25) |

## 불변 조건과 결정

상위 뼈대의 마지막 번호는 AD-14, E1 의 마지막 번호는 AD-23 이다. 그래서 AD-24 부터 쓴다.

### AD-24 — 분석은 하나의 `analyze` 작업 안에서 단계로 나눈다
- **Binds:** E2, E7
- **Prevents:** 단계마다 작업 종류를 따로 만들어 작업 API 계약과 대기열이 복잡해지는 문제.
- **Rule:** `analyze` 처리기는 `input.steps` 에 적힌 단계만 정해진 순서로 실행한다. 처리기는 단계가 끝날 때마다 `analysis.json` 에 기록한다.

### AD-25 — 분석 결과는 프로젝트 분석 폴더에 한 벌만 둔다
- **Binds:** E2, E3, E6, E7
- **Prevents:** 다른 묶음이 "어느 작업 폴더의 대본이 최신인가"를 따로 찾는 문제.
- **Rule:**
  - 처리기는 중간 파일을 작업 폴더에 쓴다.
  - 단계가 성공하면 처리기는 결과 파일을 `analysis/` 로 옮긴다. 옮길 때는 `.part` 로 쓴 뒤 이름을 바꾼다.
  - 다른 묶음은 `analysis/` 의 파일만 읽는다.
  - 같은 프로젝트의 `analyze` 작업은 `analysis` 차선에서 하나씩만 실행된다(E1 AD-19).

### AD-26 — 원본은 ASCII 이름으로 프로젝트에 들인다
- **Binds:** E1, E2
- **Prevents:** 한글 경로나 한글 파일 이름이 ffmpeg 와 whisper.cpp 에서 깨지는 문제(상위 AD-11).
- **Rule:**
  - 엔진 호스트는 프로젝트를 만들 때 원본을 `inputs/source.<ext>` 로 하드링크한다. 하드링크가 안 되면 복사한다.
  - 네이티브 도구에는 이 경로와 작업 폴더 경로만 넘긴다.
  - 데이터 폴더 자체가 ASCII 가 아니면 E8 이 정한 ASCII 위치를 쓴다.

### AD-27 — 단어 끝 시각은 소리 크기로 보정한다
- **Binds:** E2
- **Prevents:** whisper.cpp 단어 끝이 실제보다 늦어(S-4 평균 약 0.5초) 컷과 자막 끝이 밀리는 문제.
- **Rule:**
  - 처리기는 `audio.wav` 에서 20ms 창의 RMS 소리 크기 곡선을 필요할 때 계산한다. 곡선은 계약 파일로 저장하지 않는다.
  - 각 단어의 끝을 다음 기준으로 바꾼다. 단어 시작부터 다음 단어 시작까지 사이에서, 소리 크기가 침묵 기준보다 큰 마지막 창의 끝.
  - 침묵 기준은 해당 영상의 소리 크기 분포 하위 20% 값에 6dB 를 더한 값이다.
  - 보정한 끝은 단어 시작보다 0.05초 이상 뒤여야 한다. 아니면 원래 값을 쓴다.
- [ASSUMPTION: 기준값은 E2-S7 실제 영상 시험에서 조정]

### AD-28 — 받아쓰기는 침묵 기준으로 나눈 조각마다 한다
- **Binds:** E2
- **Prevents:** whisper 가 같은 말을 두 번 한 것을 하나로 합쳐 "다시 찍기"가 대본에서 사라지는 문제(내부 조사 2번).
- **Rule:**
  - 처리기는 `silences.json` 의 0.25초 이상 침묵에서 오디오를 나눈다. 조각은 최대 12초다.
  - 처리기는 조각들을 whisper-cli 한 번 실행에 여러 입력 파일로 넘긴다. 모델 로드는 한 번만 한다.
  - 처리기는 조각의 시작 시각을 더해 원본 시간으로 바꾼다.
  - 처리기는 이전 조각의 글을 다음 조각의 문맥으로 넘기지 않는다.
- **Why:** 조각 크기 숫자는 일반적인 말 단위 길이에서 정했다.
- [ASSUMPTION: whisper-cli 다중 입력과 문맥 끄기 플래그는 E2-S3 에서 확인]

### AD-28a — 받아쓰기 환각은 규칙으로 걸러 낸다 (2026-12-06 실제 렌더 검토 후 추가)
- **Binds:** E2
- **Prevents:** 말소리 없는 끝부분에 whisper 가 방송 인사("○○ 뉴스 ○○○입니다") 같은 문장을 지어내 자막에 나오는 문제.
- **Rule:**
  - 처리기는 다음 단어를 지운다: 첫 비침묵 RMS 창보다 앞이나 마지막 비침묵 창보다 뒤에 있으면서 구간의 70% 이상이 침묵인 단어, 그리고 단어 확률 0.5 미만이면서 구간의 70% 이상이 침묵인 단어.
  - 처리기는 알려진 환각 문장 목록에 맞는 문장을, 평균 단어 확률이 0.6 미만이거나 오디오 마지막 1.5초 안 또는 마지막 비침묵 창 뒤에 있을 때 문장째 지운다. 목록은 컷 매개변수 옆 한 곳에 둔다.
  - whisper.cpp 의 `-sns` 옵션은 쓰지 않는다(실제 영상에서 환각을 남기고 앞 조각을 바꿨다).
- **Why:** 실제 촬영본에서 마지막 3단어 환각만 사라지고 나머지 30단어와 시각은 그대로였다.

### AD-28b — 조각마다 한국어·영어 중 확률이 높은 언어로 받아쓴다 (2026-12-06 사용자 버그 신고 후 추가)
- **Binds:** E2, E3
- **Prevents:** 한국어로 고정한 받아쓰기가 영어 문장을 한국어로 번역해 자막에 틀린 글이 나오는 문제("This class is boring" → "이 수업은 불안해...").
- **Rule:**
  - 처리기는 조각마다 언어 감지 확률에서 한국어와 영어만 비교하고, 더 높은 언어로 그 조각을 받아쓴다. 다른 언어는 고르지 않는다.
  - 처리기는 대본의 문장마다 `language`(`ko`, `en`)를 기록한다.
  - `[BLANK_AUDIO]` 같은 비음성 표식은 대본에 넣지 않는다.
  - 1.5초보다 짧은 조각은 간격이 0.6초 미만이면 다음 조각과, 아니면 앞 조각과 합쳐 받아쓴다(최대 12초 유지). 짧은 조각만으로는 언어 판단과 문맥이 부족하다. 실제 촬영본에서 "이 수업은"이 영어 "You thobin?"으로 나오던 문제를 고쳤고, S-4 한국어 오류율·경계 오차와 혼합 음성 영어 오류율은 그대로였다.
- **Why:** S-7(`docs/spike-s7-mixed-language.md`)에서 네 방식을 비교했다. 이 방식은 한국어 오류율을 유지하고(S-4 기준 2.17%) 혼합 음성의 영어 단어 오류율 3.33%, 실제 촬영본의 마지막 영어 문장을 정확히 받아썼다.

### AD-29 — 컷 계획기는 순수 함수이고 매개변수는 한 곳에 둔다
- **Binds:** E2, E7
- **Prevents:** 같은 대본에서 실행마다 다른 컷이 나오는 문제, 화면의 미리보기와 실제 컷이 다른 문제.
- **Rule:**
  - `planCuts(transcript, silences, params) → CutList` 는 입출력과 시계와 난수를 쓰지 않는다.
  - 기본 매개변수는 `cut-params.ts` 한 곳에 둔다.
  - 화면(E7)이 컷 미리보기를 원하면 작업 API(E1 AD-21 의 IPC)로 요청하고, 메인 프로세스가 같은 함수로 계산한다.

### AD-30 — 컷 영상은 원본 해상도로 한 번만 인코딩한다
- **Binds:** E2, E3
- **Prevents:** 컷 영상과 최종 렌더에서 두 번 인코딩해 화질이 떨어지는 문제를 키우는 것.
- **Rule:**
  - `cut.mp4` 는 상위 AD-12 인코더를 쓴다. 맥은 VideoToolbox, 윈도우는 Media Foundation 이고, 없으면 OpenH264 다.
  - 비트레이트는 원본 비트레이트 이상, 최소 16 Mbps(1080×1920 기준)로 인코딩한다.
  - 소리는 AAC 192k 다.
  - 자를 곳이 없어도 원본을 복사하지 않고 같은 형식으로 다시 인코딩한다.
  - 회전 메타데이터는 화면 방향에 반영하고 남기지 않는다. 데이터 스트림은 버린다.
  - 가변 프레임률 원본은 평균 프레임률을 반올림한 고정값(상한 60)으로 맞추고, 그 값을 `track.json` 의 `fps` 로 쓴다.
  - E3 는 `cut.mp4` 를 최종 렌더의 원본으로 쓴다.
- [ASSUMPTION: 최종 화질 손실은 E3 에서 측정. 필요하면 E3 가 `cutlist.json` 으로 원본에서 직접 렌더하도록 바꾼다]

### AD-31 — 추적은 컷 영상 기준이고 분석 폭은 540px 이다
- **Binds:** E2, E3
- **Prevents:** 원본 시간과 컷 시간이 섞여 E3 합성에서 얼굴과 마스크가 어긋나는 문제.
- **Rule:**
  - `track.json` 과 `mask.mkv` 는 `cut.mp4` 의 프레임 번호와 시간을 쓴다.
  - 분석 창은 폭 540px(세로 영상이면 540×960) 프레임으로 추론한다.
  - 분석 창은 초당 최대 30프레임만 추론한다. 컷 영상이 30fps 를 넘으면 처리기는 프레임을 일정 간격으로 골라 추론하고, 건너뛴 프레임에는 바로 앞 추론 결과(얼굴, 마스크)를 그대로 쓴다. `track.json` 과 `mask.mkv` 는 컷 영상의 모든 프레임을 가진다.
  - 추적 단계는 컷 영상 길이의 1배 안에 끝나야 한다(2026-12-06 실제 촬영본 60fps 에서 1.6배로 이 규칙을 추가).
  - 분석 창은 GPU 위임을 먼저 시도하고, 실패하면 CPU 로 다시 시작한다.

### AD-32 — whisper.cpp 와 ffmpeg 는 우리 스크립트로 빌드하고 버전을 고정한다
- **Binds:** E2, E8
- **Prevents:** 플랫폼마다 다른 출처의 실행 파일이 섞여 결과와 라이선스가 달라지는 문제.
- **Rule:**
  - `tools/native/` 의 스크립트가 whisper.cpp v1.9.6 과 LGPL ffmpeg 를 플랫폼마다 빌드한다.
  - 빌드 결과는 `native/<platform>-<arch>/` 로 모은다.
  - 각 실행 파일의 버전, 빌드 옵션, SHA-256 을 `native/manifest.json` 에 기록한다.
  - 저장소에는 실행 파일을 커밋하지 않는다.
  - 윈도우 빌드 옵션(CPU, Vulkan)은 E2-S8 윈도우 시험 뒤에 고정한다.

## 컷 계획 매개변수

릴리컷의 코드는 쓰지 않고, 같은 종류의 문제를 우리 기준으로 다시 정한다. 기본값은 아래와 같고, 실제 영상 시험(E2-S7)에서 조정한다. [ASSUMPTION: 모든 수치는 초기값]

| 규칙 | 기본값 | 설명 |
|---|---|---|
| 침묵 찾기 기준 | -35 dB, 0.25초 이상 | `silencedetect` 값. 컷 매개변수와 같은 파일에 둔다 |
| 긴 침묵 | 0.6초 초과 | 단어 사이 간격. 양쪽에 0.2초씩 남기고 자른다 |
| 앞뒤 침묵 | 첫 말 0.3초 전, 마지막 말 0.5초 뒤 | 그 밖은 자른다 |
| 군말 | 0.6초 미만이고 목록에 있는 단어 | 목록: 어, 음, 아, 그, 저, 에, 으 등. 목록은 `cut-params.ts` |
| 다시 말하기 (2026-12-06 개정) | 뒤 3문장 안, 10초 안 | 앞 시도가 뒤 시도의 "말하다 끊긴" 버전일 때만 자른다: 앞 시도 글자 수가 뒤 시도의 80% 이하이고, 앞 시도가 뒤 시도의 앞부분과 문자 유사도 0.8 이상. 끝까지 말한 문장을 두 번 말한 경우(길이 비슷)는 자르지 않는다. 두 시도 사이에 신호어나 군말이 아닌 다른 문장이 있으면 자르지 않는다. 자르는 범위는 앞 시도 시작부터 뒤 시도 시작 직전까지다 |
| 다시 찍기 신호어 | "다시", "잠깐만", "컷" 등만으로 된 문장 | 문장째 자른다 |
| 최소 남김 | 0.25초 | 이보다 짧은 남김 구간은 자른다 |

## 기술 스택

| 이름 | 버전 | 쓰임 |
|---|---|---|
| whisper.cpp | v1.9.6 | 받아쓰기(MIT). `tools/native` 에서 빌드 |
| GGML whisper 모델 | small, medium (S-4 에서 쓴 스냅샷 `5359861c`) | MIT. 첫 실행 때 내려받기(E8) |
| @mediapipe/tasks-vision | 1.3.0 | 얼굴(BlazeFace short range float16)·사람 마스크(Selfie Segmenter float16). Apache-2.0 |
| FFmpeg | 8.1.1 LGPL 빌드 | 오디오 추출, 침묵 찾기, 컷 적용, 프레임 디코딩, 마스크 영상 |

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- arch-spine: AD-6·AD-10 개정은 이미 반영했다(2026-12-06).
- E1 설계: AD-20(Python 분석 워커)을 폐기로 표시했다(2026-12-06).
- 작업 API 계약(`contract.yaml`) 변경:
  - `Health.runtime` 을 `{ tools: { ffmpeg, whisper }, models: { whisperSmall, whisperMedium } }` 로 바꾼다. 각 값은 `ready|missing|installing` 이다.
  - `runtime.python` 은 지운다.
  - 오류 코드에 `no_audio`, `tracker_unresponsive` 를 더한다.
  - v1 은 아직 배포 전이라 버전을 올리지 않는다.
- 계약 목록에 분석 결과 파일 스키마 3개(`transcript`, `cutlist`, `track`)를 등록한다.

**이 묶음의 이야기** (Codex 구현 단위)

| id | 이야기 | 완료 조건 |
|---|---|---|
| E2-S1 | **Python 경로 걷어내기와 네이티브 도구 실행기:** 지울 목록 삭제, `NativeTools`, `paths.ts` 도구 위치, health 계약 변경, `tools/native` 빌드 스크립트(macOS) | health 가 `tools.whisper=ready/missing` 을 정확히 보고. 기존 테스트 통과 |
| E2-S2 | **오디오와 침묵:** 원본 ASCII 들이기(AD-26), `audio.wav`, `silencedetect` 와 RMS 곡선, `silences.json` | 합성 음성으로 알려진 무음 구간을 ±50ms 안에서 찾음 |
| E2-S3 | **받아쓰기:** 조각 나누기(AD-28), whisper-cli 실행과 JSON 해석, 진행률, 단어 끝 보정(AD-27), `transcript.source.json` | S-4 정답 음성에서 문장 끝 평균 오차가 보정 전보다 줄었음을 숫자로 보고 |
| E2-S4 | **컷 계획기:** `planCuts` 순수 함수, 매개변수, 규칙별 단위 테스트(대본 JSON 고정 자료) | 규칙마다 통과·불통과 사례 테스트 |
| E2-S5 | **컷 적용과 시간 재배치:** `cut.mp4`(AD-30), `transcript.json` 재배치, `cutListOverride` | 재배치한 단어 시간이 컷 영상과 맞음(합성 영상에서 ±1프레임) |
| E2-S6 | **추적:** 분석 창(오프라인, 요청 차단), 프레임 전달, `track.json`, `mask.mkv`, GPU→CPU 대체 | S-4 합성 영상에서 Python 기준과 IoU 0.99 이상. 외부 요청 0건 |
| E2-S7 | **실제 영상 시험:** 사용자가 준 실제 촬영본 2~3개로 전체 `analyze` 를 돌려 정확도와 시간을 기록하고 기본 매개변수를 조정 | `docs/spike-s5-real-footage.md`. 사용자가 결과 컷 영상 확인 |
| E2-S8 | **윈도우 확인:** whisper.cpp 윈도우 빌드(CPU, Vulkan) 속도 비교와 분석 창 GPU 위임 | 사용자 윈도우 실기 결과 기록. AD-32 의 윈도우 옵션 고정 |

**아래 단계로 미룬 것**
- 컷 확인·수정 화면과 미리보기 조작: E7
- 모델 내려받기, 실행 파일 서명, 설치 묶음: E8
- 마스크를 쓰는 효과의 합성 방법: E3

## 남은 질문

- **Q-E2-1 — 실제 촬영 영상:** E2-S7 에 쓸 실제 촬영본 2~3개(말하는 얼굴, 30초~2분)를 사용자가 준다. 개인 정보가 있으면 저장소에 넣지 않고 로컬에서만 쓴다.
- **Q-E2-2 — 윈도우 실기:** E2-S8 은 사용자가 한글 이름 계정의 윈도우 PC 에서 직접 확인해야 한다.
