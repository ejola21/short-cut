---
title: "E5 카드뉴스 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-07"
updated: "2026-12-07"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e3-render/arch-epic-e3-render.md", "_bmad-output/arch-epic-e4-scenes/arch-epic-e4-scenes.md", "_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md"]
---

# E5 카드뉴스 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [현재 코드 기반](#현재-코드-기반)
- [이야기 사이 계약](#이야기-사이-계약) — 카드 장면, 덱 형식, cardnews 작업, 결과물
- [카드 종류와 템플릿 1차](#카드-종류와-템플릿-1차)
- [불변 조건과 결정](#불변-조건과-결정) — AD-53 ~ AD-58
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것)

## 맥락과 물려받은 뼈대

상위 결정:
- 그래픽은 HTML 장면(상위 AD-4), 매니페스트(AD-8), 작업 폴더(AD-9)
- E3 장면 모듈 규칙(AD-33), 목록(AD-34), 결정성(AD-41), 렌더 워커
- E4 도구 모음(AD-43), 룩(AD-44), 글꼴(AD-50), 얼굴 피하기 자리 계산(AD-51)

**사용자 결정과 판단 기준:** 사용자는 2026-12-07 "멈추지 말고 진행하고, 판단이 어려우면 릴리컷 규칙을 따르라"고 했다. 이 문서의 결과물 형식(1080×1350, 한눈에보기, 캡션 글)은 [릴리컷 조사 7번](../research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md)의 동작을 따른다. 릴리컷 템플릿 100종을 덱 형식으로 옮겨 넣는 일은 업그레이드 계획에서 정한다(INV-5).

**주 콘텐츠:** 영어 표현 숏폼 크리에이터가 같은 주제로 인스타 피드용 카드뉴스를 만든다.

**이 묶음이 만드는 것**
- 카드 장면 종류(`kind: "card"`)
- 덱(카드 묶음) 형식
- `cardnews` 작업 처리기
- 1차 카드 9종과 템플릿 5개

**만들지 않는 것**
- 카드 내용을 AI 가 채우는 일: E6
- 카드 편집 화면: E7

## 현재 코드 기반

- E1 작업 종류에 `cardnews` 가 이미 있다(등록된 처리기 없음).
- E3 렌더 워커는 정지 화면(`preview` stills) 경로가 있다. 릴스 계획은 출력 1080×1920 만 받는다(E3 결정). 카드는 덱 형식으로 따로 받아 1080×1350 을 쓴다.
- E4 `_kit`(theme, text-fit, safe-area), 글꼴, 글자 범위 검사를 그대로 쓴다.

## 이야기 사이 계약

### 카드 장면

카드 장면은 `packages/scenes/card/<종류>/` 이다. 장면 모듈 규칙(E3 AD-33)을 따르되 다음이 다르다.
- 매니페스트 `kind: "card"`, `size: [1080, 1350]`.
- 렌더는 `seek(0)` 한 번만 부른다. 움직임이 없다.
- `needs` 는 비어 있다(대본·얼굴 없음).
- `textSlots` 에 사람이 고칠 글자 키를 모두 적는다.

### 덱 형식 (`packages/schema/deck.schema.json`)

```json
{
  "schemaVersion": 1,
  "kind": "cardnews",
  "title": "헷갈리는 bored vs boring",
  "theme": { "preset": "clean" },
  "keyword": "표현",
  "slides": [
    { "id": "s1", "cardId": "card.cover", "params": { "title": "bored? boring?", "subtitle": "3초 만에 구분하기" } },
    { "id": "s2", "cardId": "card.compare", "params": { "good": "I'm bored.", "bad": "I'm boring.", "note": "내 기분은 -ed" } }
  ],
  "caption": { "lines": [], "hashtags": [] }
}
```

- `slides` 는 1~10장이다(인스타 캐러셀 한도).
- 첫 장은 `card.cover`, 마지막 장은 `card.cta` 를 권한다. 검증기는 강제하지 않고 경고한다.
- 덱 검증기는 계획 검증기(E3)와 같은 방식으로 `params` 를 카드 매니페스트 옵션으로 검사한다.

### `cardnews` 작업 (차선 `render`)

입력: `{ "deckId": "<ULID>", "deck": null, "outputName": "bored vs boring" }`. 덱은 프로젝트 `decks/<deckId>.json` 에 덮어쓰지 않고 저장한다(E3 계획 저장과 같다).

결과물:
- `01.png` … `NN.png`: image, 장마다 1080×1350 PNG
- `한눈에보기.jpg`: image. 4열, 썸네일 폭 270px, 간격 12px, 배경 #F0F0F0, JPEG 품질 88
- `캡션.txt`: text. 덱 제목, 장마다 한 줄 요약, 해시태그

사용자 결과 폴더: `<outputDir>/카드뉴스/<outputName>/` 에 같은 파일을 복사한다. 같은 이름이 있으면 ` (2)` 를 붙인다(E3 규칙).

## 카드 종류와 템플릿 1차

**카드 종류 9개**

| id | 이름 | 글자 칸 |
|---|---|---|
| `card.cover` | 표지 | title, subtitle, tag |
| `card.expression` | 표현 | phrase, meaning, example, exampleMeaning |
| `card.compare` | O/X 비교 | good, bad, note |
| `card.quiz` | 퀴즈 | question, choices(2~4) |
| `card.answer` | 정답·해설 | answer, explanation |
| `card.list` | 목록 | heading, items(3~5) |
| `card.chat` | 대화 예문 | messages(2~6, 왼쪽/오른쪽) |
| `card.examples` | 예문 모음 | heading, sentences(2~4, 영어+뜻) |
| `card.cta` | 마무리 권유 | headline, keyword, guide |

**템플릿 5개** (덱 견본. `packages/scenes/card/templates/<id>.json`)

| id | 이름 | 순서 |
|---|---|---|
| `tpl.today-expression` | 오늘의 표현 | cover → expression → examples → chat → cta |
| `tpl.confusing-pair` | 헷갈리는 표현 비교 | cover → compare → examples → quiz → answer → cta |
| `tpl.quiz` | 퀴즈로 배우기 | cover → quiz → answer → quiz → answer → cta |
| `tpl.situation` | 상황별 대화 | cover → chat → chat → list → cta |
| `tpl.steps` | 단계별 정리 | cover → list → expression → examples → cta |

## 불변 조건과 결정

### AD-53 — 카드는 장면 체계 안의 `card` 종류이고 렌더 워커의 정지 화면 경로로 만든다
- **Binds:** E3, E4, E5
- **Prevents:** 카드뉴스만 따로 그리는 엔진(릴리컷의 Pillow 그리기처럼)이 생겨 글꼴·룩·결정성 규칙이 둘로 갈리는 문제.
- **Rule:** `cardnews` 처리기는 E3 렌더 워커를 출력 1080×1350 정지 화면 모드로 부르고, 카드 장면을 `seek(0)` 으로 한 번 찍는다. 글꼴, 룩, 글자 범위 검사, 결정성 시험은 E4 와 같다.

### AD-54 — 덱은 계획과 다른 스키마이고 덮어쓰지 않는다
- **Binds:** E5, E6, E7
- **Prevents:** 릴스 계획 스키마에 카드 개념이 섞여 두 검증기가 복잡해지는 문제.
- **Rule:** 덱은 `deck.schema.json` 을 쓴다. 덱은 `decks/<deckId>.json` 에 새 id 로만 저장하고 `decks/latest` 를 바꾼다. 릴스 계획의 `kind: "reel"` 출력 크기 규칙(1080×1920)은 그대로 둔다.

### AD-55 — 카드 여백은 피드 화면 기준 6% 이고 글자는 상자에 맞춰 줄인다
- **Binds:** E4, E5
- **Prevents:** 긴 영어 문장이 카드 밖으로 넘치거나, 프로필 격자 잘림에 글자가 잘리는 문제.
- **Rule:** 카드 글자는 사방 6% 안쪽에만 둔다. 핵심 글자(표지 제목, 표현)는 세로 중앙 3:4 영역(1080×1440 격자 잘림 기준으로 위아래 약 3%) 안에 둔다. 글자는 `_kit/text-fit` 으로 상자에 맞추고, 최소 글자 크기 아래로 내려가야 하면 검증 경고를 남긴다.

### AD-56 — 한눈에보기와 캡션 글은 릴리컷 형식을 따른다
- **Binds:** E5, E7, E9
- **Prevents:** 결과 확인 그림과 게시 글 형식을 매번 새로 정하는 일.
- **Rule:**
  - 한눈에보기는 4열, 폭 270px, 간격 12px, 배경 #F0F0F0, JPEG 88 이다.
  - 캡션 글은 덱 제목, 장마다 한 줄(카드 매니페스트의 `summaryKey` 칸 글자), 빈 줄, 해시태그 순이다.
  - 해시태그 기본값은 `#영어표현 #영어공부 #카드뉴스 #저장필수` 이고 덱의 `caption.hashtags` 가 덮어쓴다.
  - 글자의 `{}` 강조 표시는 캡션 글에서 지운다.

### AD-57 — 카드 강조는 `{ }` 표시와 룩 강조색으로 한다
- **Binds:** E4, E5, E6
- **Prevents:** 강조 방식이 카드마다 달라지는 문제.
- **Rule:** 글자 칸 안의 `{단어}` 는 룩의 `accent` 색으로 그린다. 장면은 `_kit` 의 공통 해석 함수로 `{ }` 를 처리한다. 강조 표시가 없으면 강조하지 않는다.

### AD-58 — 카드에는 사람 사진을 넣지 않는 것이 1차 범위다
- **Binds:** E5
- **Prevents:** 1차에서 이미지 생성·저작권·초상권 문제를 함께 떠안는 문제.
- **Rule:** 1차 카드는 글자, 도형, 앱에 든 아이콘(SVG)만 쓴다. 사용자 사진 넣기와 AI 이미지는 2차로 미룬다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 계약 목록에 "덱 형식(deck.schema.json)", 담당 E5 를 등록한다.
- `scene.schema.json` 에 `kind: "card"`, `size`, `summaryKey` 를 추가한다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E5-S1 | **카드 체계:** `kind: "card"` 매니페스트, 덱 스키마·저장·검증기, 렌더 워커 1080×1350 정지 화면 모드, 강조 `{ }` 해석(AD-57) | 덱 검증 테스트, 결정성 시험 |
| E5-S2 | **카드 9종과 템플릿 5개** (룩 4종 모두 대비 시험 통과) | 카드별 긴 글자 맞춤 시험, 여백 시험(AD-55) |
| E5-S3 | **cardnews 작업:** PNG, 한눈에보기, 캡션 글(AD-56), 결과 폴더 복사 | 형식 검사, 템플릿 5개 렌더 |
| E5-S4 | **사용자 검토:** 템플릿 5개를 영어 표현 예시 내용으로 채워 `~/Movies/short-cut/카드뉴스/` 에 만들기 | 사용자 확인 |

**미룬 것**
- AI 로 덱 채우기, 릴스 대본에서 카드뉴스 만들기: E6
- 카드 편집 화면: E7
- 사진·AI 이미지 카드: 2차
