# 이름으로 고르는 3D 세트

목표: AI는 좌표나 코드를 쓰지 않고 `items[].params`만 작성함. `three.alien-seoul`은 기존 63초 회귀 견본으로 유지함.

| 세트 | 장소 | 선택 가능한 소품 `props` |
|---|---|---|
| `three.gwanghwamun` | 광화문광장 | `ufo`, `beam`, `crowd`, `emptied`, `grass`, `dot-sky`, `phone` |
| `three.sejongdaero` | 세종대로 | `ufo`, `beam`, `crowd`, `emptied` |
| `three.underground-store` | 지하 편의점 | `bottle`, `emptied` |
| `three.office` | 12층 사무실 | `ufo`, `radio` |
| `three.cheonggyecheon` | 청계천 | `ufo`, `pot`, `grass` |
| `three.subway` | 지하철 2호선 안 | `crowd`, `emptied` |

- `shots`는 필수. `[{name, start, end}]`를 항목 안의 초 단위로 시간순 배치함. 이름은 `arrive`, `look-up`, `walk`, `hands`, `reversal` 중 선택함. 구간은 겹칠 수 없고 `end > start`여야 함. 빈 구간은 직전 경로의 끝 화면, 첫 구간 전은 첫 화면 유지함.
- 각 `shots.json`의 `from`, `to`, `targetFrom`, `targetTo`, `fov`는 제작자 전용 카메라 경로임. `start: 0`, `end: 1`은 정규화된 경로 길이이며 실제 재생 길이는 `params.shots`가 정함.
- `props` 생략 시 소품은 숨김. 편의점 상품은 기본 표시하며 `emptied`로 비움. 사람도 `emptied`가 `crowd`보다 우선함. `hands`와 `walk`는 손 표시, 휴대폰·냄비는 해당 경로에서 소품을 선택했을 때 표시함.
- `time`은 `day`(기본), `dusk`, `night` 중 선택함. 작은 화면에서도 보이도록 밤의 밝기를 확보함.
- 숫자판 `counter: {label, unit, values: [[전체 영상 초, 값], ...]}`는 직선 보간함. 0과 음수도 허용함. 표의 시각은 0 이상이고 중복 없이 증가해야 함. 첫 값 전과 마지막 값 후에는 끝값을 유지함.
- `captions: [{t, text}]`, `center: [{t, text}]`도 **전체 영상 기준 초**임. 다음 문구까지 유지하고 `text: ""`로 비움. `\n`으로 두 줄 표시함. 제목은 `center`의 0초에 넣음. HTML은 실행하지 않음.
- 여러 항목에 같은 `counter`, `captions`, `center` 표를 복사함. 실행기가 `ctx.start + seek(t)`로 읽으므로 세트가 바뀌어도 숫자와 문구가 이어짐. 숨길 요소는 생략함.

```json
{
  "shots": [{"name":"walk","start":0,"end":10}],
  "props": ["crowd"], "time": "day",
  "counter": {"label":"남은 시간 (가정)","unit":"초","values":[[0,20],[20,0]]},
  "captions": [{"t":0,"text":"거리를 걷습니다."},{"t":10,"text":"열차에 오릅니다."}],
  "center": [{"t":0,"text":"만약 모두 사라진다면?"},{"t":2.7,"text":""}]
}
```

위 표를 `start:0,end:10`인 거리 항목과 `start:10,end:20`인 지하철 항목에 함께 넣으면 경계의 숫자는 모두 10임. 각 세트의 `scene.json`에 옵션 검사 규칙과 10초 견본을 포함함.

공용 부품: `_kit/builders.mjs`(사람·손·재질·간판·건물·풀·비행체·빛), `dot-sky.mjs`(하늘 점 그림), `hud.mjs`(숫자판·문구), `location.mjs`(카메라·시간표·조명·정리). `shots.json`은 빌드에서 `shots.mjs`로 바꾸며 장면은 JSON을 직접 불러오지 않음.

미결: Electron 외부 실행으로 세트별 1초 모아보기와 두 번 렌더한 픽셀 해시 확인 필요함. E10-S3의 이야기 생성·사실 숫자 출처 검사는 범위 밖임.
