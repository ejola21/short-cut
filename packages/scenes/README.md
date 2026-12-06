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
