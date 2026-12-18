---
title: "E10 ‘만약에’ 3D 릴스 · E11 해외 쇼츠 한국어판 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.0.0
category: delivery
status: final
created: "2026-12-18"
updated: "2026-12-18"
sources: ["_bmad-output/plan-new-formats/plan-what-if-and-overseas.md", "docs/spike-s5-webgl-render.md", "docs/spike-s6-tts.md", "_bmad-output/arch-epic-e3-render/arch-epic-e3-render.md", "_bmad-output/arch-epic-e6-compose/arch-epic-e6-compose.md", "_bmad-output/arch-epic-e7-ui/arch-epic-e7-ui.md", "_bmad-output/arch-epic-e9-mcp/arch-epic-e9-mcp.md"]
---

# E10 ‘만약에’ 3D 릴스 · E11 해외 쇼츠 한국어판 기술 설계

목표: 첫 화면에 만들기 2개를 더한다. 사용자는 주제나 원본 링크만 넣고, 앱은 완성 영상과 올릴 글을 만든다.
화면 시안: [docs/design/screen-new-formats.html](../../docs/design/screen-new-formats.html)

## 맥락과 물려받은 뼈대

- 작업 API·작업 번호(AD-2), 결정적 장면 `seek(t)`(AD-4), 렌더 워커·ffmpeg 합성(E3), AI 공급자(E6), 단계 흐름 화면(E7), MCP 도구(E9)를 그대로 쓴다.
- S-5 결과: 3D는 **GPU를 켠 워커**에서만 그려진다. 63초를 34.6초에 렌더했다. 가속을 끈 지금 워커와 SwiftShader에서는 WebGL이 없다.
- S-6 결과: 내장 음성은 `say`(맥) 한국어 9종으로 기본은 Yuna다. 알리바바 `qwen-audio-3.0-tts-plus`에 `language_hints:["ko"]`를 주면 한국어를 읽는다.
- 스킬 계승: `~/.claude/skills/what-if-3d-reels`, `barcode-overseas-shorts`의 키트·효과음·배경음악·글꼴·꾸밈 규칙을 가져온다(AGENTS.md).

## 이야기 사이 계약

### 새 프로젝트 종류와 단계

| 종류 `kind` | 단계(`strings.ko.ts`) | 주요 작업 |
|---|---|---|
| `whatif` | 주제 → 이야기 확인 → 미리보기 → 완성 | `whatif-story`(AI), `preview`, `render` |
| `overseas` | 원본 → 꾸밈 → 대본 확인 → 미리보기 → 완성 | `rights-check`, `analyze`(원어), `overseas-script`(AI), `narrate`, `preview`, `render` |

### 계획 스키마 확장 (`packages/schema/plan.schema.json` v2)

- `source.kind`: `"whatif"` 또는 `"overseas"`를 더한다.
- `whatif`
  - `{ set: string, question: string, counter: {label, unit, start, end, curve}, beats: Beat[], reversal: {at, kind, text}, ending: string }`
  - `Beat = { t, setShot, caption, centerTitle?, sfx?, counterValue? }`
  - 카메라 경로는 세트 안의 이름 붙은 `shot` 중에서 고르기만 한다. AI는 좌표를 쓰지 않는다.
- `overseas`
  - `{ rights: Rights, template: "daesa"|"banung"|"haeseol"|"haeseol_daesa", titleBand: [string,string], keep: [start,end,speed][], lines: Line[], narration: Narration[], bgm: string|"none", layout: "full"|"square"|"tall1350" }`
  - `Rights = { url, license:"CC BY"|"own", author, title, checkedAt, method }`
  - `Narration = { t, text, voice, audio? }`: `audio`는 `narrate` 작업이 채운다.
- 기존 `items`(장면 목록)는 그대로 둔다. 두 종류 모두 결국 `items`로 펼쳐 렌더한다.

### 새 작업 API

| 경로 | 하는 일 | 응답 |
|---|---|---|
| `POST /v1/projects/{id}/whatif-story` | 주제·세트·길이·숫자판으로 AI 이야기 생성 | jobId |
| `POST /v1/whatif/topics` | 주제 추천 5개(질문·장소 세트·숫자판·반전 한 줄) | jobId |
| `POST /v1/projects/{id}/rights-check` | 링크의 라이선스·작성자·제목 확인 | jobId |
| `POST /v1/projects/{id}/overseas-script` | 원어 받아쓰기 뒤 꾸밈 선택·번역·해설 작성 | jobId |
| `POST /v1/projects/{id}/narrate` | 해설 문장을 음성으로(공급자 설정 따름) | jobId |
| `POST /v1/overseas/search` | 검색어·주제·정렬·조회수 기준으로 재사용 허용 쇼츠 찾기 | jobId |
| `GET /v1/voices` | 내장·알리바바 목소리 목록과 미리 듣기 경로 | 목록 |

모두 2초 안에 응답한다. 긴 일은 기존 대기열(AD-19)의 `ai`·`cpu` 차선을 쓴다. 3D 렌더는 새 `gpu` 차선을 쓴다(AD-88).

## 불변 조건과 결정

### AD-87 — 3D 장면은 세트 + 데이터, AI는 JSON만 쓴다
- **Binds:** E4, E6, E10
- **Prevents:** AI가 만든 코드 때문에 결정성이 깨지거나 공급자마다 품질이 달라지는 문제.
- **Rule:**
  - 세트는 `packages/scenes/three/<set>/`에 둔다. `scene.json` + `scene.js`(Three.js r187) + `shots.json`(이름 붙은 카메라 경로)로 구성한다.
  - 공통 부품은 `packages/scenes/three/_kit/`에 둔다: 손, 사람, 숫자판, 자막, 중앙 문구, 반전 효과(점 격자·하늘 글자 등).
  - AI 출력은 위 `whatif` 스키마만 허용한다. 검사기는 사실 숫자 칸(`counter.start` 등)에 출처 메모가 있는지 확인한다.
  - 1차 세트는 6개다. 서울 5개(광화문광장·세종대로·지하 편의점·사무실·청계천)는 `~/reels/alien-seoul`에서, 지하철은 스킬 키트 예시에서 가져온다.

### AD-88 — 3D는 GPU 차선의 별도 렌더 워커로 그린다
- **Binds:** E3, E10
- **Prevents:** 기존 워커의 가속을 켜서 일반 릴스의 결정성·안정성이 흔들리는 문제.
- **Rule:**
  - `--shortcut-render-worker=gpu`로 띄우면 `disableHardwareAcceleration`과 `--disable-gpu`를 빼고, 나머지는 기존 워커와 같은 규약을 따른다.
  - 프로젝트에 `three/*` 장면이 있을 때만 이 워커를 쓴다.
  - 시작할 때 WebGL 점검(1프레임)을 한다. 실패하면 `gpu_unavailable`을 돌려주고 화면에 “이 컴퓨터에서는 3D 장면을 그릴 수 없어요. 그래픽 드라이버를 업데이트해 주세요”를 띄운다. 소프트웨어 대비책은 미룬다.
  - 결정성은 같은 기기 기준으로 본다. 테스트는 해시 비교 대신 “같은 기기에서 두 번”으로 한다.

### AD-89 — 해외 원본은 재사용 허용 확인을 지나야 시작한다
- **Binds:** E11
- **Prevents:** 권리 없는 영상으로 완성본이 나오는 문제.
- **Rule:**
  - `rights-check`는 링크 페이지의 공개 메타데이터(유튜브 라이선스 표시·작성자·제목)만 읽는다. 영상은 내려받지 않는다.
  - 결과가 `CC BY`가 아니면 다음 단계를 잠근다. 예외는 사용자가 “직접 찍었거나 허락받은 영상”에 체크하고 근거 한 줄을 쓴 경우뿐이다(`license:"own"`).
  - 영상 파일은 사용자가 넣는다. 파일 길이와 링크 메타데이터의 길이가 3초 넘게 다르면 경고한다.
  - 확인 결과는 프로젝트 폴더 `rights.json`과 전역 `~/Movies/short-cut/권리기록.csv`에 한 줄로 남긴다.

### AD-90 — 원어 받아쓰기는 whisper.cpp, 언어는 en·ja를 더한다
- **Binds:** E2, E11
- **Rule:** `TranscriptLanguage`에 `ja`를 더하고, 해외 쇼츠는 원어를 자동 감지한다. 무음 구간과 말소리 구간을 대본표로 만들어 AI에 넘긴다. 한국어 릴스 흐름은 바꾸지 않는다.
- **AV1 해독:** 유튜브 원본은 AV1인 경우가 많다(시험 원본 `macho-nacho/src/원본.mp4`가 AV1). 지금 동봉 ffmpeg는 소프트웨어 AV1 해독기가 없어 열지 못한다. LGPL 빌드에 `libdav1d`(BSD-2)를 더한다(`tools/native/build-macos.sh`, 윈도우 빌드 동일). 열지 못하는 코덱이면 “이 영상 형식은 열 수 없어요”를 띄운다.

### AD-91 — 해설 음성은 ‘음성 공급자’ 설정을 따른다
- **Binds:** E6, E8, E11
- **Rule:**
  - 공급자는 두 가지다.
    - `builtin`(기본): 맥은 `AVSpeechSynthesizer`(Yuna), 윈도우는 SAPI 한국어 목소리.
    - `alibaba`: Token Plan 키, `qwen-audio-3.0-tts-plus`, 목소리 `longanlingxin`·`longanlufeng`, `language_hints:["ko"]`.
  - 키는 AI 공급자 키와 같은 저장소(AD-14)에 둔다. 알리바바 실패 시 내장 음성으로 바꾸고 경고 한 줄을 남긴다.
  - `narrate` 결과는 실제 길이를 재서 해설 시각을 다시 맞춘다. 원어 대사와 겹치면 해설을 뒤로 밀거나 문장을 줄이라고 AI에 한 번 되묻는다.
  - **내장 음성 구현(2026-12-18 확정):** 맥은 S-6에서 잰 `say -v Yuna -o <ASCII 임시>.aiff`를 쓰고 ffmpeg로 48kHz WAV로 바꾼다. `AVSpeechSynthesizer` 네이티브 도우미는 만들지 않는다. 윈도우는 PowerShell `System.Speech` SAPI 한국어 목소리로 WAV를 쓴다(실기 확인은 E2-S8 묶음).
  - **겹침이 끝내 안 풀릴 때(2026-12-18 확정):** AI 되묻기 뒤에도 겹치거나 AI가 없으면 규칙으로 푼다.
    1. 그 해설을 같은 문장 앞뒤에서 가장 가까운, 음성 길이 이상인 무음 틈으로 옮긴다(원래 시각에서 ±3초 안).
    2. 그런 틈이 없으면 그 해설을 뺀다.
    - 작업은 성공으로 끝내고, 옮기거나 뺀 해설마다 경고 `narration_moved`·`narration_dropped`(해설 `t`·문장)를 남긴다. 결과에 겹침은 0이어야 한다.

### AD-92 — 꾸밈 4종은 장면 세트로 옮긴다
- **Binds:** E4, E11
- **Rule:**
  - 대사·해외 반응·해설·해설+대사를 `packages/scenes/_sets/overseas-*`로 만든다. 제목 띠, 화자별 자막색, 정사각 가운데 배치, 세로 1350 배치를 포함한다.
  - 스킬의 수치(제목 띠 1.3초, 순간 확대 1.4~1.5배(스킬 `zoom.k`, 2026-12-19 정정: 처음 적은 1.3배는 잘못 옮긴 값), 배경음악 크기)를 그대로 기본값으로 쓴다.
  - 글꼴은 스킬 글꼴 6종을 `_fonts`로 가져온다. 배경음악은 `hon_bgm_1~3`, 효과음은 Kenney 묶음을 가져온다.

### AD-93 — 완성에는 점검표와 올릴 글이 붙는다
- **Binds:** E3, E7, E10, E11
- **Rule:**
  - 완성 단계에서 자동 점검을 보여 준다.
    - 공통: 음량 −14 LUFS ±1, 피크 −1 dBTP 이하, 첫 1초 제목, 자막 대비.
    - 3D: 숫자판 값 변화, 반전 전 무음 2초.
    - 해외: 얼굴 가림, 해설·대사 겹침 0, 출처 문구.
  - 올릴 글을 함께 만든다.
    - 3D: 선택지가 있는 질문으로 끝나는 캡션.
    - 해외: 출처 줄 + CC BY 문구 + 태그. AI 생성 원본이면 “AI 레이블을 켜세요” 안내.
  - 복사 버튼을 둔다.

### AD-94 — MCP 도구 2개는 같은 작업 API를 부른다
- **Binds:** E9, E10, E11
- **Rule:**
  - `whatif_new(topic, set?, seconds?)`와 `overseas_new(url, file, template?)`를 더한다. 이후 순서는 `job_wait` → `preview_start` → `preview_result` → `render_start`로 기존과 같다.
  - 3D 자유 코드 장면은 2차로 미룬다.

### AD-95 — 원본 찾기는 공식 YouTube Data API로, 내려받지 않는다
- **Binds:** E8, E11
- **Prevents:** 검색 결과 페이지를 긁어 와 약관 위반·잦은 고장이 나는 문제, 권리 없는 영상이 후보에 섞이는 문제.
- **Rule:**
  - `search.list`에 `type=video`, `videoLicense=creativeCommon`, `videoDuration=short`, `order=viewCount|date`, `maxResults=25`를 건다. 이어서 `videos.list(part=status,statistics,contentDetails,snippet)`로 라이선스·조회수·길이를 다시 확인한다.
  - 결과는 `status.license=="creativeCommon"`이고 길이 60초 이하인 것만 보인다. 조회수 기준(100만·300만·없음)은 앱에서 거른다. 기본은 “터진 순 + 300만 이상”.
  - 주제 칩(동물·장난·요리·과학 실험·스포츠·여행·일본)은 미리 정한 영어·일본어 검색어로 바꿔 보낸다.
  - 카드에는 썸네일·제목·채널·조회수·길이·CC BY 표시를 보인다. 권리기록(AD-89)에 있는 영상은 “이미 씀”으로 표시한다.
  - 고르면 링크를 채우고 `rights-check`를 그대로 거친다. 찾기 결과만으로 잠금을 풀지 않는다.
  - 키는 사용자가 설정에 넣는 YouTube Data API 키다(AD-14 저장소). 기본 할당은 하루 검색 약 100번이다. 키가 없거나 할당이 끝나면 기본 브라우저로 CC 거름망이 켜진 유튜브 검색 페이지를 연다(`sp=EgIwAQ%3D%3D`).
  - yt-dlp는 앱에 넣지 않는다.

### AD-96 — ‘만약에’ 주제 추천은 AI가 세트 안에서 5개를 낸다
- **Binds:** E6, E10
- **Prevents:** 주제가 막막해 첫 단계에서 멈추는 문제, 만들 수 없는 장소의 주제가 추천되는 문제.
- **Rule:**
  - `whatif/topics`는 웹 검색 없이 AI 한 번으로 5개를 낸다. 각 항목은 `{ question, set, counter, twist }`이고 `set`은 설치된 세트 id 중 하나여야 한다.
  - 스킬의 6규칙(일인칭·아는 장소·숫자판·자막 한 줄·반전·질문 끝)에 맞는지 검사하고, 어긋난 항목은 버린다. 5개가 안 되면 한 번 더 요청한다.
  - 입력에 지금 질문칸 글자(있으면)와 최근 만든 주제 10개를 넣어 겹치지 않게 한다.
  - AI가 없거나 실패하면 세트마다 미리 써 둔 주제 목록(`packages/scenes/three/<set>/topics.json`, 세트당 5개 이상)에서 고른다.
  - 카드를 누르면 질문칸·장소·숫자판을 채운다. 사용자가 고쳐 쓸 수 있다.

### AD-97 — 대본표 한 줄(`Line`)과 AI 실패 시 처리 (2026-12-18 추가)
- **Binds:** E11-S2 ~ S5
- **Prevents:** 대본표 저장 형식이 이야기마다 달라지는 문제, 번역이 없는데 빈 자막으로 완성되는 문제.
- **Rule:**
  - 시각은 모두 **원본 영상의 초**다(스킬 `plan_설명.md`와 같음). 완성본 시각으로 바꾸는 일은 `items`로 펼칠 때 `keep`으로 한다.
  - `Line = { id, t0, t1, lang, original, who, ko, emphasis? }`
    - 필수: `id`(줄 번호 문자열 `l1`…), `t0`<`t1`(초, 소수 둘째 자리), `lang`(`en`|`ja`|`ko`|`other`), `original`(받아쓴 원문), `who`(화자 이름), `ko`(한국어 자막, 줄바꿈은 `/`, 한 줄 12자 안쪽).
    - 선택: `emphasis = { text, d, sfx? }`: 결정적 한마디(스킬의 `big`). daesa 2~8개, haeseol 0~2개.
    - `ko`가 빈 문자열이면 “번역 안 됨”이다.
  - 받아쓰기 결과의 말소리 구간 하나 = `Line` 하나로 시작한다. AI는 줄을 합치거나 나눌 수 있지만 `t0`·`t1`은 받아쓴 단어 경계 안에서만 고른다. 무음 구간은 `lines`에 넣지 않는다(해설 자리 계산은 `analysis.json`의 무음 구간을 쓴다).
  - 화자는 whisper.cpp가 구분하지 못하므로 AI가 정한다(`누나`·`엄마` 같은 짧은 이름). AI가 없으면 모두 `화자1`.
  - **AI 실패:** 한 번 되묻고도 실패하거나 AI가 없으면
    - 꾸밈 추천은 규칙으로 한다: 말소리가 영상 길이의 15% 미만이면 `haeseol`, 그 밖에는 `daesa`.
    - `ko`는 모두 빈 문자열로 두고 `narration`·`titleBand`도 비운다. 작업은 성공으로 끝내되 경고 `translation_missing`을 남긴다.
    - 대본 확인 단계는 빈 `ko`가 하나라도 있으면 “번역이 안 된 줄이 있어요. 직접 쓰거나 AI를 연결해 다시 만들어 주세요”를 띄우고 다음 단계를 잠근다. 원문은 옆에 보여 준다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것:** 기능 지도에 E10·E11을 더한다. AD-19 대기열에 `gpu` 차선(동시 1)을 더한다. AD-4 결정성 문구에 “GPU 장면은 같은 기기 기준”을 덧붙인다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E10-S1 | **GPU 워커와 3D 장면 종류:** AD-88 워커, `three/_kit`, WebGL 점검 | S-5 시험 장면이 앱 렌더 작업으로 나옴, 일반 릴스 테스트 그대로 통과 |
| E10-S2 | **세트 6개:** 서울 5 + 지하철, 세트마다 `shots.json` | 세트별 1초 모아보기, 같은 기기 두 번 렌더 일치 |
| E10-S3 | **이야기 생성과 검사:** `whatif-story`, 스키마·사실 메모 검사, 규칙 기반 대체 | 공급자 4종에서 고정 주제 5개가 검사 통과 |
| E10-S3b | **주제 추천:** AD-96 `whatif/topics`, 세트별 `topics.json`, 추천 카드 | 공급자 4종에서 5개 모두 설치된 세트·6규칙 통과, AI 없을 때 목록에서 5개 |
| E10-S4 | **화면·점검·올릴 글:** 4단계 화면, AD-93 | 시안과 같은 흐름으로 63초 완성까지 |
| E11-S0 | **AV1 해독:** 동봉 ffmpeg에 libdav1d 추가 | `macho-nacho/src/원본.mp4` 분석 통과, LGPL 구성 확인 |
| E11-S1 | **권리 확인:** `rights-check`, 잠금, 권리기록 | CC BY·비허용·“내 영상” 세 경우 테스트 |
| E11-S2 | **원어 분석과 대본:** ja 추가, 대본표, `overseas-script` | 고정 원본 3개(영어 2·일본어 1)에서 대본표와 꾸밈 추천 |
| E11-S3 | **해설 음성:** `narrate`, 공급자 설정, 겹침 조정, `GET /v1/voices` | 내장·알리바바 모두 생성, 겹침 0 |
| E11-S4 | **꾸밈 4종과 배치:** AD-92 세트·글꼴·음원 | `macho-nacho` 원본으로 스킬 결과와 나란히 비교 |
| E11-S5 | **화면·점검·올릴 글:** 5단계 화면, AD-93 | 시안과 같은 흐름으로 완성까지 |
| E11-S6 | **원본 찾기:** AD-95, `overseas/search`, 찾기 탭, 설정의 검색 키, 키 없을 때 브라우저 열기 | 고정 응답(녹화)으로 거름·정렬·“이미 씀” 테스트, 실제 키로 “dog prank” 결과가 모두 CC BY |
| E9-S5 | **MCP 도구 2개:** AD-94 | Claude Code에서 두 흐름 완성 |

**미룬 것:** GPU 없는 컴퓨터용 3D 대비책, 3D 자유 코드 장면(MCP), 일본어판 출력, 서버(오라클) 렌더 반영.
