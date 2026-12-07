# 장면 작성 안내

장면은 `분류/이름/` 폴더에 둔다. `scene.json`의 `id`는 `분류.이름`으로 쓰고, 소유한 원본에는 `license: "own"`을 기록한다. 외부 자원은 배포 가능한 라이선스와 출처를 확인한다. 글꼴과 효과음은 검증된 공용 자원만 사용한다.

## 실행 규칙

- HTML 장면은 `scene.js`에서 `create(root, ctx)` 하나를 내보내고 `{ ready, seek(t), dispose? }`를 돌려준다. `ready`는 글꼴과 그림처럼 그리기에 필요한 자원이 준비되었을 때 완료된다.
- `seek(t)`의 초 단위 시각은 장면 시작 기준이다. 같은 계획과 시각은 호출 순서와 관계없이 같은 픽셀을 그려야 한다. 카메라 장면은 `camera.js`의 `keyframes(params, ctx)`를 쓴다. 색 보정 장면은 `grade.js`에서 `filters(params)`를 내보내고 매니페스트에 `filterNames`를 선언한다.
- 받아쓰기가 필요한 장면의 `ctx.transcript`는 항목 시작을 0초로 삼는 `words`와 `segments`를 제공한다. 세그먼트에 언어가 있으면 `language`에 남고, 장면 옵션의 구조화된 텍스트는 `meanings[].text`처럼 `textSlots`에 표시한다.
- 글자 장면의 매니페스트에 1080×1920 기준 희망 높이와 최소 배율을 적는다. 합성기가 정한 `ctx.layout` 상자 안에서 공용 패널을 그린다. 계획에 `params.position`을 `top` 또는 `bottom`으로 지정할 수 있다.
- 날짜·경과 시간, `Math.random()`, 타이머, `requestAnimationFrame`, CSS 애니메이션·트랜지션, 네트워크 호출을 사용하지 않는다. 장면 안의 자원은 `ctx.assetUrl()`로 읽는다.

## 공용 도구와 룩

- 소스는 `../../_kit/`를 상대 경로로 가져온다. 빌드된 장면에는 `./_kit/`가 동봉된다.
- `ease.mjs`, `rng.mjs`, `timeline.mjs`는 감속, 고정 시드 난수, 등장·유지·퇴장 계산을 제공한다. `text-fit.mjs`는 로컬 캔버스로 글자 크기를 재고 한국어 어절과 영어 단어를 유지하며 줄을 나눈다.
- `captions.mjs`로 자막 묶음, 문장부호 정리, 강조를 계산하고 `safe-area.mjs`로 얼굴과 릴스 UI를 피한다. 앞 층의 글자는 위 8%, 아래 20%, 오른쪽 12%를 비운다.
- 장면 소스와 매니페스트에는 한글, 기본 라틴 문자, 숫자와 일반 문장부호를 쓴다. 다른 기호는 SVG 경로로 그린다. 빌드가 문자 범위와 동봉 대체 글꼴의 지원 여부를 검사한다.
- CSS에서 `--sc-font-body`, `--sc-font-display`, `--sc-text`(상자 위), `--sc-text-on-video`(영상 위), `--sc-accent`, `--sc-surface`, `--sc-surface-opacity`, `--sc-stroke`, `--sc-radius`를 쓴다. 명시한 장면 옵션이 룩보다 우선한다.

## 견본 계획

각 `scene.json`의 `sample`은 해당 장면을 그리는 계획이다. `sampleAt`에 그릴 만한 대표 시각을 초 단위로 적는다. 카탈로그 빌드가 두 값을 검사한다. 저작권을 직접 보유한 장면은 `license`에 `own`을 쓴다.

```json
{
  "schemaVersion": 1,
  "kind": "reel",
  "output": { "width": 1080, "height": 1920 },
  "source": { "kind": "analysis", "path": "cut.mp4", "durationSec": 3 },
  "seed": 7,
  "theme": { "preset": "friendly" },
  "items": [
    { "id": "title", "sceneId": "fx.title-basic", "start": 0, "end": 2, "params": { "text": "표현 한 걸음" } }
  ]
}
```

장면에서 효과음을 직접 재생하지 않는다. 매니페스트의 `sfx` 신호로 시작·종료 또는 장면 시작 기준 초를 지정하면 렌더가 소리를 합성한다. 새 장면은 `pnpm --filter @short-cut/scenes test`로 매니페스트와 금지 API를 검사한다. `pnpm test`는 Electron에서 같은 시각을 다시 그려 픽셀을 비교한다.

루트의 `pnpm build`는 같은 렌더 워커로 합성 배경 위에 견본을 그려 `dist/_previews/`에 540px PNG와 1초 WebP를 만든다. 카탈로그의 `preview.still`과 `preview.motion`은 카탈로그 파일 기준의 상대 경로다. 모델과 사용자 영상은 필요 없다.

## 릴리컷 효과 공용 인터페이스

### K4 · 정지 화면

매니페스트에 `needs: ["stills"]`를 선언한다. 매니페스트의 기본 `stills`를 계획 항목의 `stills`로 바꿀 수 있다. `{ at: "start" }`는 항목 첫 프레임을 고른다. `"end"`는 항목 끝이고 숫자는 항목 시작부터 지난 초다. `{ at: 0.5, count: 3, spread: 1 }`은 0.5초부터 1.5초까지 고르게 세 장을 뽑는다. `{ count: 10 }`은 영상 전체를 고르게 나눈다. `crop: "face"`는 해당 시각의 추적 상자로 자른다.

`ctx.stills`는 요청 순서의 그림 주소 배열이다. 이미지 준비는 `ready`에서 기다린다. 동봉 사진은 영상 없이 만들거나 3초 미만에서 전체 영상 사진 묶음을 요청하거나 추출할 수 없는 경우에 쓰인다. `options.properties.images`에 문자열 옵션을 선언하면 앱에서 사진 폴더를 고를 수 있다. 고른 사진은 파일명 순서로 사용한다.

### K5 · 카메라와 머리 뒤 가림

`keyframes(params, ctx)`는 항목 시작 기준 `{ t, scale, cx, cy, rotate, fill?, blurX? }`를 돌려준다. `cx`, `cy`는 영상에 대한 정규화 좌표이며 화면 밖 값도 허용한다. 최소 배율은 0.5다. `fill`은 `"blur"`, `"color:#RRGGBB"`, `"none"` 중 하나다. `blurX`는 0~1 가로 흐림 세기다. 채움은 키프레임 사이에 유지되고 다른 수치는 선형 보간된다. 빠른 카메라는 `uses`에 `hook`이 있고 항목 길이가 2초 이하일 때만 `speed: "fast"`를 쓴다. `ctx.speed`로 선택된 모드를 확인한다.

매니페스트의 `layerHint: "behind"`에 `behindMask: "head"`를 함께 선언하면 머리 상자와 사람 윤곽이 겹치는 곳만 가려진다. 계획 항목에서 `"person"`으로 바꿀 수 있다.

### K6 · 색 보정

기존 고정 목록 `[{ name, args }]`과 `{ filters: [{ name, args }], fadeIn?, fadeOut?, keys?, region? }`를 받는다. `fadeIn`과 `fadeOut`은 초 단위다. `keys: [{ t, filter: 0, values: { s: 0.5 } }]`에서 `t`는 항목 시작부터 지난 초이고 `filter`는 목록의 0부터 시작하는 번호다. 키로 지정하는 값은 FFmpeg에서 실행 중 바꿀 수 있는 숫자 속성이어야 한다.

`region: { type: "rect", x, y, w, h }`의 좌표와 크기는 0~1이다. `{ type: "wipe", angle, from, to }`의 각도는 도 단위이며 0도에서는 왼쪽부터 오른쪽으로 진행한다. 진행값 `from`과 `to` 사이에 `{ t, filter: "region", values: { progress: 0.5 } }`를 넣어 움직임을 조절한다. 색 보정은 카메라 움직임보다 먼저 적용한다.

### 효과음과 번호

`sfx: { reelycut: "<효과 이름>", fixed?: [...] }`에서 효과 이름은 `_sfx/cues.json`의 `presets[].effect`다. 기존 고정 목록도 쓸 수 있다. 프리셋의 효과 이름이 있으면 우선 적용하고 고정 목록은 그 뒤에 붙인다.

장면에 `legacyId: "R09"`를 붙이거나, 장면 하나에 효과가 여럿이면 `presets: [{ id, legacyId, options, sfx? }]`로 선언한다. 계획 항목의 `presetId`는 이 `id`를 받는다. `defaultDuration: "end"`는 말하는 영상의 끝까지이며 영상 없이 만들기에서는 최대 3초다. 앱과 MCP `scenes_list`의 `query`는 `R5`와 `M05`를 구분한다. `5`는 두 묶음을 모두 찾는다.

### 장면 도우미

- `_kit/numbers.mjs`의 `countUp(from, to, progress)`는 목표 숫자의 천 단위 구분, 축약 단위와 백분율을 유지한다.
- `_kit/ui.mjs`는 `statusBar(time)`, `card()`, `button(label)`, `cursorTap()`을 제공한다. 커서는 `{ node, seek(progress) }`를 돌려준다.
- `_kit/emoji/index.mjs`의 `emojiUrl(glyph)`와 `appendEmojiText(node, text)`는 동봉 SVG를 쓴다. 목록 밖 이모지는 계획 검사에 경고가 남는다.
- `_kit/face-anchor.mjs`의 `headBox(face)`는 얼굴에서 머리 여백을 구한다. `placeByFace(face, { width, height, side?, gap?, overlap? })`는 AD-45 영역 안의 정규화 좌표와 크기를 돌려준다.
