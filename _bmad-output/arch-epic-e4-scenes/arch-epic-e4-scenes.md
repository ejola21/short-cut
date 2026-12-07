---
title: "E4 장면 라이브러리·글꼴·효과음 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-06"
updated: "2026-12-07"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e3-render/arch-epic-e3-render.md", "packages/scenes/", "docs/spike-s6-real-render.md", "https://openfontlicense.org/ofl-faq/", "https://github.com/orioncactus/pretendard", "https://raw.githubusercontent.com/google/fonts/main/ofl/blackhansans/OFL.txt", "https://seed.line.me/index_en.html", "https://kenney.nl/support", "https://freesound.org/help/faq/", "https://github.com/chr15m/jsfxr"]
---

# E4 장면 라이브러리·글꼴·효과음 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [현재 코드 기반](#현재-코드-기반)
- [이야기 사이 계약](#이야기-사이-계약) — 장면 도구 모음, 룩, 효과음 신호, 색 보정, 장면 목록
- [장면 목록 1차](#장면-목록-1차)
- [불변 조건과 결정](#불변-조건과-결정) — AD-43 ~ AD-50
- [기술 스택과 자원](#기술-스택과-자원) — 글꼴, 효과음 출처
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것)
- [남은 질문](#남은-질문)

## 맥락과 물려받은 뼈대

상위 문서:
- [아키텍처 뼈대](../arch-spine-short-cut/arch-spine-short-cut.md): AD-4 HTML 장면, AD-8 매니페스트, AD-12 LGPL ffmpeg, INV-5 릴리컷 계승
- [E3 설계](../arch-epic-e3-render/arch-epic-e3-render.md): AD-33 장면 모듈 규칙, AD-34 빌드 시 목록, AD-35 층, AD-39 카메라, AD-40 사람 뒤 효과, AD-41 결정성, "시험 장면 기본값"

**사용자와 콘텐츠:** 주 사용자는 한국어로 영어 표현을 가르치는 숏폼 크리에이터다. 촬영본(2026-12-06)에는 한·영 혼합 발화, 퀴즈("정답은?"), 비교("I'm bored / I'm boring")가 있었다. 1차 장면 목록은 이 콘텐츠에 맞춘다.

**릴리컷과의 관계:** 쇼트컷은 릴리컷 업그레이드다(INV-5). 지금 장면은 쇼트컷 장면 체계로 만들었다. 릴리컷의 효과 119종, 세트, 룩, 모션 에셋 100편, 효과음을 장면 체계로 옮겨 넣는 일은 업그레이드 계획에서 정한다.

**이 묶음이 만드는 것**
- 장면 도구 모음(`_kit`)
- 룩(테마) 체계
- 1차 장면 약 20개
- 효과음 체계와 소리 묶음
- 색 보정 장면 종류
- 장면 미리보기 그림
- 장면 작성 안내서

**만들지 않는 것**
- 카드뉴스: E5. 장면 도구 모음과 룩은 E5 도 쓴다.
- 장면을 고르는 화면: E7
- AI 자동 구성: E6

## 현재 코드 기반

- `packages/scenes/`: 장면 4개가 있다(`caption.basic`, `fx.title-basic`, `camera.zoom-in`, `camera.follow-face`). `build.mjs` 가 매니페스트 검사, 금지 API 검사, `catalog.json` 생성을 한다. `camera/motion.mjs` 에 카메라 감속 함수가 있다.
- 자막 묶음·강조 로직은 지금 `caption.basic` 안에 있다. 여러 자막 장면이 같은 규칙을 쓰도록 도구 모음으로 옮긴다(AD-43).
- 글꼴은 운영체제 기본 글꼴을 쓰고 있다(E3 Q-E3-1).
- 효과음과 색 보정은 아직 없다. E3 의 ffmpeg 합성 그래프에 소리 섞기와 색 필터 단계를 더한다(AD-47, AD-48).

## 이야기 사이 계약

### 장면 도구 모음 (`packages/scenes/_kit/`)

장면이 공통으로 쓰는 결정적 함수다. 모두 순수 함수이고 시계·난수 API 를 쓰지 않는다.

| 모듈 | 내용 |
|---|---|
| `ease.mjs` | 감속 곡선(in/out/inOut, back, spring 근사). `camera/motion.mjs` 를 옮긴다 |
| `rng.mjs` | seed 기반 난수 |
| `text-fit.mjs` | 상자에 글자를 맞추는 크기 계산(캔버스 측정, 줄바꿈 규칙: 한국어는 어절, 영어는 단어) |
| `captions.mjs` | 2~3단어 묶음, 문장부호 정리, 강조 단어 판정(목록, 라틴 문자 자동). E3 기본값 그대로 |
| `safe-area.mjs` | 인스타 화면 가림 영역(AD-45)과 얼굴 피하기 배치 |
| `theme.mjs` | 룩 값을 CSS 변수로 적용 |
| `timeline.mjs` | 장면 안 구간 계산(등장·유지·퇴장) |

### 룩(테마)

계획 최상위에 `theme` 를 둔다(계획 v1 보강, AD-44).

```json
{ "theme": { "preset": "clean", "overrides": { "accent": "#FFE14D" } } }
```

| 토큰 | 뜻 |
|---|---|
| `fontBody` | 자막·본문 글꼴 |
| `fontDisplay` | 제목 글꼴 |
| `text` | 상자 위 글자색 |
| `textOnVideo` | 영상 위에 바로 놓이는 글자색. 어떤 룩이든 영상 위에서 읽히는 밝은 색과 `stroke`·그림자를 함께 쓴다 |
| `accent` | 강조색(자막 강조 단어 등) |
| `surface` | 상자 배경색 |
| `surfaceOpacity` | 상자 배경 투명도 |
| `stroke` | 글자 테두리 색 |
| `radius` | 상자 모서리 둥글기 |

프리셋 4개:
- `clean`: 기본. Pretendard, 흰 글자, 노란 강조, 반투명 검정 상자
- `bold`: 제목에 Black Han Sans, 굵은 테두리
- `friendly`: LINE Seed Sans KR, 둥근 상자, 밝은 색
- `mono`: 흑백과 강조색 하나

장면 매니페스트의 옵션이 룩 값보다 우선한다(옵션 > 룩 > 장면 기본값). 기본 룩은 `clean` 이다(2026-12-06 사용자 확정).

### 효과음 신호

장면 매니페스트에 `sfx` 를 둔다.

```json
{ "sfx": [ { "at": "start", "sound": "whoosh-soft", "gain": 0.6 }, { "at": 1.2, "sound": "pop" } ] }
```

- `at` 은 `"start"`, `"end"`, 또는 항목 시작 기준 초다.
- 효과음은 기본으로 켜져 있다(2026-12-06 사용자 확정). 계획 항목의 `params.sfx: false` 는 그 항목의 효과음을 끈다. 계획 최상위 `sfx: false` 는 전부 끈다.
- 소리 파일은 `packages/sounds/<id>.wav`(48 kHz 스테레오)이고, 출처·라이선스는 `packages/sounds/sources.json` 에 파일마다 적는다(AD-46).

### 색 보정 장면 종류 `grade`

`kind: "grade"` 장면은 HTML 이 아니라 ffmpeg 필터 목록을 만든다.

```js
// grade.js
export function filters(params) { return [{ name: "colorbalance", args: { rs: 0.05, bs: -0.05 } }] }
```

- 렌더는 항목 구간에만 필터를 켠다(`enable='between(t,s,e)'`).
- 쓸 수 있는 필터는 우리 LGPL ffmpeg 빌드에 있는 것만이다. 빌드 단계가 이를 검사한다(AD-48).

### 장면 미리보기 그림

빌드 단계가 장면마다 대표 시각의 정지 화면(540px)과 1초 움직임 GIF 대신 WebP 를 만든다. `catalog.json` 에 경로를 넣는다. 화면(E7)과 MCP 모아보기가 쓴다(AD-49).

## 장면 목록 1차

영어 표현 숏폼 기준이다. 사용자가 2026-12-06 에 네 묶음(자막·제목, 표현, 권유·카메라·색, 전체 화면)을 모두 1차로 확정했다.

| 분류 | id | 이름 | 쓰임 | 층 |
|---|---|---|---|---|
| 자막 | `caption.basic` | 기본 자막(있음) | any | front |
| 자막 | `caption.box` | 상자 자막 | any | front |
| 자막 | `caption.pop` | 강조 단어 튀는 자막 | any | front |
| 자막 | `caption.dual` | 영어 줄 + 한국어 뜻 두 줄 자막 | body | front |
| 제목 | `title.hook` | 훅 제목(첫 2~3초) | hook | front |
| 제목 | `title.pill` | 알약 모양 작은 제목 | any | front |
| 제목 | `title.behind` | 사람 뒤 큰 글자 | hook | behind |
| 표현 | `expr.card` | 표현 카드(큰 영어 + 작은 뜻) | body | front |
| 표현 | `expr.compare` | 비교 O/X(맞는 표현 vs 틀린 표현) | proof | front |
| 표현 | `expr.quiz` | 퀴즈(문제 → 정해진 시각에 정답) | hook | front |
| 표현 | `expr.list` | 1-2-3 목록 | body | front |
| 강조 | `fx.counter` | 큰 숫자 세기 | proof | front |
| 강조 | `fx.highlight` | 형광펜 밑줄 문장 | body | front |
| 권유 | `cta.comment` | 댓글 키워드 상자 | cta | front |
| 권유 | `cta.follow` | 팔로우 누르기 손가락 | cta | front |
| 카메라 | `camera.zoom-in`, `camera.follow-face` | (있음) | any | - |
| 카메라 | `camera.punch-in` | 짧은 확대(0.3초 감속) | proof | - |
| 카메라 | `camera.shake` | 작은 흔들림 | hook | - |
| 색 | `grade.warm`, `grade.mono`, `grade.vivid` | 색 보정 | any | - |
| 전체 화면 | `full.title-card` | 전체 화면 제목 카드 | body | front |
| 전체 화면 | `full.chat` | 메신저 대화 장면(영어 대화 예문) | body | front |

## 불변 조건과 결정

상위·형제 문서의 마지막 번호는 AD-42(E3)다. 그래서 AD-43 부터 쓴다.

### AD-43 — 장면은 `_kit` 의 공통 함수를 쓰고, 같은 규칙을 다시 구현하지 않는다
- **Binds:** E4, E5
- **Prevents:** 자막 묶음, 강조, 글자 맞춤, 안전 영역이 장면마다 조금씩 달라지는 문제.
- **Rule:**
  - 자막 장면은 `_kit/captions.mjs` 로 묶음과 강조를 계산한다.
  - 글자 상자는 `_kit/text-fit.mjs` 로 크기를 정한다.
  - 빌드 단계는 `_kit` 를 장면마다 함께 묶는다. 장면은 상대 경로로 import 한다.

### AD-44 — 룩은 계획 최상위 `theme` 이고 장면은 CSS 변수로만 읽는다
- **Binds:** E3, E4, E5, E6
- **Prevents:** 장면마다 색과 글꼴을 따로 받아 영상 전체 느낌이 흩어지는 문제.
- **Rule:** 합성 페이지는 `theme` 프리셋과 덮어쓰기 값을 CSS 변수(`--sc-font-body` 등)로 루트에 건다. 장면은 색·글꼴을 CSS 변수로만 쓴다. 장면 옵션에 색이 있으면 그 옵션이 우선한다. 계획에 `theme` 이 없으면 `clean` 이다.

### AD-45 — 글자는 인스타 화면 가림 영역을 피한다
- **Binds:** E4, E5
- **Prevents:** 릴스 화면의 계정 이름·설명·버튼에 자막과 제목이 가려지는 문제.
- **Rule:** 1080×1920 기준 위 8%, 아래 20%, 오른쪽 12%(버튼 열)를 가림 영역으로 둔다. `front` 층의 글자 장면은 이 영역에 글자를 두지 않는다. 전체 화면 장면은 배경만 이 영역까지 칠할 수 있다. [ASSUMPTION: 비율은 E4-S1 에서 실제 인스타 화면으로 확인]

### AD-46 — 소리 파일은 출처를 파일마다 기록하고 CC0 또는 자체 제작만 쓴다
- **Binds:** E4, E8
- **Prevents:** 배포 금지 조건이 있는 효과음이 설치 파일에 들어가는 문제.
- **Rule:**
  - 효과음은 세 출처에서만 가져온다.
    - Kenney.nl(CC0)
    - Freesound 의 CC0 파일
    - 우리가 직접 합성한 소리(jsfxr 계열, Unlicense 도구)
  - `sources.json` 에 파일마다 출처 URL, 라이선스, 원본 해시, 가공 방법을 적는다.
  - 빌드 단계는 `sources.json` 에 없는 소리 파일이 있으면 실패한다.
  - Pixabay, Mixkit, Sonniss, ZapSplat 은 쓰지 않는다(설치 파일 안 배포가 불확실).

### AD-47 — 효과음은 렌더의 ffmpeg 그래프에서 원본 소리와 섞는다
- **Binds:** E3, E4
- **Prevents:** 장면이 소리를 직접 재생해 결정성과 동기가 깨지는 문제.
- **Rule:**
  - 렌더는 검증한 계획에서 효과음 신호를 모은다.
  - 각 소리는 `adelay` 와 `volume` 을 거쳐 `amix` 로 원본 소리와 섞는다.
  - 원본 말소리가 작아지지 않게 효과음 합계는 −18 LUFS 이하로 제한한다.
  - 같은 소리가 0.08초 안에 겹치면 하나만 남긴다.
  - 소리를 섞으면 소리는 AAC 192k 로 다시 인코딩한다. 효과음이 없으면 E3 대로 스트림을 복사한다.

### AD-48 — 색 보정은 LGPL 빌드에 있는 ffmpeg 필터로만 한다
- **Binds:** E3, E4
- **Prevents:** GPL 전용 필터를 쓰는 장면 때문에 GPL ffmpeg 가 필요해지는 문제.
- **Rule:**
  - `grade` 장면은 `grade.js` 의 순수 함수 `filters(params)` 로 필터 목록만 돌려준다.
  - 빌드 단계는 장면이 쓰는 필터 이름이 우리 ffmpeg 빌드의 `-filters` 목록에 있는지 확인한다.
  - 렌더는 카메라 변환 전에 색 보정을 적용한다.

### AD-49 — 장면 미리보기는 빌드할 때 렌더 파이프라인으로 만든다
- **Binds:** E3, E4, E7, E9
- **Prevents:** 고르기 화면의 그림과 실제 결과가 달라 보이는 문제.
- **Rule:**
  - 빌드 단계는 장면마다 견본 계획(`scene.json` 의 `sample`)을 E3 렌더 워커로 정지 화면 1장과 짧은 WebP 1개로 만든다.
  - 배경은 앱에 든 시험 배경 영상(우리가 만든 것)이다.
  - 결과는 `catalog.json` 에서 가리킨다.

### AD-50 — 글꼴은 OFL 글꼴만, 원본 파일 그대로 넣는다
- **Binds:** E3, E4, E5, E8
- **Prevents:** 배포가 금지된 "무료" 글꼴을 넣는 문제. 하위 집합·변환으로 "수정본"이 되어 이름 규칙을 어기는 문제.
- **Rule:**
  - 글꼴은 SIL OFL 1.1 글꼴만 넣는다.
  - 원본 OTF/TTF 파일을 수정 없이 `packages/scenes/_fonts/<글꼴>/` 에 두고 OFL 전문과 저작권 표시를 함께 둔다. 파일은 저장소에 넣는다(약 13.7 MiB, 인터넷 없이 빌드하기 위해). `sources.json` 의 SHA-256 을 테스트로 검사한다.
  - 하위 집합을 만들거나 WOFF2 로 변환하지 않는다.
  - 필요한 굵기만 넣는다.
  - 앱 정보 화면에 글꼴 저작권을 표시한다(E8).

### AD-51 — 글자 장면의 자리는 렌더 전에 얼굴 범위를 피해 정하고, 장면 동안 고정한다 (2026-12-07 사용자 검토 후 추가)
- **Binds:** E3, E4, E5
- **Prevents:** 표현 카드·큰 숫자·형광펜이 화면 가운데에 고정돼 얼굴을 가리는 문제. 글자가 얼굴을 따라 흔들리는 문제.
- **Rule:**
  - 렌더 전에 자리 계산기(Node, 순수 함수)가 `front` 층 글자 장면마다 자리를 정한다. 입력은 항목 구간 동안의 얼굴 상자(카메라 변환 반영, `track.json`)를 모두 합친 범위에 여유 8% 를 더한 영역과 인스타 가림 영역(AD-45)이다.
  - 자리 계산기는 장면이 매니페스트에 적은 크기(`layout.preferredHeight`, `layout.minScale`)가 들어가는 빈 띠를 찾는다. 순서는 위쪽 띠, 아래쪽 띠다.
  - 빈 띠가 없으면 장면을 `minScale` 까지 줄여 가장 넓은 빈 띠에 놓고 `Job.warnings` 에 "얼굴이 커서 ○○ 장면이 얼굴과 겹칠 수 있어요" 를 남긴다.
  - 자리 계산기는 결과를 `ctx.layout = { x, y, width, height, scale }` 으로 장면에 넘긴다. 장면은 이 상자 안에만 그리고, 항목 동안 자리를 바꾸지 않는다.
  - 자막 장면은 묶음(2~3단어)마다 같은 계산을 하고, 한 묶음이 보이는 동안 자리를 고정한다.
  - 전체 화면 장면과 카메라·색 보정 장면은 자리 계산에서 빠진다.
  - 계획 항목의 `params.position` 으로 사용자가 자리를 고정하면 자리 계산기는 그 값을 쓰고 겹침만 경고한다.
  - 띠 탐색 순서는 장면 매니페스트 `layout.bandOrder` 다. 자막 장면(`caption.*`)의 기본은 아래 → 위, 나머지 글자 장면은 위 → 아래다(2026-12-07).
  - 시간이 겹치는 글자 상자는 층(front, behind)과 관계없이 서로 장애물이다. 자막을 먼저 놓고 나머지는 `items` 순서로 놓는다.
  - 배치된 상자 사이 최소 간격은 1080 기준 24px 이다.
  - 피할 영역은 얼굴 검출 상자가 아니라 **머리 상자**다. 머리 상자는 얼굴 상자를 위로 얼굴 높이의 60%, 좌우로 얼굴 너비의 20%씩 넓힌 것이다(2026-12-07 사용자 검토: 퀴즈 상자가 머리카락을 가림).
  - 글자 상자는 화면 가로 가운데에 놓는다. 좌우 여백은 같게 하고, 인스타 오른쪽 버튼 영역(12%)만큼 왼쪽 여백도 같이 둔다(2026-12-07 사용자 요청: 자막과 표시 문구를 가운데로).
  - 얼굴 여유 8% 는 얼굴 상자 너비·높이 각각의 8% 를 양쪽에 더한다.

### AD-52 — 사람 뒤 글자는 70% 이상 보여야 한다 (2026-12-07 사용자 결정)
- **Binds:** E3, E4
- **Prevents:** 머리가 글자 대부분을 가려 제목을 읽을 수 없는 문제.
- **Rule:**
  - 자리 계산기는 `behind` 층 글자 장면의 후보 자리마다 항목 구간의 `mask.mkv` 를 표본 추출(초당 5프레임)해, 글자 영역 중 사람 마스크에 가려지지 않는 비율의 최솟값을 구한다.
  - 보이는 비율은 글자 알파 픽셀(알파 > 0.5) 가운데 마스크에 가려지지 않는 비율이다.
  - 자리 계산기는 그 값이 0.7 이상인 후보 중 가장 큰 자리를 고른다. 후보는 화면 위쪽 띠, 머리 양옆, 어깨 위다.
  - 0.7 이상인 후보가 없으면 그 항목을 `front` 층으로 옮기고 "사람 뒤 글자를 둘 자리가 없어 앞에 표시했어요" 경고를 남긴다.

### `expr.compare` 표기 (2026-12-07 사용자 요청)
- 맞는 표현과 틀린 표현을 색·글꼴·아이콘·움직임·소리로 동시에 구분한다.
  - 맞음: 초록(#22C55E) 원 안 체크 아이콘(SVG), 굵은 글씨, 글자색 흰색. 체크가 그려지며 살짝 커졌다 돌아오는 등장, 효과음 `correct`.
  - 틀림: 빨강(#EF4444) X 아이콘(SVG), 보통 굵기, 글자색 흐리게(투명도 70%)와 가운데 취소선. 취소선이 그어지며 좌우로 짧게 흔들리는 등장, 효과음 `wrong`.
  - 순서: 틀린 표현 먼저, 0.6초 뒤 맞는 표현(옵션 `order`: `wrongFirst` 기본, `rightFirst`).
- 색은 룩과 관계없이 고정한다(의미 색). 대비 시험은 네 룩 모두에서 통과해야 한다.

### 룩 이름 정리 (2026-12-07)
- 룩 `mono` 의 화면 표시 이름은 "화이트"로 한다. 영상을 흑백으로 바꾸는 것은 색 보정 장면 `grade.mono`("흑백")다. 계획의 id 는 `mono` 그대로 둔다.

## 기술 스택과 자원

**글꼴** (2026-12-06 사용자가 아래 조합을 확정. 모두 OFL. 공식 라이선스 파일로 다시 확인하는 일은 E4-S1 첫 단계)

| 글꼴 | 쓰임 | 굵기 | 확인 상태 |
|---|---|---|---|
| Pretendard | 자막·본문(기본) | Regular, SemiBold, Bold, ExtraBold | 공식 저장소 OFL 확인 |
| Black Han Sans | 굵은 제목 | Regular 1종 | Google Fonts OFL.txt 확인 |
| LINE Seed Sans KR | 친근한 굵은 글씨 | Regular, Bold (공식 ZIP 에 ExtraBold 없음) | 공식 페이지 OFL 1.1 확인. 별도 라이선스 파일이 없어 공식 페이지·글꼴 내부 저작권 표기와 OFL 전문을 함께 둠 |
| SUIT | 본문 대안 | Regular, Bold | 공식 저장소 OFL 1.1 확인 |
| ~~여기어때 잘난체~~ | 제외 | - | 공식 가이드가 OFL 이 아닌 별도 라이선스라 제외(2026-12-06) |

- Cafe24 글꼴, Gmarket Sans, 나눔, Paperlogy 는 공식 라이선스 파일을 읽기 전까지 넣지 않는다.
- Noto Serif KR(명조)은 OFL 파일 확인 후 2차로 미룬다.

**효과음:** Kenney.nl 오디오 묶음(CC0)과 Freesound CC0 를 고르고, 부족한 짧은 소리(팝, 딩, 클릭)는 직접 합성한다. 1차 소리는 약 12개다. 목록: whoosh-soft, whoosh-fast, pop, ding, click, tick, swipe, riser-short, impact-soft, correct, wrong, sparkle.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 계획 v1 보강: 최상위 `theme`, `sfx`(전체 켜기/끄기)를 추가한다. 장면 매니페스트에 `sfx`, `sample`, `kind: "grade"` 를 추가한다(`scene.schema.json`).
- E3 렌더 그래프에 효과음 섞기(AD-47)와 색 보정(AD-48) 단계를 더한다. E3 AD-38~AD-42 와 충돌하지 않는다.
- arch-spine Q-5(한글 글꼴)를 AD-50 과 글꼴 표로 닫는다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E4-S1 | **글꼴과 룩:** 글꼴 라이선스 원본 확인과 넣기(AD-50), `_kit/theme`, 룩 프리셋 4개, 계획 `theme`, 인스타 가림 영역 확인(AD-45) | 4개 룩으로 같은 계획을 렌더한 비교 그림. OFL 파일 동봉 확인 |
| E4-S2 | **장면 도구 모음:** `_kit` 모듈, `caption.basic` 을 `_kit` 로 옮기기, 장면 작성 안내서 `packages/scenes/README.md` | 기존 결정성 시험 통과, 자막 결과 변화 없음 |
| E4-S3 | **효과음 체계:** `packages/sounds`, `sources.json` 검사, 매니페스트 `sfx`, 렌더 소리 섞기(AD-47) | 효과음 시각 정확도(±1프레임), 말소리 크기 유지 측정 |
| E4-S4 | **색 보정과 카메라 추가:** `grade` 종류(AD-48), `grade.*` 3개, `camera.punch-in`, `camera.shake` | 필터 검사, 색 변화 픽셀 검사 |
| E4-S5 | **자막·제목 장면:** `caption.box`, `caption.pop`, `caption.dual`, `title.hook`, `title.pill`, `title.behind` | 결정성, 가림 영역, 얼굴 피하기 시험 |
| E4-S6 | **표현·강조·권유 장면:** `expr.*` 4개, `fx.counter`, `fx.highlight`, `cta.*` 2개 | 결정성, 글자 맞춤(긴 문장) 시험 |
| E4-S7 | **전체 화면 장면과 미리보기 그림:** `full.title-card`, `full.chat`, 장면 미리보기 생성(AD-49) | `catalog.json` 에 모든 장면의 그림 |
| E4-S8 | **장면 모아보기와 사용자 검토:** 모든 장면을 촬영본 위에 한 번씩 올린 모아보기 영상 렌더 | 사용자가 보고 장면별 의견을 줌 |

**미룬 것**
- 카드뉴스 장면: E5
- 장면 고르기 화면: E7
- 장면을 고르는 AI 규칙: E6. 매니페스트의 `uses` 와 `textSlots` 를 쓴다.
- 2차 장면(차트, 화면 시연, 폰 화면 등): 1차 검토 뒤에 정한다.

## 남은 질문

- **Q-E4-2 — 인스타 가림 영역:** 공식 좌표를 찾지 못해 설계 비율을 그대로 썼다(E4-S1). 실제 업로드 화면으로 사용자가 한 번 확인한다.

## 개정 2026-12-07 — 릴리컷 효과 옮기기(UP-6)

기준: [효과 대응표](../upgrade-plan-reelycut/effects-map.md) 결정 Q5·Q6·Q10·Q14. E3 개정(AD-39 K5, AD-40 머리 모드, AD-53 정지 화면)과 함께 읽는다.

### AD-46 개정 — 릴리컷 효과음은 권리자 허락 자원으로 넣는다
- CC0·자체 제작에 더해, 릴리컷 0.2.7 의 효과음 50개(`packages/scenes/_sfx/reelycut/`)를 쓴다(INV-5, 2026-12-07 사용자 확인). 파일별 출처와 SHA-256 은 `_sfx/reelycut/sources.json` 에 있다.

### AD-47 개정 — 매니페스트는 릴리컷 효과음 표를 이름으로 가리킨다 (Q5)
- 릴리컷 효과를 옮긴 장면은 `sfx: { "reelycut": "<효과 이름>" }` 을 쓴다. 효과 이름은 `_sfx/cues.json` 의 `presets[].effect` 다(예: `comment-box`).
- 신호 시각·소리·크기는 `_sfx/reelycut-cues.mjs` 가 장면 옵션과 길이로 계산한다. 장면 매니페스트에 시각을 다시 적지 않는다.
- 기존 고정 목록 `sfx: [{ id, at, when }]` 은 그대로 쓸 수 있다. 둘 다 있으면 고정 목록을 뒤에 더한다.
- 프리셋이 효과 이름을 바꾸면 `presets[].sfx` 로 덮어쓴다.

### AD-48 개정 — 색 보정은 시간과 영역을 가질 수 있다 (K6)
- `filters(params)` 는 필터 목록에 더해 `{ fadeIn?, fadeOut?, keys?, region? }` 를 돌려줄 수 있다.
  - `fadeIn`/`fadeOut`(초): 원본과 보정 결과를 시간에 따라 섞는다(ffmpeg `blend`/`overlay` 알파, sendcmd).
  - `keys`: 필터 값의 시간 키프레임(예: 채도 0→1). 카메라와 같은 보간기를 쓴다.
  - `region`: 보정을 적용할 영역. `{ type: "wipe", angle, from, to }`(R10 전후 슬라이더처럼 경계가 지나감) 또는 `{ type: "rect", x, y, w, h }`.
- LGPL 빌드 필터만 쓴다는 규칙과 빌드 검사는 그대로다. 대응표가 확인한 필터: `rgbashift`, `noise`, `dblur`, `curves`, `vignette`, `lutrgb`, `colorchannelmixer`, `eq`, `hue`, `gblur`, `blend`.
- 색 보정은 카메라 변환 전에 적용한다는 순서도 그대로다.

### AD-54 — 릴리컷 번호는 `legacyId` 와 `presets[].legacyId` 로 찾는다 (Q6, 새 규칙)
- **Rule:**
  - 장면 하나가 릴리컷 효과 하나면 매니페스트 `legacyId: "R05"` 를 쓴다. 여러 효과를 프리셋으로 품으면 `presets: [{ id, legacyId, options, sfx? }]` 를 쓴다.
  - 찾기: `R05`, `r5`, `R5` 는 효과만 찾는다. `M05` 는 모션만 찾는다. 숫자만(`5`, `05`) 넣으면 모션과 효과를 두 묶음으로 함께 보여 준다.
  - 빌드는 R01~R119 중 대응표에서 "보류"가 아닌 번호가 모두 정확히 한 번 있는지 검사한다(UP-6-S 완료 기준).

### AD-55 — 이모지는 장면에 든 SVG 로만 그린다 (Q10, 새 규칙)
- 컬러 이모지 글꼴을 넣지 않는다. 효과가 쓰는 이모지는 `_kit/emoji/<코드포인트>.svg` 로 직접 그리고, 글자 칸의 이모지는 이 목록 안에서만 허용한다. 목록 밖 이모지는 검증 경고로 알린다.

### 고지 (Q14)
- 고지 화면에 claude-video-effects(MIT, Vibha Ramprakash) 고지를 넣는다. 전문은 릴리컷 `scripts/LICENSE-rx_engine.txt` 에서 가져온다.

**형식 확정 (2026-12-07, UP-6-0 작업자 질문에 답함)**
- AD-47: `sfx: { reelycut: "<효과 이름>", fixed?: [{ id, at, when }] }`. 기존 배열 형식 `sfx: [...]` 도 계속 받는다.
- AD-48: `{ filters, fadeIn?, fadeOut?, keys?: [{ t, filter, values }], region? }`.
  - `filter` 는 `filters` 의 0부터 시작하는 번호, `values` 는 `{ 속성명: 숫자 }` 다.
  - `t` 는 항목 시작 기준 초다.
  - `region` 좌표는 0~1 이다. 닦아내기 진행값도 0~1 이고, `keys` 로 시간에 따라 바꿀 수 있다.
