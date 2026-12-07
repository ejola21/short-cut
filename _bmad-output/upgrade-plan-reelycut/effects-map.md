---
title: 릴리컷 화면 효과 119종과 세트를 쇼트컷 장면에 옮기는 표 (UP-6)
status: decided
created: 2026-12-07
sources:
  - _bmad-output/upgrade-plan-reelycut/upgrade-plan-reelycut.md (UP-6)
  - _bmad-output/arch-epic-e4-scenes/arch-epic-e4-scenes.md (AD-43 ~ AD-52)
  - _bmad-output/arch-epic-e3-render/arch-epic-e3-render.md (AD-33 ~ AD-42)
  - packages/scenes/*/*/scene.json (기존 장면 25종, motion/m01~m100)
  - packages/scenes/_kit/ease.mjs, packages/scenes/test/camera.test.mjs
  - apps/desktop/src/main/engine/render/camera.ts, composite.ts
  - 릴리컷 0.2.7 릴스효과_목록.md
  - 릴리컷 0.2.7 scripts/rx_presets.py (R01~R119, 세트 S1~S24)
  - 릴리컷 0.2.7 scripts/rx_engine.py, rx_effects2.py (효과 구현)
  - 릴리컷 0.2.7 scripts/rx_sfx.py (효과별 효과음)
  - UP-1c 작업 중 사본 packages/scenes/_sfx/ (워크트리 upgrade-looks, 2026-12-07 미커밋)
---

# 릴리컷 화면 효과 119종 옮기기 표

릴리컷의 화면 효과는 Python 과 OpenCV 로 영상 프레임을 직접 고쳐 그린다. 쇼트컷은 영상 화소를 장면에 넘기지 않는다. 쇼트컷이 쓰는 방법은 네 가지다.
- HTML 장면: 앞 층(`front`) 또는 사람 뒤 층(`behind`)에 그린다.
- 카메라 장면: 확대와 이동을 한다.
- 색 보정 장면: ffmpeg 필터를 쓴다.
- 모션 장면: 화면 전체를 덮는다.

그래서 코드를 복사하지 않고 효과마다 이 네 가지로 다시 만든다. 이 문서는 효과마다 무엇으로 다시 만들지 정하고, Codex 작업자 세 명이 나눠 맡을 묶음을 제안한다.

표의 판단은 릴리컷 코드(`rx_presets.py` 의 R 표, `rx_engine.py`·`rx_effects2.py` 의 효과 함수, `rx_sfx.py` 의 효과음 신호)를 읽고 내렸다. 코드로 확인하지 못한 부분에는 "확인 필요"를 붙였다.

## 읽기 전에 알아 둘 사실 (코드로 확인)

- **장면은 영상 화소를 못 본다.**
  - overlay 장면은 `ctx.face(t)`, `ctx.transcript`, `ctx.layout`, `ctx.params` 만 받는다.
  - 멈춘 화면(R14, R62), 점으로 흩어지는 화면(R32), 터널(R20), 영상 썸네일 카드(R01 등)를 만들려면 엔진이 영상 정지 사진을 넘겨 줘야 한다. 이것이 아래 공통 부품 K4 다.
- **카메라는 확대만 된다.**
  - `camera.ts` 는 `scale` 을 1 이상으로 자르고, 잘라 낼 범위를 화면 안으로 묶는다.
  - 그래서 영상 축소(R16, R45), 아래로 밀기(R24, R30), 화면 밖에서 밀려 들어오기(R56)는 엔진을 고쳐야 한다(K5).
- **카메라 속도 제한이 있다.**
  - `_kit/ease.mjs` 는 확대 속도를 초당 0.15배로 제한한다. `camera.test.mjs` 는 모든 카메라가 시작과 끝에 원래 구도로 돌아오는지 검사한다.
  - 릴리컷 훅 효과는 0.18~0.6초 안에 1.3~1.45배로 확대하고 그대로 유지한다(R03, R05, R55, R57, R108). 이 제한을 어떻게 할지는 사용자가 정해야 한다(미결 Q1).
- **색 보정은 고정값이다.**
  - `grade` 장면은 고정 필터 목록 하나만 돌려준다. 서서히 들어오기, 시간에 따라 바뀌는 값, 화면 일부만 보정하기는 아직 못 한다(K6).
  - 우리 LGPL ffmpeg 빌드에는 다음 필터가 있다: `curves`, `colorchannelmixer`, `colortemperature`, `vignette`, `noise`, `gblur`, `dblur`, `rgbashift`, `chromashift`, `lutrgb`, `hue`, `geq`, `maskedmerge`.
  - `eq` 는 없다(GPL).
- **"뒤 층"의 범위가 다르다.**
  - 릴리컷의 `behind` 는 머리(얼굴 타원)만 가린다. 그래서 카드가 어깨와 몸 위에는 보인다.
  - 쇼트컷 AD-40 은 사람 전체 마스크로 가린다(미결 Q2).
- **방 바꾸기는 지금 구조로 된다.**
  - 사람 뒤 층에 불투명한 그림을 깔면 ffmpeg 가 `알파 × (1 − 마스크)` 로 합성한다. 그러면 방만 바뀌거나 어두워지고 사람은 그대로 남는다.
  - 이 방법이 쓰이는 효과: 스포트라이트(R07), 후광(R60), 라벤더 방(R25), 모눈 방(R26), 붉은 타임라인(R36), 기사 페이지(R39), LED 간판(R41).
- **효과음은 UP-1c 가 효과 키 기준으로 옮기고 있다.**
  - 워크트리 `upgrade-looks` 의 `packages/scenes/_sfx/cues.json` 과 `reelycut-cues.mjs` 가 `rx_sfx.py` 의 효과별 신호를 릴리컷 효과 키(`comment-box` 등)로 옮기는 중이다(미커밋).
  - 소리 id 는 `reelycut-pop`, `reelycut-slide` 처럼 쓴다. 아래 표의 효과음 칸은 이 id 에서 `reelycut-` 를 뺀 이름이다.
  - 새 장면은 이 표를 가리키기만 하고 다시 옮겨 적지 않는다(미결 Q5).
- **기본 그림은 효과마다 다르다.**
  - 사진 효과 중 B롤을 기본으로 쓰는 것은 R30, R77, R78, R82, R83, R114, R115 다. 원작은 `images=assets/b롤` 이다. 쇼트컷에서는 `full.broll-cover` 와 같은 `packages/scenes/_media/broll/`(001, 014, 027, 041, 058)을 쓴다.
  - "내 릴스"를 쓰는 효과(R01, R04, R26, R28, R31, R38, R45, R51)는 원작에서 사용자 영상의 10개 지점을 캡처해 색을 바꾼 그림을 쓴다. 쇼트컷은 K4 로 같은 동작을 한다.
- **글꼴은 바꿔 쓴다.** 원작 글꼴 중 Jalnan(`bold`), Giants(`title`), ONE Mobile POP(`pop`)은 라이선스를 확인하기 전이다. 그동안 Black Han Sans·Pretendard Black 으로 바꾼다. Giants 는 기울임과 함께 바꾼다.
- **세트는 24개다.** 릴리컷 목록 문서에는 세트 S1~S12 만 있다. 코드(`rx_presets.SETS`)에는 S1~S24 가 있다.

## 1. 요약

| 분류 | 개수 | 뜻 |
|---|---:|---|
| 그대로 | 0 | 기존 장면에 `legacyId` 와 옵션 값만 넣으면 되는 효과는 없다. 기존 장면은 판 하나에 등장 하나인 단순한 모양이라, 겹치는 효과도 옵션을 더해야 원작처럼 보인다. |
| 옵션 추가 | 17 | 기존 장면에 옵션이나 모양(`look`)을 더한다. R05, R06, R12, R13, R27, R42, R46, R49, R55, R65, R66, R69, R72, R76, R110, R111, R112 |
| 새 장면 | 95 | 새 장면 id 84개로 만든다. 여러 효과가 한 장면의 프리셋을 함께 쓴다. 예: `fx.spotlight` = R07·R52·R60 |
| 모션 대체 | 3 | R40 → `motion.m23`, R91 → `motion.m21`, R101 → `motion.m29`. 내용이 같고 세트에 쓰이지 않는다. 사람이 가려지는 전체 화면이라도 괜찮은지 확인해야 한다(Q11). |
| 보류 | 4 | 아래 표 참고 |

**보류한 효과**

| 효과 | 보류 이유 |
|---|---|
| R35 유리 위젯 | 원작 엔진의 "편집: 클로드" 문구와 고정 내용이 박혀 있다. 옵션도 없어서 배포형 문구로 쓸 수 없다. |
| R116 3단 스택 | 영상을 세 번 복제해 쌓아야 한다. 합성 그래프에 분기가 필요하다. |
| R117, R118 2인 자막 | 쇼트컷 추적은 얼굴을 1개만 찾는다. 얼굴 2개 추적이 필요하다. |

**묶음별 개수:** 글자 39, UI 29, 카드(소품) 19, 카메라 13, 그래프 11, 색감 8.

**난이도:** 하 55, 중 49, 상 15.

**새 장면 id 84개의 분류:**

| 분류 | 개수 |
|---|---:|
| `title.*` | 19 |
| `ui.*` | 20 |
| `prop.*` | 17 |
| `fx.*` | 14 |
| `grade.*` | 8 |
| `chart.*` | 5 |
| `camera.*` | 1 |

`prop`, `ui`, `chart` 는 새 분류 폴더다. 스키마의 `category` 는 형식 검사만 하므로 바로 쓸 수 있다.

**쇼트컷 분류 대응:**

| 릴리컷 `uses` | 쇼트컷 `uses` |
|---|---|
| hook | `hook` |
| why | `body` |
| proof | `proof` |
| how | `body` |
| cta | `cta` |
| any | `any` |

원작 기본 길이는 `defaultDuration` 으로 옮긴다. 원작 길이 0 은 "영상 끝까지"라는 뜻이다(Q15).

## 2. 효과 표

다음 표에서 쓰는 약속이다.
- "함께:" 는 이 효과를 고르면 같이 넣는 다른 장면이다(K2).
- "preset" 은 한 장면 안의 프리셋 이름이다. 그 프리셋에 `legacyId` 를 단다(K1).
- 작업 칸은 4절의 묶음(A·B·C)이다.

| R | 릴리컷 이름 | 무엇이 보이는지 | 릴리컷 옵션·기본 그림 | 효과음(`reelycut-*`) | 쇼트컷 대응 | 분류 | 묶음 | 난이도 | 작업 | 메모 |
|---|---|---|---|---|---|---|---|---|---|---|
| R01 | 쌓이는 릴스 | 머리 뒤로 릴스 카드가 0.22초마다 한 장씩 쌓인다(머리 양옆·어깨 위) | images 없음 → 내 영상에서 뽑은 장면 10장(색 변형) | - | `prop.card-pile` (preset pile) | 새 장면 | 카드 | 중 | C | 뒤 층. 기본 그림은 K4(내 영상 장면 사진), 없으면 `_media/photos` |
| R02 | 번호 타일 | 번호 붙은 타일(01, 02…)이 머리 위로 두 줄 부채꼴로 펼쳐진다 | text=폰트\|시트\|질감\|가이드 | - | `prop.tile-arc` | 새 장면 | 카드 | 중 | C | 뒤 층(머리 뒤) |
| R03 | 얼굴 추적 | 꺾쇠 네 개가 얼굴에 붙고 화면이 1.35배로 얼굴을 따라간다, 아래에 작은 태그 | text=추적 중 | double-tick, notification | `fx.face-lock` + 함께: `camera.follow-face`(scale 1.35) | 새 장면 | 카메라 | 중 | A | 꺾쇠는 `ctx.face(t)` 로 따라간다. 확대 속도는 미결 Q1 |
| R04 | 머리 주위 회전 | 내 릴스 6장이 머리 주위를 돈다(앞쪽은 사람 앞, 뒤쪽은 머리 뒤) | images 없음 → 내 영상 장면 | - | `prop.orbit` (앞·뒤 두 항목) | 새 장면 | 카드 | 상 | C | 한 효과가 앞·뒤 층을 오가므로 K2(앞뒤 나눔) 필요 |
| R05 | 빠른 줌인 | 말하는 순간 0.18초 만에 얼굴로 1.45배 밀어 들어가 유지 | zoom=1.45, speed=0.18 | finger-snap | `camera.punch-in` | 옵션 추가 | 카메라 | 하 | A | 옵션: 얼굴 중심(`focus: face`), 유지(`hold`). 쇼트컷 확대 속도 제한(초당 0.15배)과 충돌 → 미결 Q1 |
| R06 | 뒤에 큰 글자 | 화면 폭 94% 큰 단어가 위에서 떨어져 머리 뒤에 걸린다 | text=무료배포 | impact | `title.behind` | 옵션 추가 | 글자 | 하 | B | 옵션: 등장 `enter: drop`(되튐 0.42초), 머리 위 자리 |
| R07 | 스포트라이트 | 방이 어두워지고 나에게만 빛 웅덩이, 머리 뒤에 빛나는 명조 단어, 1.1배 천천히 확대 | text=무료 | impact | `fx.spotlight` (preset spot) + 함께: `camera.zoom-in` | 새 장면 | 카메라 | 중 | A | 뒤 층의 어두운 막(알파×(1−마스크))으로 방만 어둡게 한다 |
| R08 | 영수증 | 받는 법이 영수증처럼 머리 위 벽에 한 줄씩 인쇄돼 내려온다 | text=주문 #1021\|팔로우 1\|…\|합계: 0원 | - | `title.receipt` | 새 장면 | 글자 | 중 | B | 뒤 층 |
| R09 | 무디 색보정 | 어둡고 채도 낮은 영화 색감(어두운 곳 청록, 밝은 곳 주황) + 비네트, 0.35초에 걸쳐 들어옴 | grade=moody | - | `grade.moody` | 새 장면 | 색감 | 하 | A | ffmpeg `curves`·`colorchannelmixer`·`vignette`(LGPL 빌드에 있음). 서서히 들어오기는 K6 |
| R10 | 전후 슬라이더 | 비스듬한 경계선이 화면을 가로질러 왼쪽 '전'(흐림)·오른쪽 '후'(pop 보정) | grade=pop | - | `grade.wipe` + 함께: `fx.wipe-handle`(손잡이·전/후 라벨) | 새 장면 | 색감 | 상 | A | K6(영역 닦아내기) 필요. 경계선 기울기는 근사(수직) 가능 — 확인 필요 |
| R11 | 할 일 카드 | 머리 옆 체크리스트 카드가 말하는 순서대로 체크된다 | title=받는 법 · text=팔로우\|댓글에 '폰트'\|DM 확인 | - | `ui.checklist` (preset card) | 새 장면 | UI | 중 | C | 카드는 머리 뒤 층. 쪽(왼/오)은 시작 때 얼굴 반대편으로 고정 |
| R12 | 댓글창 | 인스타 댓글창이 열리고 키워드가 한 글자씩 입력·게시, 하트, 내 답글+링크 칩 | text=폰트 (handle, reply, chip) | slide, tick×글자 수, droplet, pop, chime-up | `cta.comment` | 옵션 추가 | UI | 중 | C | 옵션 `look: sheet`(인스타 댓글창). 지금 장면은 상자 하나라 사실상 새 화면 — 배포형 핵심이라 우선 |
| R13 | 팔로우 카드 | 얼굴 칩·이름·@핸들 흰 카드, 커서가 팔로우를 눌러 '팔로잉 ✓' | name=내 계정 · handle=@my.account | appear, click, shutter | `cta.follow` | 옵션 추가 | UI | 중 | C | 옵션 `look: card`. 얼굴 칩은 영상에서 눈 뜬 장면을 잘라 씀 → K4 |
| R14 | 정지+화살표 | 화면이 멈추고 살짝 확대, 손그림 화살표가 그려지며 가리킨다 | text=여기 | - | `fx.freeze` (preset arrow) | 새 장면 | 글자 | 중 | A | 멈춘 화면은 K4(시작 시각 정지 사진)를 앞 층 전체에 깔아 만든다. 소리는 계속 |
| R15 | 삭제 글리치 | '삭제하는 중...' 진행 막대, 화면 줄이 밀리고 색이 갈라지다 끝에 모자이크로 깨짐 | text=유료 앱 삭제 중... | - | `ui.delete-glitch` + 함께: `grade.rgb-split` | 새 장면 | UI | 상 | A | 줄 밀림·모자이크는 영상 화소가 필요 → K4 정지 사진으로 근사. 근사 정도 확인 필요 |
| R16 | 릴스 카드 | 내 영상이 0.8배로 줄어 릴스 카드 안에 들어가고 바깥은 흐린 배경, 오른쪽 아이콘·핸들 | text=@내계정 | - | `ui.reel-frame` | 새 장면 | UI | 상 | A | 영상 축소 → K5(카메라 축소·채우기) 필요 |
| R17 | 단축키 비 | 키보드 키캡이 머리 뒤로 비처럼 떨어진다 | text=cmd\|C\|V\|Z\|esc\|tab\|shift\|enter | - | `prop.key-rain` | 새 장면 | 카드 | 하 | C | 뒤 층. 떨어지는 위치는 `_kit/rng` seed |
| R18 | 빨간 도장 | 큰 빨간 도장이 쾅 찍히며 화면이 한 번 흔들린다 | text=유료 아님 | - | `fx.stamp` + 함께: `camera.shake` | 새 장면 | 글자 | 하 | B |  |
| R19 | 3-2-1 플립 | 머리 위 플립 시계가 3, 2, 1 로 넘어간다 | from=3 | - | `title.flip-countdown` | 새 장면 | 글자 | 중 | B | 뒤 층. 모션 M61(남은 날짜 뒤집기)은 전체 화면이라 대체 불가 |
| R20 | 터널 | 사람은 그대로, 방이 뒤로 끝없이 빨려 들어가는 터널 | - | - | `fx.tunnel` | 새 장면 | 카메라 | 중 | A | 뒤 층에 K4 정지 사진(방)을 여러 겹 축소해 그린다. 말하는 영상의 방은 거의 멈춰 있어 근사 가능 — 확인 필요 |
| R21 | 잡지 표지 | pop 색감, 머리 뒤 큰 제호, 앞에 호수·세 줄 문구·바코드 | text=카드뉴스 · issue · lines=… | - | `title.magazine` (preset star) + 함께: `grade.vivid` | 새 장면 | 글자 | 상 | B | 제호는 뒤 층, 문구는 앞 층 → K2 |
| R22 | 낙서 | 마커 낙서(동그라미·화살표·별)가 주위에 스스로 그려진다 | text=여기! | - | `prop.scribble` | 새 장면 | 카드 | 중 | C | SVG 선 길이로 그리기. 모션 M67(손으로 친 주석)과 비슷하나 전체 화면 |
| R23 | 빨간 콜라주 | 나는 흑백, 방은 더 어둡게, 머리 뒤 빨간 큰 글자, 옆에 세 줄, 위에 REC 태그 | text=무료 · lines · tag | - | `title.collage` + 함께: `grade.mono` | 새 장면 | 글자 | 중 | B | 방 어둡게는 뒤 층 어두운 막. 앞·뒤 두 항목(K2) |
| R24 | 헤드라인 카드 | 헤드라인 카드가 위에서 내려오며 나를 아래쪽으로 민다({hl} 강조) | text=댓글 1,000개\|받은 방법 · hl=1,000개 | - | `title.headline-card` | 새 장면 | 글자 | 중 | A | 영상 아래로 밀기 → K5(이동) |
| R25 | 파스텔 글자+프로필 | 방이 라벤더 단색으로 바뀌고 큰 글자, 팔로우되는 프로필 카드 | text=무료 · name · handle · role | - | `title.pastel` + 함께: `cta.follow`(look card) | 새 장면 | 글자 | 중 | B | 방 바꾸기는 뒤 층 불투명 바탕(알파×(1−마스크)) |
| R26 | 체크 알약 | 모눈 종이 방, 뒤에 내 릴스가 꽂히고 파란 알약이 하나씩 눌린다 | text=폰트\|시트\|질감 · board · sub | - | `ui.check-pills` | 새 장면 | UI | 중 | C | 방 바꾸기(뒤 층) + 앞 알약. K4 장면 사진 |
| R27 | 헤드라인 박스 | 1.2배 줌인과 두 줄 헤드라인, 둘째 줄은 흰 상자 안 | text=댓글에 '폰트'\|DM으로 보내드려요 | - | `title.hook` + 함께: `camera.punch-in` | 옵션 추가 | 글자 | 하 | B | 옵션: `lines[]`, `boxLine: 2` |
| R28 | 프로필 벽 | 뒤 벽이 내 프로필 격자(릴스 썸네일)로 차고 저장 수가 올라간다 | name · label=저장 수 · sub | - | `ui.profile-wall` | 새 장면 | UI | 중 | C | 뒤 층. K4 장면 사진 |
| R29 | 티어 표 | S/A/B/C 티어 표가 내려오고 1등 항목이 S 칸으로 날아간다 | title · item · others | - | `ui.tier-list` | 새 장면 | UI | 중 | C | 뒤 층 |
| R30 | B롤 분할 | 나는 아래로 밀리고 위 절반에 B롤 사진과 가격표 스티커 | text=무료 · images=assets/b롤 | - | `prop.broll-split` (기본 그림 `_media/broll/001`) | 새 장면 | 카드 | 중 | A | 영상 아래로 밀기 → K5. 사진은 `full.broll-cover` 와 같은 `_media/broll` |
| R31 | 폰 부채 | 내 릴스가 손에 쥔 폰 화면처럼 부채꼴로 펼쳐지고 두 줄 문구 | text=템플릿 100개\|전부 무료 | - | `prop.phone-fan` | 새 장면 | 카드 | 중 | C | K4 장면 사진. 모션 M09(부채꼴 사진)는 전체 화면 |
| R32 | 점 등장 | 빛나는 점들이 모여 화면이 되고 탁 맞춰진다 | - | - | `fx.dot-reveal` | 새 장면 | 카메라 | 중 | A | 점 색은 K4 정지 사진에서 뽑는다. 앞 층 전체 |
| R33 | 헤드라인 벽 | 내 헤드라인 카드들이 머리 뒤에 쌓이고 합계 숫자가 앞에 뜬다 | text=댓글 1,027개::폰트 30종\|… · total · label | - | `title.headline-wall` | 새 장면 | 글자 | 중 | B | 앞·뒤 두 항목(K2) |
| R34 | 작업 체크리스트 | 턱 아래 작업 목록이 하나씩 돌다가 초록 체크, 따뜻한 색감 | text=템플릿 100개::캔바\|… · title | - | `ui.checklist` (preset tasks) + 함께: `grade.warm` | 새 장면 | UI | 중 | C | R11 과 한 장면, 모양 옵션으로 구분 |
| R35 | 유리 위젯 | 반투명 유리 위젯 8개(음악·달력·4K 링 등)와 '편집: 클로드' 알약이 머리 주위에 뜬다 | -(handle, pill, event, day) | - | - | 보류 | UI | 상 | - | 원작 엔진(Claude 영상 효과) 문구가 박혀 있고 내용이 배포형 문구와 무관. 유리 흐림도 근사만 가능 |
| R36 | 편집 타임라인 | 방이 어두운 붉은 영화 톤으로 바뀌고 편집 타임라인·REC 타임코드·빛나는 재생선 | -(sub, tc, song) | - | `ui.edit-timeline` | 새 장면 | UI | 중 | C | 방 바꾸기(뒤 층) + 앞 타임라인. 우선순위 낮음 |
| R37 | 유리 그래프 | 턱 아래 유리 카드, 선 그래프가 오르고 숫자가 0→12K 로 센다 | text=저장 수 · from=0 · to=12K | appear, bell | `chart.glass-graph` (preset card) | 새 장면 | 그래프 | 중 | B | 유리 흐림은 반투명 판 또는 K4 흐린 정지 사진으로 근사 |
| R38 | 3D 회전 | 내 릴스가 3D 회전목마처럼 돌다 멈추고 방은 어두워진다 | - | - | `prop.carousel-3d` | 새 장면 | 카드 | 상 | C | CSS 3D 변환(시각마다 계산). 몸 뒤로 지나감 → K2 |
| R39 | 기사 매치컷 | 기사 페이지가 박자마다 바뀌며 방을 덮고, 머리 뒤 빨간 상자 단어 | text=무료 (color) | - | `title.article-cut` | 새 장면 | 글자 | 중 | B | 방 바꾸기(뒤 층) |
| R40 | 설정 스위치 | 아이폰 설정 카드의 스위치가 한 줄씩 켜진다(1.12배 확대) | text=팔로우\|댓글 '폰트'\|DM 수신 | - | `motion.m23`(스위치 세 개) | 모션 대체 | UI | 하 | - | 세트에 없음. 사람 위 판이 꼭 필요하면 나중에 `ui.toggles` |
| R41 | LED 간판 | 조명이 꺼지고 머리 뒤 LED 점 간판에 글자가 타이핑된다 | text=댓글에 폰트\|DM으로 보내요 | - | `title.sign` (preset led) + 함께: `camera.zoom-in` | 새 장면 | 글자 | 중 | B | 뒤 층 어두운 막 + 점 글자 |
| R42 | 느린 푸시인 | 방이 흐려지며 얼굴로 1.6배까지 천천히 밀어 들어간다, 비네트 | zoom=1.6 | - | `camera.zoom-in` | 옵션 추가 | 카메라 | 중 | A | 옵션: 얼굴 중심, 유지. 배경 흐림은 K4 흐린 정지 사진(뒤 층)로 근사. 속도 제한 Q1 |
| R43 | 어깨너머 줌+그래프 | 한쪽 어깨로 확대하고 유리 그래프, 이어 반대쪽에 또 하나 | text=조회수\|저장 · to=197K\|12K | - | `chart.glass-graph` (preset shoulder) + 함께: 어깨 쪽 카메라 | 새 장면 | 그래프 | 상 | B | 카메라 cx 이동은 지금 키프레임으로 가능. 머리는 카드 앞(K2) |
| R44 | 메시지 알림 | 아이메시지 알림이 하나씩 쌓인다 | text=팔로우 완료\|댓글: 폰트\|DM이 도착했어요 · title=메시지 | droplet×3 | `ui.notifications` (preset imessage) | 새 장면 | UI | 하 | C | 모션 M22(알림 세 개)는 전체 화면. 세트 S6 에 있어 사람 위 판으로 만든다 |
| R45 | 프로필 격자 속으로 | 화면이 흐려지고 내가 3×3 격자 가운데 칸으로 줄어들며 릴스 8개가 뜬다 | views=12K\|8.1K\|… | - | `ui.profile-grid` | 새 장면 | UI | 상 | A | 영상 축소 → K5, 칸 사진 → K4 |
| R46 | 노란 테이프 | 노란 테이프 띠가 가슴에 비스듬히 붙는다 | text=댓글에 '폰트' | squash | `title.pill` | 옵션 추가 | 글자 | 하 | B | 옵션 `look: tape`, 자리 `chest` |
| R47 | 선택 상자 키우기 | 파란 선택 상자가 숫자를 잡고 커서가 모서리를 끌어 키운다 | text=1,027 | - | `title.select-resize` | 새 장면 | 글자 | 중 | B | 뒤 층 |
| R48 | 무음 잘라내기 | 머리 위 파형에서 빈 구간이 잘려 나가며 붙는다 | - | - | `ui.wave-trim` | 새 장면 | UI | 중 | C | 뒤 층. 파형은 그림(실제 소리 아님) |
| R49 | 큰 글자 취소선 | 거대한 명조 단어가 벽을 채우고 빨간 줄로 지워진다 | text=유료 | impact, pen | `title.behind` | 옵션 추가 | 글자 | 하 | B | 옵션 `strike: true`, `font: serif`(Noto Serif KR) |
| R50 | 크레용 손글씨 | 빨간 크레용이 머리 뒤에 단어를 쓰고 밑줄을 긋는다 | text=무료 | pen | `title.handwrite` | 새 장면 | 글자 | 중 | B | 뒤 층. 쓰는 효과는 왼→오 가림 진행으로 근사 |
| R51 | 카드 부채 | 내 릴스 표지가 한 장씩 부채꼴로 깔린다 | - | - | `prop.card-pile` (preset fan) | 새 장면 | 카드 | 중 | C | R01 과 한 장면. 뒤 층 |
| R52 | 반짝 스포트라이트 | 방이 거의 꺼지고 금빛 광선·반짝임·머리 테두리 빛, 머리 뒤 큰 금색 글자 | text=무료 | impact | `fx.spotlight` (preset sparkle) + 함께: `camera.zoom-in` | 새 장면 | 카메라 | 중 | A | R07 과 한 장면. 반짝이 일부는 앞 층(K2) |
| R53 | 에디토리얼 표지 | 표지 제호는 머리 뒤, 호수·문구·오른쪽 목록, 진한 톤+비네트 | text=CARD NEWS · issue · lines · right | - | `title.magazine` (preset vogue) + 함께: `grade.moody` | 새 장면 | 글자 | 상 | B | 코드는 `look=vogue`(무디 톤). 목록 설명의 '따뜻한 필름'은 `editorial` 모양 — 어느 쪽을 정본으로 할지 확인 필요 |
| R54 | 유리 대시보드 | 뒤 유리 화면의 그래프 + 앞 유리 타일(도넛·KPI·막대) | text · from · to · donut · kpi · bars | appear, bell | `chart.glass-graph` (preset bento) | 새 장면 | 그래프 | 상 | B | 앞·뒤 두 항목(K2) |
| R55 | 흔들 줌 | 0.25초에 1.3배 밀어 들어가며 흔들리다 0.8초에 잦아든다 | zoom=1.3, shake=0.012 | whoosh-1 | `camera.shake` | 옵션 추가 | 카메라 | 하 | A | 옵션 `zoom`, `decay`, 얼굴 중심. 속도 제한 Q1 |
| R56 | 휙 들어오기 | 화면이 옆에서 0.35초에 휙 밀려 들어온다(가로 흐림) | speed=0.35, from=right | slide | `camera.whip` | 새 장면 | 카메라 | 중 | A | 화면 밖 이동 + 가로 흐림 → K5(`dblur` 는 LGPL 빌드에 있음) |
| R57 | 플래시 컷 | 흰 플래시가 0.35초에 사라지고 1.1배 당겨진 화면이 제자리로 | - | snap | `fx.flash` + 함께: `camera.punch-in` | 새 장면 | 카메라 | 하 | A | 플래시는 앞 층 흰 막 |
| R58 | 필름 그레인 | 따뜻한 톤 + 필름 알갱이 + 비네트 + 위아래 검은 띠, 왼쪽 위 'SCENE 01 · 24fps' | text=SCENE 01  ·  24fps (bars) | - | `grade.film` + 함께: `fx.film-frame` | 새 장면 | 색감 | 중 | A | 알갱이는 ffmpeg `noise`(고정 seed), 띠·글자는 overlay. 띠가 인스타 가림 영역과 겹침 — 배경이라 허용 |
| R59 | VHS 테이프 | 주사선, 빨강·파랑 번짐, 위아래로 흐르는 트래킹 줄, '▶ PLAY 00:03' 타임코드 | text=무료 자료 | - | `grade.vhs` + 함께: `fx.vhs-frame` | 새 장면 | 색감 | 중 | A | 번짐은 `rgbashift`, 주사선·줄·글자는 overlay |
| R60 | 후광 | 방이 절반 어두워지고 머리 뒤에서 따뜻한 빛이 퍼진다 | - (color, size) | sparkle | `fx.spotlight` (preset halo) | 새 장면 | 카메라 | 하 | A | R07 과 한 장면. 뒤 층 |
| R61 | 틸트 블러 | 얼굴 높이 띠만 또렷하고 위아래가 흐려진다, 1.08배 천천히 확대 | - | - | `grade.tilt-blur` + 함께: `camera.zoom-in` | 새 장면 | 카메라 | 중 | A | `gblur` + 세로 띠 영역 → K6 |
| R62 | 정지 컷 | 화면이 멈추고 흑백으로 바뀌며 한마디가 꽂힌다 | text=잠깐. | stop, surprise | `fx.freeze` (preset title) | 새 장면 | 글자 | 중 | A | R14 와 한 장면. K4 정지 사진에 CSS 흑백 필터 |
| R63 | 타자 자막 | 정해 둔 문장이 타자기처럼 한 글자씩 찍히고 커서가 깜빡인다 | text=댓글에 폰트라고… | tick(2글자마다) | `fx.typewriter` | 새 장면 | 글자 | 하 | B | 커서 깜빡임은 t 로 계산(타이머 금지) |
| R64 | 단어 팝 | 단어가 하나씩 튀어나오며 쌓인다(흰·노랑 번갈아) | text=댓글\|한 줄이면\|무료 | pop×단어 수 | `title.word-pop` | 새 장면 | 글자 | 하 | B | 모션 M13(세 단어 쿵)은 전체 화면 |
| R65 | 형광펜 | 문장 속 {단어}에만 형광펜이 쓱 그어진다 | text=댓글 한 줄이면 {무료}로 드려요 | text, pen | `fx.highlight` | 옵션 추가 | 글자 | 하 | B | 옵션: `{}` 표시 단어만 칠하기, 칠 모양 `marker` |
| R66 | 큰 숫자 | 거대한 숫자가 0에서 1,027 까지 올라가고 아래 작은 라벨 | to=1,027 · text=댓글 수 | double-tick, bell | `fx.counter` | 옵션 추가 | 그래프 | 하 | B | 옵션: 쉼표·K·소수·% 표기(`to` 를 글자로), 속도 `speed`. 지금은 정수만 |
| R67 | 말풍선 | 머리 옆에 말풍선이 톡 튀어나온다 | text=댓글에 폰트! | boing | `title.bubble` | 새 장면 | 글자 | 하 | B | 꼬리가 얼굴을 향함. 자리는 AD-51 계산 후 고정 |
| R68 | 네온 사인 | 머리 위 네온 글자가 지직거리며 켜진다 | text=무료 배포 | double-tick, chime-short | `title.sign` (preset neon) | 새 장면 | 글자 | 하 | B | R41 과 한 장면. 뒤 층. 깜빡임은 seed+t |
| R69 | 스티커 글자 | 흰 테두리 글자가 인스타 스티커처럼 비스듬히 붙는다 | text=전부 무료 | squash | `title.pill` | 옵션 추가 | 글자 | 하 | B | 옵션 `look: sticker` |
| R70 | 방송 자막 띠 | 이름·소개 띠가 왼쪽에서 미끄러져 들어온다 | text=내 계정 · sub=… | slide, chime-short | `title.lower-third` | 새 장면 | 글자 | 하 | B |  |
| R71 | 인용문 | 화면이 45% 어두워지고 큰 따옴표와 명조 인용문, 출처 | text=댓글 한 줄이면\|자료는 DM으로 · sub | chime-short | `title.quote` | 새 장면 | 글자 | 하 | B | 앞 층 어두운 막(사람도 어두워짐, 원작과 같음) |
| R72 | 번호 목록 | 1·2·3 목록이 한 줄씩 왼쪽에서 들어온다 | text=팔로우\|댓글에 키워드\|DM 확인 | text×줄 수 | `expr.list` | 옵션 추가 | 글자 | 하 | B | 옵션: 제목 없이, 줄마다 차례로 등장(`stagger`) |
| R73 | 가격 취소 | 가격에 빨간 줄이 그어지고 '무료'가 쾅 찍힌다 | text=₩29,000 · to=무료 | text, pen, hit | `fx.price-slash` | 새 장면 | 글자 | 하 | B | 모션 M62(할인가 쿵)는 전체 화면 |
| R74 | 단어 교체 | 앞 글은 그대로, 뒷 단어만 위로 밀리며 바뀐다 | text=댓글에 · words=폰트\|시트\|가이드\|템플릿 | slide×단어 수 | `title.word-swap` | 새 장면 | 글자 | 하 | B | 모션 M15 는 전체 화면 |
| R75 | 캡션 하이라이트 | 고정 자막 한 줄이 단어별로 차례로 노랗게 켜진다 | text=댓글 한 줄이면 DM으로 보내드려요 | text | `fx.karaoke` | 새 장면 | 글자 | 하 | B | 받아쓰기 시각이 아니라 길이를 고르게 나눔(원작 동작) |
| R76 | 손 밑줄 | 글자 아래로 손으로 그은 듯한 밑줄이 쓱 | text=댓글 한 줄이면 끝 | text, pen | `fx.highlight` | 옵션 추가 | 글자 | 하 | B | 옵션 칠 모양 `hand-underline` |
| R77 | 폴라로이드 | 폴라로이드 사진이 위에서 툭툭 떨어져 비스듬히 놓인다(사진 아래 글자) | text=템플릿\|폰트\|가이드 · images=assets/b롤 | paper×장 수 | `prop.polaroid` (기본 그림 `_media/broll`) | 새 장면 | 카드 | 중 | C | 모션 M49(즉석사진)는 전체 화면 |
| R78 | 카드 넘기기 | 카드가 한 장씩 '저장' 도장을 받고 옆으로 휙 넘어간다 | text=저장 · images=assets/b롤 | stapler, slide (장마다) | `prop.card-swipe` (기본 그림 `_media/broll`) | 새 장면 | 카드 | 중 | C |  |
| R79 | 폴더 열기 | 폴더가 열리며 파일 카드가 위로 튀어나와 펼쳐진다 | text=템플릿.zip\|폰트.zip\|가이드.pdf · title=자료 | cork, appear×파일 수 | `prop.folder` | 새 장면 | 카드 | 중 | C |  |
| R80 | 다운로드 바 | 파일 이름 아래 다운로드 막대가 차오르고 완료 체크 | text=카드뉴스_템플릿_100.zip · sub=48MB | double-tick, correct | `ui.progress` (preset bar) | 새 장면 | UI | 하 | C | 모션 M72(올리는 중)는 전체 화면 |
| R81 | 링크 복사 | 링크 알약을 커서가 누르면 '링크 복사됨' 토스트 | text=link.inpock.co.kr/my.account | appear, click, notification | `ui.tap-toast` (preset link) | 새 장면 | UI | 하 | C |  |
| R82 | 책꽂이 | 내 결과물이 책처럼 한 권씩 세워지고 가운데 한 권이 쏙 나온다 | text=템플릿 100개 · images=assets/b롤 | paper-2×권 수, boing | `prop.bookshelf` (기본 그림 `_media/broll`) | 새 장면 | 카드 | 중 | C |  |
| R83 | 캐러셀 미리보기 | 카드 띠가 옆으로 흐르고 아래에 페이지 점 | text=카드뉴스 10장 · images=assets/b롤 | slide | `prop.carousel-strip` (기본 그림 `_media/broll`) | 새 장면 | 카드 | 하 | C |  |
| R84 | 이모지 스티커 | 이모지 스티커가 머리 주위로 통통 튀어나온다 | text=🔥\|✅\|🎁\|💬\|👇\|⭐ | blip×개수 | `prop.emoji-stickers` | 새 장면 | 카드 | 하 | C | 이모지 글꼴이 앱에 없음 → K8 |
| R85 | 가격표 태그 | 줄에 매달린 가격표가 흔들리고 가격이 지워져 '무료' | text=₩29,000 · to=무료 | spring, coin | `prop.price-tag` | 새 장면 | 카드 | 하 | C |  |
| R86 | 포스트잇 | 포스트잇 세 장(노랑·분홍·하늘)이 차례로 붙는다 | text=팔로우\|댓글 키워드\|DM 확인 | squash×장 수 | `prop.sticky-notes` | 새 장면 | 카드 | 하 | C |  |
| R87 | DM 창 | DM 창: 키워드를 보내면 점점점… 뒤에 답장과 자료 링크 | text=폰트 · reply · link | slide, droplet, bubbling, chime-up, notification | `ui.dm` | 새 장면 | UI | 중 | C | `full.chat` 은 전체 화면 대화라 다름 |
| R88 | 알림 배지 | 앱 아이콘 위 빨간 배지 숫자가 올라가며 흔들린다 | to=1027 · text=댓글 알림 | beep, double-tick | `ui.badge` | 새 장면 | UI | 하 | C |  |
| R89 | 저장 북마크 | 북마크를 누르면 채워지고 '저장됨' 토스트 | text=저장됨 · 컬렉션에 추가 | click, correct | `ui.tap-toast` (preset bookmark) | 새 장면 | UI | 하 | C | R81 과 한 장면 |
| R90 | 공유 시트 | 공유 시트가 아래서 올라오고 '링크 복사'가 눌린다 | text=링크 복사됨 | slide, click, notification | `ui.share-sheet` | 새 장면 | UI | 중 | C | 아래 20% 가림 영역에 걸림 → 시트 높이 조정 필요 |
| R91 | 검색창 | 검색창에 키워드가 타이핑되고 추천 검색어가 내려온다 | text=카드뉴스 템플릿 · sub=… | tick(2글자마다) | `motion.m21`(검색하면 바로) | 모션 대체 | UI | 하 | - | 세트에 없음. 원작은 머리 뒤 층 |
| R92 | 토스트 | 작은 알림 토스트가 위에서 하나씩 내려와 쌓인다 | text=✅ 팔로우 완료\|💬 댓글 남김\|📩 DM 도착 | notification×개수 | `ui.notifications` (preset toast) | 새 장면 | UI | 하 | C | R44 와 한 장면. 이모지 → K8 |
| R93 | 단계 표시 | 1→2→3 단계 원이 차례로 초록으로 채워진다 | text=팔로우\|댓글 키워드\|DM 확인 (ticks) | correct×단계 수 | `ui.stepper` | 새 장면 | UI | 하 | C | `ticks` 로 말하는 시각에 맞춤 |
| R94 | 스토리 바 | 스토리처럼 맨 위에 진행 막대·프로필·'방금' | text=my.account · sub=방금 | slide | `ui.story-bar` | 새 장면 | UI | 하 | C | 맨 위 8% 가림 영역에 놓이는 것이 본래 모양 → 미결 Q7 |
| R95 | 하트 폭발 | 라이브처럼 하트가 오른쪽 아래에서 둥실 올라온다 | - | bubble(0.5초마다) | `ui.hearts` | 새 장면 | UI | 하 | C | 오른쪽 12% 버튼 영역과 겹침 → 미결 Q7. 모션 M89 는 전체 화면 |
| R96 | 로딩→완료 | 빙글 도는 로딩 → 초록 체크 '준비 완료' | text=자료 묶는 중… · to=준비 완료 | correct | `ui.progress` (preset spinner) | 새 장면 | UI | 하 | C | R80 과 한 장면 |
| R97 | 마감 타이머 | '마감까지' 카운트다운과 줄어드는 빨간 막대 | text=무료 배포 마감까지 | double-tick | `ui.timer` | 새 장면 | UI | 하 | C | 모션 M92(모래시계)는 전체 화면 |
| R98 | 프로필 팝 | 프로필 헤더(아바타·게시물·팔로워·팔로잉·팔로우 버튼)가 튀어나온다 | text=327\|12.4K\|198 · name · handle | appear, click, shutter | `ui.profile-header` | 새 장면 | UI | 중 | C | 아바타는 얼굴 칩(K4) |
| R99 | 막대 경주 | 가로 막대들이 왼쪽에서 자라며 숫자를 센다 | text=댓글 키워드::1,027\|… | drum×막대 수 | `chart.bars` (preset race) | 새 장면 | 그래프 | 하 | B | 모션 M30 은 전체 화면 |
| R100 | VS 막대 | 세로 막대 둘이 VS 로 맞선다(유료 vs 무료) | text=유료::29,000\|무료::0 | drum, coin | `chart.bars` (preset vs) | 새 장면 | 그래프 | 하 | B |  |
| R101 | 퍼센트 링 | 도넛 링이 차오르며 87% 까지 올라간다 | to=87% · text=저장률 | double-tick, correct | `motion.m29`(고리 그래프) | 모션 대체 | 그래프 | 하 | - | 세트에 없음. 사람 위 판이 필요하면 `chart.ring` |
| R102 | 뉴스 티커 | 아래 띠로 숫자·문구가 흘러가고 LIVE 태그 | text=댓글 1,027개\|… · tag=LIVE | slide | `chart.ticker` | 새 장면 | 그래프 | 하 | B | 원작은 맨 아래 → 아래 20% 가림 영역 위로 올림 |
| R103 | 별점 | 별 다섯 개가 차례로 켜지고 평점 4.9·리뷰 수가 센다 | to=4.9 · text=리뷰 1,027개 | pop×5, bell | `chart.stars` | 새 장면 | 그래프 | 하 | B | 모션 M70 은 전체 화면 |
| R104 | 조회수 급등 | 조회수 선 그래프가 끝에서 치솟고 '급등' 라벨 | text=조회수 · to=197K · sub=급등 | double-tick, reveal | `chart.line-spike` | 새 장면 | 그래프 | 중 | B |  |
| R105 | 색 퍼짐 | 흑백에서 얼굴을 중심으로 색이 원형으로 퍼져 나온다 | - (speed) | sparkle | `grade.color-reveal` | 새 장면 | 색감 | 상 | A | 원형 영역·시간 변화 → K6 |
| R106 | 듀오톤 | 두 가지 색(남색·분홍) 듀오톤 + 머리 뒤 큰 단어 | text=무료 (color, color2) | - | `grade.duotone` + 함께: `title.behind` | 새 장면 | 색감 | 하 | A | `hue=s=0` 뒤 `lutrgb` 로 두 색 사이 매핑 |
| R107 | 빛샘 필름 | 따뜻한 톤 위로 주황 빛샘이 오른쪽에서 천천히 지나간다 | - (color) | - | `fx.light-leak` + 함께: `grade.warm` | 새 장면 | 색감 | 하 | A | 빛샘은 앞 층 반투명 원형 그라데이션(더하기 섞기 대신 알파 근사) |
| R108 | RGB 글리치 | 시작 순간 빨강·파랑이 갈라졌다가 0.6초에 맞춰지고 1.12배에서 돌아온다 | - (speed, amount) | impact | `grade.rgb-split` + 함께: `camera.punch-in` | 새 장면 | 색감 | 중 | A | `rgbashift` 값이 시간에 따라 줄어야 함 → K6 |
| R109 | 알약 타이틀 | 파란 알약 라벨 + 기울인 흰 제목 2줄({핵심어}만 주황)이 머리 위에 톡 | sub=완전 무료!? · text=공짜로 자동DM\|보내는 {법} | appear, squash, text | `title.pill-title` | 새 장면 | 글자 | 하 | B | UP-5 룩 도입부(rx_motion pill_title)와 겹칠 수 있음 → 미결 Q8 |
| R110 | 자동 자막 | 받아쓰기 단어 시각으로 짧은 자막(11자 이하), 강조 단어는 말하는 순간 커지며 튄다 | text · emph=댓글\|DM\|무료 (max_chars, emph_scale) | pop(강조 단어마다) | `caption.pop` | 옵션 추가 | 글자 | 중 | B | 옵션: 글자 수 기준 묶기(`maxChars`), 강조 배율, 강조 단어마다 효과음(받아쓰기 시각 기준 동적 신호) |
| R111 | 한 단어 초대형 | 강조 순간 단어 하나가 화면 폭 86% 로 펑 뜬다 | text=핵심입니다 | impact, squash | `title.hook` | 옵션 추가 | 글자 | 하 | B | 옵션 `size: max`, 되튐 등장 |
| R112 | 아이콘 숫자 | 👁 아이콘 + 숫자가 머리 위에서 100,000 까지 센다 | icon=👁 · to=100,000 | double-tick, bell | `fx.counter` | 옵션 추가 | 그래프 | 하 | B | 옵션 `icon`(눈·하트·댓글 SVG), 한 줄 배치. R66 의 표기 옵션 공유 |
| R113 | 상황 자막 전환 | 고정 제목 아래 '- 상황 -' 줄만 구간마다 바뀐다 | sub · text=실패 vs 성공 · items=… (ticks) | appear, slide×항목 수 | `title.situation` | 새 장면 | 글자 | 하 | B |  |
| R114 | 캡처 슬라이드 인 | 캡처 한 장이 옆에서 들어와 머리 옆에 머물다 나간다 | images=assets/b롤 (side) | slide, slide | `prop.photo` (preset slide, 기본 그림 `_media/broll`) | 새 장면 | 카드 | 하 | C | `side` 모드(화면을 밀어냄)는 K5 이후 |
| R115 | 사진 + 손글씨 주석 | 기울인 사진에 손글씨 한 줄과 손그림 화살표 | text=44년된 구옥 주택 · images=assets/b롤 | paper, pen | `prop.photo` (preset note, 기본 그림 `_media/broll`) | 새 장면 | 카드 | 중 | C | 손글씨는 나눔손글씨펜 |
| R116 | 3단 스택 비교 | 같은 사람을 세 칸으로 쌓고 Excellent/Good/Bad 라벨과 예문, 구간마다 예문이 바뀐다 | text=…\|\|… · labels=Excellent\|Good\|Bad (ticks) | hit, pop×구간 | - | 보류 | 카메라 | 상 | - | 영상을 세 번 복제해 쌓아야 함(합성 그래프 분기). K5 이후 다시 본다 |
| R117 | 2인 상황극 자막 | 두 사람에게 이름 라벨, 말하는 쪽 반짝, 자막은 말하는 사람 턱 아래 | sub · text · names · turns · caps | pop(차례마다) | - | 보류 | 글자 | 상 | - | 얼굴 2개 추적이 없음(쇼트컷 추적은 얼굴 1개). 원작도 2인 전용 영상으로 시연 |
| R118 | 화자별 글꼴 자막 | 2인 상황극에서 왼쪽은 손글씨, 오른쪽은 고딕 자막 | R117 과 같음, look=hand | pop(차례마다) | - | 보류 | 글자 | 상 | - | R117 과 같은 이유 |
| R119 | 반짝 라벨 | 머리 위 라벨 둘레에 방사형 반짝이가 맥동한다 | text=2026 | bell | `title.sparkle` | 새 장면 | 글자 | 하 | B |  |

## 3. 세트 표

### 세트를 옮기는 방법

- 세트는 `packages/scenes/_sets/sNN.json` 견본 계획으로 옮긴다(제안). 형식은 다음과 같다.

  ```json
  {
    "id": "S1",
    "name": "댓글 유도 기본",
    "description": "…",
    "baseDurationSec": 10,
    "items": [ { "legacyId": "R03", "start": 0, "end": 2, "params": {} } ]
  }
  ```

- 항목은 장면 id 대신 R 번호를 적는다. 불러올 때 K1 로 장면과 프리셋을 찾고, K2 로 "함께" 장면을 붙인다. 그래서 세트 파일은 장면 구현이 바뀌어도 그대로 쓸 수 있다.
- 시간은 원작 `build_plan` 처럼 `영상 길이 / 10` 배로 늘리거나 줄인다. 끝은 영상 길이에서 자른다.
- 원작 세트의 `params` 는 그대로 옮긴다. 원작 키는 `text` 처럼 `|` 로 이은 글이다. 장면 옵션(`items[]` 등)으로 바꾸는 일은 각 장면의 변환 함수가 한다(K1).
- 화면에는 "세트로 고르기"를 더한다. 세트를 고르면 항목이 계획에 한꺼번에 들어간다.

| 세트 | 이름 | 원작 구성(10초 기준) | 쇼트컷 견본 계획 | 필요한 작업 | 막힘 |
|---|---|---|---|---|---|
| S1 | 댓글 유도 기본 | R03 0–2, R06 2–4.5, R12 4.5–8, R13 8–10 | `fx.face-lock`+`camera.follow-face` → `title.behind`(drop) → `cta.comment`(sheet) → `cta.follow`(card) | A·B·C | 없음 |
| S2 | 증거 먼저 | R37 0–3.5, R33 3.5–7, R12 7–10 | `chart.glass-graph` → `title.headline-wall` → `cta.comment`(sheet) | B·C | 없음 |
| S3 | 받는 법 3단계 | R05 0–1.5, R11 1.5–7, R46 7–10 | `camera.punch-in`(face, hold) → `ui.checklist`(card) → `title.pill`(tape) | A·B·C | Q1 |
| S4 | 유료 vs 무료 | R49 0–3, R18 3–5, R50 5–7.5, R12 7.5–10 | `title.behind`(strike) → `fx.stamp`+`camera.shake` → `title.handwrite` → `cta.comment` | B·C | 없음 |
| S5 | 자료 미리보기 | R04 0–4, R31 4–7, R41 7–10 | `prop.orbit`(앞·뒤) → `prop.phone-fan` → `title.sign`(led) | B·C | K4 |
| S6 | 영화 느낌 | R52 0–2.5, R42 2.5–5, R43 5–8, R44 8–10 | `fx.spotlight`(sparkle) → `camera.zoom-in`(face) → `chart.glass-graph`(shoulder) → `ui.notifications`(imessage) | A·B·C | Q1 |
| S7 | DM 받는 법 | R57 0–1.2, R93 1.2–5, R87 5–8.5, R89 8.5–10 | `fx.flash`+`camera.punch-in` → `ui.stepper` → `ui.dm` → `ui.tap-toast`(bookmark) | A·C | Q1 |
| S8 | 숫자로 증명 | R105 0–2, R104 2–5, R99 5–8, R81 8–10 | `grade.color-reveal` → `chart.line-spike` → `chart.bars`(race) → `ui.tap-toast`(link) | A·B·C | K6 |
| S9 | 자료 미리보기 2 | R56 0–1.2, R83 1.2–4.5, R77 4.5–7.5, R68 7.5–10 | `camera.whip` → `prop.carousel-strip` → `prop.polaroid` → `title.sign`(neon) | A·B·C | K5 |
| S10 | 유료 vs 무료 2 | R55 0–1.5, R100 1.5–4.5, R73 4.5–7.5, R69 7.5–10 | `camera.shake`(zoom) → `chart.bars`(vs) → `fx.price-slash` → `title.pill`(sticker) | A·B | Q1 |
| S11 | 리지팍 기본 | R110 0–10, R109 0–3.5, R66 6.5–8.3(pos top), R13 8.3–10(pos top) | `caption.pop`(전체) + `title.pill-title` → `fx.counter` → `cta.follow`(card) | B·C | 이름 Q9 |
| S12 | 리지팍 증거 | R110 0–3, R112 0–3, R114 3–6, R115 6–8.5, R111 8.5–10 | `caption.pop` + `fx.counter`(icon) → `prop.photo`(slide) → `prop.photo`(note) → `title.hook`(max) | B·C | 이름 Q9 |
| S13 | 매거진 표지 훅 | R53 0–3.5, R72 3.5–7.5, R90 7.5–10 | `title.magazine`(vogue)+`grade.moody` → `expr.list`(stagger) → `ui.share-sheet` | A·B·C | Q13 |
| S14 | 마감 임박 | R19 0–2.5, R97 2.5–7, R92 7–8.5, R98 8.5–10 | `title.flip-countdown` → `ui.timer` → `ui.notifications`(toast) → `ui.profile-header` | B·C | K8 |
| S15 | 다운로드 느낌 | R79 0–3, R80 3–6, R96 6–8, R81 8–10 | `prop.folder` → `ui.progress`(bar) → `ui.progress`(spinner) → `ui.tap-toast`(link) | C | 없음 |
| S16 | 별점 증거 | R32 0–2, R103 2–5, R102 5–8, R25 8–10 | `fx.dot-reveal` → `chart.stars` → `chart.ticker` → `title.pastel`+`cta.follow`(card) | A·B·C | K4 |
| S17 | 티어 표 | R108 0–1.2, R29 1.2–6, R85 6–8, R90 8–10 | `grade.rgb-split`+`camera.punch-in` → `ui.tier-list` → `prop.price-tag` → `ui.share-sheet` | A·C | K6, Q1 |
| S18 | 전후 비교 | R62 0–2, R10 2–5, R116 5–8.5, R84 8.5–10 | `fx.freeze`(title) → `grade.wipe`+`fx.wipe-handle` → (R116 보류) → `prop.emoji-stickers` | A·C | R116 보류. 1차는 그 자리에 R100(`chart.bars` vs) 제안(Q12) |
| S19 | 잡지 느낌 | R21 0–3, R71 3–6, R39 6–8.5, R13 8.5–10 | `title.magazine`(star)+`grade.vivid` → `title.quote` → `title.article-cut` → `cta.follow`(card) | B·C | 없음 |
| S20 | 체크리스트 | R34 0–5, R26 5–8, R89 8–10 | `ui.checklist`(tasks)+`grade.warm` → `ui.check-pills` → `ui.tap-toast`(bookmark) | C | K4 |
| S21 | 글자 강조 | R64 0–3, R74 3–6, R76 6–8, R95 8–10 | `title.word-pop` → `title.word-swap` → `fx.highlight`(hand-underline) → `ui.hearts` | B·C | Q7 |
| S22 | 레트로 방송 | R58 0–10, R20 0–3, R70 3–8, R88 8–10 | `grade.film`+`fx.film-frame`(전체) + `fx.tunnel` → `title.lower-third` → `ui.badge` | A·B·C | K4 |
| S23 | 2인 상황극 | R117 0–6, R118 6–10 | 없음 | - | 전부 보류(얼굴 2개 추적) |
| S24 | 증거 벽 | R28 0–4, R45 4–7, R47 7–9, R68 9–10 | `ui.profile-wall` → `ui.profile-grid` → `title.select-resize` → `title.sign`(neon) | A·B·C | K4, K5 |

세트 옮기기는 세 묶음이 모두 합쳐진 뒤 3차에 한 작업자가 맡는다. 세트 23개를 렌더하고, 원작 세트와 나란히 놓은 그림으로 확인한다.

## 4. 병렬 작업 묶음

### 0차 — 공통 부품 (한 작업자, 세 묶음보다 먼저)

세 묶음이 같은 파일을 고치지 않게 공통 부품을 먼저 만든다. 0차가 머지된 뒤 A·B·C 를 동시에 시작한다.

| 부품 | 내용 | 주로 고칠 파일 |
|---|---|---|
| K1 번호로 찾기 | 아래 네 가지를 한다. | `packages/schema/scene.schema.json`, `packages/scenes/build.mjs`, 장면 고르기 검색 |
| K2 함께 넣기·앞뒤 나눔 | 아래 세 가지를 한다. | 스키마, 계획 검증, 화면·MCP 의 항목 추가 |
| K3 효과음 연결 | UP-1c 머지 뒤에 한다. 매니페스트가 릴리컷 효과 키로 효과음 표를 가리키게 하고, 옵션과 길이에 따라 신호를 계산한다(Q5). 원작 `rx_sfx.CUES` 와 같은 시각·소리·세기가 나오는지 자동 비교 시험을 둔다. | `_sfx/*`, 렌더의 효과음 수집 |
| K4 영상 장면 사진 | 아래 네 가지를 한다. | `apps/desktop/src/main/engine/render/*`, 장면 ctx 타입 |
| K10 얼굴 기준 자리 | `_kit/anchor.mjs` 에 머리 위, 머리 옆, 턱 아래, 가슴 자리를 계산하는 함수를 둔다. 꾸밈 그림(꺾쇠, 후광, 회전 카드)은 이 자리를 써서 `ctx.face(t)` 를 따라간다. 글자는 AD-51 자리 계산을 따른다. | `_kit/anchor.mjs`(새 파일) |

**K1 번호로 찾기**
- `legacyId` 가 `R01`~`R119` 를 받게 한다.
- 한 장면이 여러 R 번호를 가질 수 있게 `presets[].legacyId` 를 허용한다. `full.broll-cover` 의 `presets` 형식을 넓힌다.
- 장면 고르기에서 "R12"로 검색되게 한다.
- 원작 기본 옵션(`text` 의 `|` 구분 등)을 장면 옵션으로 바꾸는 변환 함수 자리를 만든다.

**K2 함께 넣기·앞뒤 나눔**
- 매니페스트의 `companions: [{ sceneId, params, layer, start, end }]` 로 카메라·색 보정·두 번째 층 항목을 함께 넣고 함께 뺀다.
- 같은 장면을 `params.part: "back" | "front"` 로 뒤 층과 앞 층에 하나씩 넣는다.
- 쓰는 효과: R04, R21, R23, R33, R38, R43, R52, R53, R54.

**K4 영상 장면 사진**
- 렌더 전에 ffmpeg 로 cut 영상에서 다음 사진을 작업 폴더에 뽑는다.
  - 항목 시작 시각의 정지 사진
  - 영상 전체에서 고르게 고른 10장
  - 눈 뜬 얼굴 칩(원작은 시작 0.3초 안에서 고름)
- overlay 장면에 `ctx.frames`(URL)로 넘긴다.
- 미리보기와 견본은 `sample.mp4` 로 같은 동작을 한다.
- 카메라 변환은 사진에 적용하지 않는다. 이 점을 장면 규칙에 적는다.

### 세 묶음 (0차 다음, 동시에)

난이도 점수(하 1, 중 2, 상 3)로 나눴다. A 는 효과가 적은 대신 엔진 확장(K5, K6)을 맡는다. 폴더가 서로 다르므로 같은 파일을 고칠 일이 거의 없다. 새 `_kit` 파일도 묶음마다 따로 만든다.

#### 묶음 A — 카메라·색감·빛 + 엔진 확장

| 항목 | 내용 |
|---|---|
| 효과(27) | R03, R05, R07, R09, R10, R14, R15, R16, R20, R24, R30, R32, R42, R45, R52, R55, R56, R57, R58, R59, R60, R61, R62, R105, R106, R107, R108 |
| 새 장면(24) | `camera.whip`, `fx.face-lock`, `fx.spotlight`, `fx.freeze`, `fx.tunnel`, `fx.dot-reveal`, `fx.flash`, `fx.film-frame`, `fx.vhs-frame`, `fx.light-leak`, `fx.wipe-handle`, `grade.moody`, `grade.wipe`, `grade.film`, `grade.vhs`, `grade.tilt-blur`, `grade.color-reveal`, `grade.duotone`, `grade.rgb-split`, `title.headline-card`, `prop.broll-split`, `ui.reel-frame`, `ui.profile-grid`, `ui.delete-glitch` |
| 옵션 추가 | `camera.punch-in`, `camera.zoom-in`, `camera.shake`(얼굴 중심, 유지, 감쇠, 빠른 모드는 Q1 결과대로) |
| 먼저 할 부품 | **K5 카메라 확장**과 **K6 색 보정 확장**. 내용은 아래에 적었다. 둘 다 E3 AD-39·AD-48 개정이 필요하므로 착수 전에 Q4 를 닫는다. |
| 고칠 파일 | `packages/scenes/camera/`, `grade/`, 위 `fx/`·`title/headline-card`·`prop/broll-split`·`ui/{reel-frame,profile-grid,delete-glitch}` 폴더, `apps/desktop/src/main/engine/render/camera.ts`·`composite.ts`·`render-job.ts`, `_kit/grade-anim.mjs`(새 파일) |
| 점수 | 효과 52 + 엔진 약 12 |

**K5 카메라 확장**
- 1보다 작은 확대와 바깥 채우기: 흐린 영상 또는 단색으로 채운다.
- 화면 밖까지 이동: `tx`, `ty` 를 쓴다.
- 가로 흐림 세기: `dblur` 를 쓴다.
- 마스크에도 똑같이 적용한다.

**K6 색 보정 확장**
- 세기 들어오기·나가기: 원본과 섞는다.
- 시간에 따라 바뀌는 필터 값: `sendcmd` 키프레임을 쓴다.
- 영역: 가로 닦아내기, 세로 띠, 얼굴 중심 원.

#### 묶음 B — 글자·그래프

| 항목 | 내용 |
|---|---|
| 효과(44) | R06, R08, R18, R19, R21, R23, R25, R27, R33, R37, R39, R41, R43, R46, R47, R49, R50, R53, R54, R63, R64, R65, R66, R67, R68, R69, R70, R71, R72, R73, R74, R75, R76, R99, R100, R102, R103, R104, R109, R110, R111, R112, R113, R119 |
| 새 장면(27) | `title.receipt`, `title.flip-countdown`, `title.magazine`, `title.collage`, `title.pastel`, `title.headline-wall`, `title.article-cut`, `title.sign`, `title.select-resize`, `title.handwrite`, `title.word-pop`, `title.bubble`, `title.lower-third`, `title.quote`, `title.word-swap`, `title.pill-title`, `title.situation`, `title.sparkle`, `fx.stamp`, `fx.typewriter`, `fx.price-slash`, `fx.karaoke`, `chart.glass-graph`, `chart.bars`, `chart.ticker`, `chart.stars`, `chart.line-spike` |
| 옵션 추가 | `title.behind`(drop, strike, serif), `title.hook`(lines·boxLine, size max), `title.pill`(tape, sticker), `fx.highlight`(`{}` 단어, hand-underline), `fx.counter`(표기, icon, speed), `expr.list`(stagger, 제목 없음), `caption.pop`(maxChars, 강조 효과음) |
| 먼저 할 부품 | `_kit/numbers.mjs`(새 파일). 다음 두 가지를 한다. 1) "1,027"·"12K"·"4.9"·"87%"를 읽고 같은 표기로 세어 올린다. 2) 막대·선·링 그리기 도우미. 함께 넣기(K2)는 0차에서 끝난다. |
| 고칠 파일 | `packages/scenes/title/`(A 의 `headline-card` 제외), `fx/{stamp,typewriter,price-slash,karaoke,highlight,counter}`, `caption/pop`, `expr/list`, `chart/` |
| 점수 | 64 |

#### 묶음 C — UI·소품

| 항목 | 내용 |
|---|---|
| 효과(41) | R01, R02, R04, R11, R12, R13, R17, R22, R26, R28, R29, R31, R34, R36, R38, R44, R48, R51, R77, R78, R79, R80, R81, R82, R83, R84, R85, R86, R87, R88, R89, R90, R92, R93, R94, R95, R96, R97, R98, R114, R115 |
| 새 장면(33) | `prop.card-pile`, `prop.tile-arc`, `prop.orbit`, `prop.key-rain`, `prop.scribble`, `prop.phone-fan`, `prop.carousel-3d`, `prop.polaroid`, `prop.card-swipe`, `prop.folder`, `prop.bookshelf`, `prop.carousel-strip`, `prop.emoji-stickers`, `prop.price-tag`, `prop.sticky-notes`, `prop.photo`, `ui.checklist`, `ui.check-pills`, `ui.profile-wall`, `ui.tier-list`, `ui.edit-timeline`, `ui.notifications`, `ui.wave-trim`, `ui.progress`, `ui.tap-toast`, `ui.dm`, `ui.badge`, `ui.share-sheet`, `ui.stepper`, `ui.story-bar`, `ui.hearts`, `ui.timer`, `ui.profile-header` |
| 옵션 추가 | `cta.comment`(look sheet), `cta.follow`(look card) |
| 먼저 할 부품 | `_kit/ui.mjs`(새 파일): 폰 UI 카드, 커서, 토스트, 알약, 체크, 얼굴 칩 틀. **K8 이모지**: Q10 결과대로 동봉 글꼴 또는 SVG 아이콘 묶음을 쓴다. |
| 고칠 파일 | `packages/scenes/prop/`(A 의 `broll-split` 제외), `ui/`(A 의 세 폴더 제외), `cta/comment`, `cta/follow` |
| 점수 | 67 |

### 머지 순서와 겹침

0차 → (A, B, C 동시) → 3차(세트 23개, 모션 대체 3개에 `legacyId` 달기, 인스타 가림 영역 정리, 모아보기)

묶음 사이에 이어지는 곳은 "함께" 참조뿐이다. 예를 들어 B 의 R53 은 A 의 `grade.moody` 를, B 의 R25 는 C 의 `cta.follow`(card)를 함께 넣는다. 이런 참조는 3차에서 세트 렌더로 확인한다. 묶음 안의 시험은 참조된 장면이 없어도 통과하게 둔다.

### 시험과 원작 비교 (모든 묶음 공통)

**모든 효과**
- 결정성: 같은 시각을 두 번 그리면 픽셀 해시가 같아야 한다. 시작→끝→중간 순으로 되감아도 같아야 한다.
- 금지 API 빌드 검사
- 인스타 가림 영역(AD-45), 얼굴 피하기(AD-51), 사람 뒤 70%(AD-52)
- 긴 한글: 글자 칸마다 긴 한 줄과 두 줄을 넣어 본다.
- 견본 미리보기 그림
- `legacyId` 로 찾기
- 효과음 신호: 원작 `rx_sfx` 의 값과 자동 비교한다.

**대표 효과 원작 비교 (UP-2 방식)**
- 같은 시험용 말하는 영상(`~/Movies/short-cut/_시험용/`)을 쓴다.
- 원작은 `rx_engine.py --plan plan.json 입력.mp4 출력.png --still t1,t2,t3` 로 정지 화면을 뽑는다. 원작 Python 환경은 `reels.py` 의 `engine_python()` 을 쓴다.
- 쇼트컷은 같은 시각을 미리보기 렌더로 뽑는다. 원작을 왼쪽, 쇼트컷을 오른쪽에 두고 시작+0.3초, 가운데, 끝−0.2초 세 장면을 비교한다.
- 다시 구현한 것이라 UP-2 처럼 픽셀 편차가 0% 에 가깝지는 않다. 다음 기준으로 판단한다.
  - 위치와 크기: 화면 대비 ±5%
  - 주요 등장 시각: ±1프레임
  - 색: 의미 색(빨강 도장, 초록 체크 등)은 hex 일치
  - 비교 그림을 사람이 검토한 결과
- 묶음별 대표 효과
  - A: R07, R14, R16, R20, R56, R58, R105
  - B: R06, R21, R37, R50, R66, R110
  - C: R04, R12, R13, R77, R87, R92
- 결과는 `docs/upgrade-effects-checks.md` 에 UP-2 문서처럼 남긴다. 비교 그림은 `~/Movies/short-cut/_시험용/화면 효과 119/` 에 둔다.

## 5. 미결

| # | 누가 | 질문 |
|---|---|---|
| Q1 | 사용자 | **빠른 카메라 허용.** 지금은 확대를 초당 0.15배로 제한하고, 시작과 끝에 원래 구도로 돌아오게 한다(시험이 강제). 릴리컷 훅은 0.18~0.6초에 1.3~1.45배로 확대하고 유지한다(R03, R05, R42, R55, R57, R108). `hook` 용 2초 이하 장면에만 "빠른 모드"를 허용할지 정한다. |
| Q2 | 아키텍트 | **뒤 층 범위.** 원작은 머리만 가리고 쇼트컷은 사람 전체를 가린다. 어깨 위 카드와 글자(R04, R11, R33 등)가 원작과 다르게 보인다. 엔진에 `behind: head` 모드를 둘지 정한다. |
| Q3 | 사용자 | **"내 릴스" 기본 그림.** 원작처럼 내 영상에서 10장을 뽑아 색을 바꿔 쓸지(K4), `_media/photos` 를 기본으로 할지 정한다. 사용자가 사진 폴더를 고르는 옵션(`images`)도 화면에 둘지 정한다. |
| Q4 | 아키텍트(Winston) | **엔진 확장 승인.** K4(정지 사진), K5(카메라 축소·이동·가로 흐림), K6(색 보정 시간·영역)는 E3 AD-39·AD-48 개정이 필요하다. A 착수 전에 E3 설계 문서를 고친다. |
| Q5 | 아키텍트 | **효과음 참조 형식.** UP-1c 의 효과음 표는 옵션과 길이에 따라 값이 달라진다. 매니페스트가 이것을 어떻게 가리킬지 정한다. 예: `sfx: { "reelycut": "comment-box" }`. 지금 매니페스트 `sfx` 는 고정 목록과 `when` 뿐이다. |
| Q6 | 아키텍트 | **번호 형식.** 모션은 `M01`·`01`·`1` 이 모두 찾힌다. R 도 숫자만으로 찾게 하면 겹친다. R 번호는 접두사를 꼭 붙이게 할지 정한다. 한 장면에 여러 R 번호를 다는 방법(`presets[].legacyId`)도 확정한다. |
| Q7 | 사용자 | **원래 자리가 가림 영역인 효과.** 원작 자리를 둘지(배경 예외처럼), 가림 영역 밖으로 옮길지 정한다. 해당 효과는 아래와 같다. |
| Q8 | 아키텍트 | **R109 알약 타이틀과 UP-5 룩 도입부.** 릴리컷 룩의 도입부(`rx_motion` 의 `pill_title`, `word_swap` 등)와 겹친다. UP-5 결과를 보고 같은 장면을 다시 쓸지 정한다. |
| Q9 | 사용자 | **화면 이름.** 세트 S11·S12 의 "리지팍"은 실제 크리에이터 이름으로 보인다. 화면에서 "자막 중심 기본/증거" 같은 이름으로 바꿀지 정한다. R35·R36 의 "클로드" 문구도 뺀다. |
| Q10 | 사용자 | **이모지.** R84, R92, R112 등이 컬러 이모지를 쓴다. 앱에는 이모지 글꼴이 없다. Noto Color Emoji(OFL, 약 10 MB)를 넣을지, 자주 쓰는 이모지만 SVG 로 그릴지 정한다. 시스템 글꼴은 결정성(AD-41) 때문에 쓰지 않는다. |
| Q11 | 사용자 | **모션 대체 3개(R40, R91, R101).** 전체 화면이라 그 구간에는 사람이 안 보인다. 그래도 되는지, 사람 위 판(`ui.toggles`, `ui.search`, `chart.ring`)도 만들지 정한다. |
| Q12 | 사용자 | **보류 4개와 S18.** R35, R116, R117, R118 보류에 동의하는지 정한다. S18 의 R116 자리에 R100 을 임시로 넣을지, R116 을 K5 다음에 만들지 정한다. S23 은 2인 추적이 생길 때까지 뺀다. |
| Q13 | 사용자 | **R53 정본.** 목록 설명은 "따뜻한 필름 느낌"(코드의 `editorial`)인데, 번호에 묶인 코드는 `look=vogue`(진한 무디 톤)다. 어느 쪽을 R53 으로 할지 정한다. 다른 하나는 `title.magazine` 의 추가 모양으로 둔다. |
| Q14 | 사용자 | **원작 엔진 고지.** `rx_engine.py` 는 Vibha Ramprakash 의 claude-video-effects(MIT)를 바탕으로 한다(`LICENSE-rx_engine.txt`). 코드를 다시 구현하더라도 효과 디자인을 따르므로 고지 화면에 MIT 고지를 함께 적을 것을 권한다. |
| Q15 | 아키텍트 | **"영상 끝까지" 기본 길이.** 원작 길이 0(R01 등 대부분)을 매니페스트에서 어떻게 나타낼지 정한다. 지금 `defaultDuration` 은 숫자다. |

**Q7 해당 효과**

| 효과 | 원래 자리 | 겹치는 가림 영역 |
|---|---|---|
| R94 스토리 바 | 맨 위 띠 | 위 8% |
| R95 하트 폭발 | 오른쪽 아래 | 오른쪽 12% |
| R102 뉴스 티커 | 맨 아래 띠 | 아래 20% |
| R90 공유 시트 | 아래에서 올라옴 | 아래 20% |
| R58 필름 띠 | 위아래 검은 띠 | 위·아래 |

## 다음 할 일

- 사용자와 아키텍트가 Q1, Q4, Q5, Q6 을 닫으면 `TODO.md` 의 UP-6 을 아래 다섯 항목으로 나눈다.
  - UP-6-0(0차)
  - UP-6-A
  - UP-6-B
  - UP-6-C
  - UP-6-S(3차: 세트·모션 대체·가림 영역·모아보기)
- 각 항목에는 이 문서의 해당 절을 기준 문서로 단다.

## 6. 결정 (2026-12-07)

Q1 은 사용자가 정했다. 나머지는 사용자 지시("판단이 어려우면 릴리컷 동작을 따른다")와 앞선 결정에 따라 Claude 가 정했다.

| # | 결정 |
|---|---|
| Q1 | **훅에만 빠른 확대를 허용한다**(사용자 선택). `uses: hook` 이고 길이 2초 이하인 장면에만 `camera.fast` 모드를 연다. 릴리컷처럼 0.18~0.6초에 1.3~1.45배로 확대하고 유지한다. 그 밖의 카메라는 지금 제한(초당 0.15배, 시작·끝 원래 구도)을 유지하고, 시험도 그대로 둔다. |
| Q2 | 엔진에 `behind: head` 모드를 더한다(릴리컷 동작). 기존 `behind`(사람 전체)는 그대로 둔다. 어깨 위 카드·글자 효과는 `head` 를 쓴다. |
| Q3 | 기본은 릴리컷처럼 내 영상에서 정지 화면 10장을 뽑는다(K4). 영상이 없거나 짧으면 `_media/photos` 를 쓴다. 사진 폴더를 고르는 `images` 옵션은 화면에 둔다. |
| Q4 | K4(정지 화면), K5(카메라 축소·이동·가로 흐림), K6(색 보정 시간·영역)을 승인한다. 묶음 A 착수 전에 Claude 가 E3 AD-39·AD-48 개정안을 쓴다. |
| Q5 | 매니페스트는 효과음 표 id 를 가리킨다: `sfx: { "reelycut": "<표 id>" }`. 옵션·길이에 따른 값은 표가 갖는다. 표 형식은 UP-1c(룩 작업자) 결과를 기준으로 확정한다. |
| Q6 | R 번호는 접두사를 붙여 찾는다(`R05`, `r5`). 숫자만 넣으면 M 과 R 결과를 두 묶음으로 함께 보여 준다. 한 장면에 여러 R 번호는 `presets[].legacyId` 로 단다. |
| Q7 | 글자가 들어 있는 효과는 가림 영역 밖으로 옮긴다(앞선 사용자 지시: 글자가 가리면 안 된다). R94 스토리 바는 위 8% 바로 아래로, R95 하트는 오른쪽 12% 안쪽으로, R102 티커와 R90 공유 시트는 아래 20% 위로 옮긴다. R58 필름 띠는 글자 없는 장식이라 원래 자리를 둔다. |
| Q8 | UP-5 를 합친 뒤 Claude 가 다시 본다. 같은 움직임이면 룩 도입부 장면을 R109 로 다시 쓴다. |
| Q9 | S11·S12 를 "자막 중심 기본", "자막 중심 증거"로 바꾼다. R35·R36 의 "클로드" 문구는 뺀다. |
| Q10 | 필요한 이모지만 SVG 로 그린다(앱 크기 유지, 결정성). 목록은 효과 표의 이모지 사용처에서 뽑는다. |
| Q11 | 릴리컷처럼 전체 화면 모션으로 대체한다(R40→M23, R91→M21, R101→M29). 사람 위 판은 만들지 않는다. |
| Q12 | R35·R116·R117·R118 보류에 동의한다. S18 은 R116 자리에 R100 을 임시로 넣는다. S23 은 2인 추적이 생길 때까지 뺀다. R35 는 "클로드" 문구를 뺀 뒤 3차에 다시 본다. |
| Q13 | 번호에 묶인 코드 동작(`look=vogue`, 진한 무디 톤)을 R53 으로 한다. `editorial` 은 `title.magazine` 의 추가 모양으로 둔다. |
| Q14 | 고지 화면에 claude-video-effects(MIT, Vibha Ramprakash) 고지를 넣는다. 전문은 `LICENSE-rx_engine.txt` 에서 가져온다. |
| Q15 | `defaultDuration` 에 `"end"` 를 허용한다. 뜻은 "말하는 영상 끝까지"이다. 스키마와 E1 계약 사본을 함께 고친다. |

**다음 순서:** UP-5(룩·효과음)를 합친 뒤 Q5·Q8 확정 → E3 개정안(Q4) → UP-6-0 → UP-6-A·B·C 병렬 → UP-6-S.
