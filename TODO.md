# 진행 상태 (2026-12-07 기준)

## 현황

- pnpm 워크스페이스와 Electron 앱 뼈대를 추가했다. BMad 7.2.0 설치·설정 완료(`_bmad/`).
- Electron 엔진 서비스, 프로젝트·작업 파일 저장소, 세 차선 대기열과 자체 점검 작업을 구현했다.
- 분석은 LGPL FFmpeg와 whisper.cpp로 실행한다. 원본 가져오기, 오디오 추출, 무음 감지, 한국어 받아쓰기를 구현했다.
- 조사 완료:
  - [릴리컷 내부 구조](_bmad-output/research-reelycut-local-plugin-internals/research-reelycut-local-plugin-internals.md)
  - [Claude Desktop 과 Electron 비교](_bmad-output/research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md)
- 아키텍처 뼈대 확정: [arch-spine-short-cut.md](_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md)
  - 형태는 혼합형이다. 1단계는 Electron 앱과 엔진 호스트, 2단계는 MCP 어댑터다.

## 남은 작업

권장 순서대로 적었다. 각 항목의 기준 문서는 arch-spine 이고, 괄호 안은 그 안의 해당 부분이다.

### Codex — 바로 착수 가능

- [x] **T-1 — 저장소 뼈대와 스택 고정** (구조 씨앗, 기술 스택, AD-1)
  - 할 일:
    - `apps/desktop`, `packages/schema`, `packages/scenes`, `engine-py`, `tools`, `docs` 폴더를 만든다.
    - Electron·TypeScript·Vite 최신 안정판으로 빈 앱을 띄운다.
    - pnpm workspace 로 묶는다. [ASSUMPTION: 패키지 관리자는 pnpm]
  - 결과:
    - 확정한 버전으로 arch-spine "기술 스택" 표의 "착수 시 최신 안정판" 칸을 고친다. 문서 수정이 필요하면 Claude 에게 넘긴다.
    - `AGENTS.md` "실행·검증 명령" 절을 채운다.
  - 완료 조건: macOS·Windows 에서 개발 실행으로 빈 창이 뜬다. 창을 닫아도 트레이에 남는다.
  - 검증: 설치·타입 검사·린트·빌드·테스트 2개 통과. macOS에서 창 열기·닫기, 트레이 유지·다시 열기·종료, 중복 실행 시 기존 창 복원 확인. Windows 실기 검증은 남아 있다.
  - 범위 밖: 작업 API, UI 디자인.
- [x] **T-2 — 시험 S-1: 정확한 프레임 렌더** (AD-4, AD-5, 기능 지도 S-1)
  - 할 일:
    - Electron 숨은 창에서 `seek(t)` 를 가진 시험 장면 HTML 1개를 1080×1920·30fps 투명 PNG 프레임으로 뽑는다.
    - ffmpeg 로 시험 영상 위에 합성한다.
  - 측정: 60초 분량의 렌더 시간, 같은 t 를 두 번 찍었을 때 픽셀이 같은지, 프레임 누락.
  - 결과: `docs/spike-s1-render.md` 에 측정값과 쓴 Electron API(offscreen / capturePage 등)를 적는다.
  - 검증: macOS에서 오프스크린 41.54초, capturePage 152.98초로 OKR-2 충족. 두 방식 모두 1,800프레임 누락·중복 0건, 같은 시각의 픽셀 해시 3쌍 일치.
  - 완료 조건: 결과 문서가 있다. 1분 영상 5분 이내(OKR-2)를 만족하는지 적혀 있다.
- [x] **T-3 — 시험 S-2: LGPL 인코더** (AD-12)
  - 할 일: LGPL ffmpeg 빌드로 VideoToolbox(macOS), Media Foundation(Windows), OpenH264 의 H.264 인코딩을 같은 1분 영상으로 비교한다.
  - 결과: `docs/spike-s2-encoder.md` 에 화질(파일 크기·눈으로 본 비교), 속도, 구하는 방법(빌드 출처)을 적는다.
  - 검증: macOS LGPL 빌드에서 실제 약 2.4 Mbps 기준 VideoToolbox 5.05초·61.09 dB, OpenH264 7.05초·55.79 dB. Windows 실기 검증은 남아 있다.
  - 범위 밖: 법률 판단(설계 Q-3).
- [x] **T-4 — 시험 S-3: 한글 경로** (AD-10, AD-11)
  - 할 일:
    - 한글 사용자 이름 계정(macOS, Windows 각각)에서 python-build-standalone 3.12 + faster-whisper 1.2.1 로 한국어 30초 음성을 받아쓴다.
    - 같은 계정에서 ffmpeg 로 변환한다.
  - 측정: whisper `small` 과 `medium` 의 속도와 정확도.
  - 결과: `docs/spike-s3-korean-path.md` 에 실패한 경로와 해결 방법을 적는다.
  - 검증: macOS 한글 경로 모의에서 PyAV 16.1.0 고정 후 8조합 통과. small 1.45%, medium 0.72% CER. Windows 실기 검증은 남아 있다.

### Codex — E1 엔진 호스트와 작업 API

기준 문서: [E1 기술 설계](_bmad-output/arch-epic-e1-engine-host/arch-epic-e1-engine-host.md), 계약: [contract.yaml](_bmad-output/arch-epic-e1-engine-host/contract.yaml). 순서대로 진행한다. 각 이야기의 완료 조건은 설계 문서 "뼈대 영향과 미룬 것"의 이야기 표를 따른다.

- [x] **E1-S1 — 엔진 서비스 띄우기:** `engine/paths.ts`, `engine.json` 쓰기·지우기(AD-17), `node:http` 서버(AD-15), 인증 검사(AD-16), `GET /v1/health`, `--background` 실행
  - 검증: 상태·인증·본문 제한·파일 권한·트레이 수명 주기 테스트 통과.
- [x] **E1-S2 — 프로젝트·작업 저장소:** ULID, `project.json`·`job.json` 원자적 쓰기, 시작 시 색인 재구성, `engine_restarted` 처리(AD-18)
  - 검증: 프로젝트 계약, 디스크 색인 복구, 진행률 쓰기 제한 테스트 통과.
- [x] **E1-S3 — 대기열과 처리기:** 세 차선(AD-19), 처리기 등록, ajv 입력 검증, 진행률, 취소, 시간 제한, `selftest`, 결과 API, 200ms 응답 테스트(AD-23)
  - 검증: 테스트 16개 통과. CPU 렌더 작업 중 API 10개 최대 1.56ms, 5초 후 등록된 하위 프로세스 강제 종료와 재시작 후 결과 조회 확인.
- [x] **E1-S4 — 분석 워커 감독기:** `engine-py` JSON-RPC 진입점(`ping`, `shutdown`), Node 감독기(AD-20)
  - 검증: Python 3.12 ping, 진행률·요청 ID 연결, 유휴 종료, 비정상 종료 후 재시작 및 런타임 없음 테스트 통과.
- [x] **E1-S5 — 화면 연결:** preload IPC 다리(AD-21), 임시 화면에 엔진 상태와 selftest 진행률
  - 검증: IPC·HTTP 응답 일치와 알림 간격 테스트 통과. macOS 화면에서 자체 점검 진행률·완료·결과·취소, Python 상태 준비됨·미설치 표시 확인.
- [x] **E1-S6 — 계약 파일:** `packages/schema` 에 계약 타입, `plan.schema.json` v1 초안
  - 검증: 계약 사본 바이트 일치, OpenAPI 예제, 계획 정상·실패 예제와 기본 레이어 확인. Node 26개·Python 3개 테스트 통과.

### Codex — E2 결정을 위한 시험

- [x] **T-5 — 시험 S-4: 분석 엔진 비교** (E2 설계 전, arch-spine AD-6·AD-10·AD-12 의 대안 검토)
  - 받아쓰기: whisper.cpp(MIT, 직접 빌드) 와 faster-whisper 1.2.1 을 같은 한국어 음성으로 비교한다. 단어 시간 정확도, 속도, 설치 크기, 빌드 난이도.
  - 추적: MediaPipe 웹(`@mediapipe/tasks-vision`, Electron 안, 오프라인 모델) 과 Python mediapipe·OpenCV YuNet 의 얼굴 검출·사람 마스크 속도와 결과.
  - 결과: `docs/spike-s4-analysis-engine.md`. 사용자가 이 결과로 "Python 없이 / Python 유지" 를 고른다.
  - 검증: macOS에서 한국어 61.9초·30초, 얼굴·마스크 300프레임, PyAV 제거 진단을 완료했다. E2 경로 선택과 Windows 실기 검증은 남아 있다.

### Codex — E2 분석

기준 문서: [E2 기술 설계](_bmad-output/arch-epic-e2-analysis/arch-epic-e2-analysis.md). 순서대로 진행한다. 완료 조건은 설계 문서의 이야기 표를 따른다.

- [x] **E2-S1 — Python 경로 걷어내기와 네이티브 도구 실행기** (health 계약 변경 포함)
  - 검증: 도구·모델 준비 상태, 하위 프로세스 등록·해제, 작업 API 계약 일치와 E1 테스트를 확인했다.
- [x] **E2-S2 — 오디오와 침묵** (AD-26)
  - 검증: 한글 원본을 ASCII 파일명으로 들인 뒤 합성 WAV의 무음 경계 4개를 ±50 ms 이내에서 찾았고, 오디오 트랙이 없는 영상의 오류도 확인했다.
- [x] **E2-S3 — 받아쓰기** (AD-27, AD-28)
  - 검증: macOS에서 small 모델로 61.92초 음성을 15조각으로 한 번에 처리했다(받아쓰기 3.56초, 문자 오류율 4.71%, S-4에서 전체 파일을 한 번에 처리했을 때 3.26%). 문구 끝 평균 오차는 RMS 보정 후 292.94 ms에서 14.04 ms로 줄었다. E2-S7에서 실촬영 영상으로 최대 조각 길이를 검증한다.
- [x] **E2-S4 — 컷 계획기** (AD-29)
  - 검증: 규칙 6종의 적용·제외 사례, 결과 스키마, 남김·컷의 전체 구간 분할을 검사했다.
- [x] **E2-S5 — 컷 적용과 시간 재배치** (AD-30)
  - 검증: 합성 영상의 프레임과 두 톤을 확인했다. 120프레임이 90프레임으로 줄었고 대본 시각·출력 길이 오차는 각 0 ms였다.
- [x] **E2-S6 — 추적** (AD-31)
  - 검증: 합성 300프레임에서 GPU/CPU 마스크 IoU 0.99686, 외부 요청 시도·차단·성공 0건, 추적 5.21초(영상 10초), 전체 분석 7.23초. Windows 실기는 E2-S8에서 확인한다.
- [x] **E2-S7 — 실제 영상 시험** — medium 기본값 재검증에서 3.642–7.982초를 유지했고 추적은 출력 길이의 0.859배였다. 새 컷 영상은 사용자가 확인한다. [시험 결과](docs/spike-s5-real-footage.md)
- [ ] **E2-S8 — 윈도우 확인** — 사용자 윈도우 실기 필요(Q-E2-2)
  - 실행 안내와 결과 파일 제출 방법은 [Windows 검사 안내서](docs/windows-check.md)를 따른다.

### Codex — E3 렌더 워커와 장면 실행 환경

기준 문서: [E3 기술 설계](_bmad-output/arch-epic-e3-render/arch-epic-e3-render.md). 순서대로 진행한다.

- [x] **E3-S1 — 장면 실행 환경** (AD-33, AD-34)
  - 검증: 기본 자막과 제목의 시각 두 곳에서 반복 픽셀 해시가 일치했고 금지 API가 든 장면은 빌드에 실패했다.
- [x] **E3-S2 — 계획 저장과 검증기** (상위 AD-7)
  - 검증: 규칙 1~6의 통과·거부, 인라인 계획 원본 유지, 검증본 및 경고 전달을 확인했다.
- [x] **E3-S3 — 프레임 캡처 워커** (AD-36, AD-37)
  - 검증: 1080×1920·30 fps 계획의 1,800프레임을 30.78초에 캡처했다. 누락·중복·재시도 0건, 워커 최대 RSS 325.83 MiB.
- [x] **E3-S4 — ffmpeg 합성·인코딩** (AD-38, AD-40)
  - 검증: 마스크 안쪽 뒤 제목 0px, 바깥쪽 13,995px, 앞 제목 양쪽 표시와 1080×1920·30 fps H.264 및 AAC 복사를 확인했다.
- [x] **E3-S5 — 카메라 계산기** (AD-39)
  - 검증: 보간과 가장자리 제한을 확인했다. 격자 간격은 60·90·111·60px로 기대값 대비 최대 오차 0.34%였다.
- [x] **E3-S6 — preview 작업** (AD-42)
  - 검증: 0.8초 장면의 정지 미리보기·완성본 SHA-256이 일치했다. 한눈에보기 JPG와 540×960·15 fps MP4, 20초 합성 렌더의 600프레임을 확인했다.
- [x] **E3-S7 — 실제 촬영본 렌더**
  - 검증: 실제 촬영본 23.467초를 24.322초에 렌더해 OKR-2를 충족했다. 완성 영상은 사용자가 재생해 확인해야 한다. [측정 결과](docs/spike-s6-real-render.md)
  - 후속 검증: 마지막 오인식 3단어만 제거했다. 묶음 자막·노란 강조와 완화된 카메라로 22.767초 영상을 다시 만들었다.
  - 한·영 받아쓰기 검증: 한·영 확률 비교로 마지막 영어 문장을 원어로 받아썼다. S-4 CER은 2.17%로 같았고, 혼합 영어 WER은 73.33%에서 3.33%로 줄었다. [비교 결과](docs/spike-s7-mixed-language.md)
  - 짧은 조각 검증: 1.5초 미만 병합으로 실제 촬영본의 한국어 구절을 복원했다. S-4 CER과 경계 오차, 혼합 영어 WER은 기존과 같다.

### Codex — E4 장면 라이브러리·글꼴·효과음

기준 문서: [E4 기술 설계](_bmad-output/arch-epic-e4-scenes/arch-epic-e4-scenes.md). 순서대로 진행한다.

- [x] **E4-S1 — 글꼴과 룩** (AD-44, AD-45, AD-50)
  - 검증: OFL 원본 9개와 고지문 해시, 4개 룩의 서로 다른 렌더 결과를 확인했다. [자원 검증](docs/e4-scenes-checks.md)
- [x] **E4-S2 — 장면 도구 모음** (AD-43)
  - 검증: 이동 전후 네 룩의 픽셀 해시와 카메라별 키프레임 211개가 일치했다.
- [x] **E4-S3 — 효과음 체계** (AD-46, AD-47)
  - 검증: 자체 합성 WAV 12개, 미등록 파일 빌드 거부, 효과음 시작 오차 약 3ms와 음성 크기 차이 0.01 LU를 확인했다.
- [x] **E4-S4 — 색 보정과 카메라 추가** (AD-48) — 색 보정 픽셀·필터 제한·카메라 재현 시험 3건 통과.
- [x] **E4-S5 — 자막·제목 장면** — 새 장면 6종의 픽셀 재현, 안전 영역, 얼굴 회피, 긴 문구와 선택 번역 검사 통과. 검토 후 강조 자막의 한·영 단어 간격과 줄바꿈 보완.
- [x] **E4-S6 — 표현·강조·권유 장면** — 새 장면 8종의 픽셀 재현, 한·영 긴 문구, 안전 영역과 퀴즈 공개 시각 검사 통과. 검토 후 팔로우 손을 자체 SVG로 교체.
- [x] **E4-S7 — 전체 화면 장면과 미리보기 그림** (AD-49) — 25종의 540px PNG와 1초 WebP 생성. 장면의 글자 범위와 동봉 대체 글꼴 검사 추가.
- [x] **E4-S8 — 장면 모아보기와 사용자 검토** — AD-51·AD-52로 다시 렌더한 A·B와 6초 clean·네 가지 룩 비교 저장. 추적 1,969프레임과 글자 표본 276프레임에서 얼굴 겹침 0건, 뒤 제목 1080×1920 표본 45개 가시율 100%. 추가 검토 후 층 사이 충돌 방지, 자막 아래쪽 우선, 1080 기준 24px 간격 적용. 재렌더 프레임 표본에서 상자 겹침 0건. 사용자 검토 대기.

### Codex — E5 카드뉴스

기준 문서: [E5 기술 설계](_bmad-output/arch-epic-e5-cardnews/arch-epic-e5-cardnews.md)

- [x] **E5-S1 — 카드 체계** (AD-53, AD-54, AD-57) — 덱 저장·검증, 카드 정지 워커와 강조 해석 추가. 장면·계획·덱 시험 통과.
- [x] **E5-S2 — 카드 9종과 템플릿 5개** (AD-55) — 아홉 카드의 PNG 결정성, 긴 한·영 문구 6% 여백과 네 룩 대비 검사 통과.
- [x] **E5-S3 — cardnews 작업** (AD-56) — 다섯 템플릿의 PNG·한눈에보기·캡션 및 기존 덱 재사용과 폴더 중복 이름 검사 통과.
- [x] **E5-S4 — 사용자 검토용 카드뉴스 5편** — 기본 룩 5편과 표현 비교의 추가 룩 3편, 총 45장 내보내기와 전체 한눈에보기 확인. 테스트 108건 통과. 사용자 검토 대기.

### Codex — E6 AI 연결과 자동 구성

기준 문서: [E6 기술 설계](_bmad-output/arch-epic-e6-compose/arch-epic-e6-compose.md)

- [x] **E6-S1 — 공급자 어댑터 4종과 찾기** — 가짜 CLI·HTTP로 응답과 자격 증명 보호 검사 통과.
- [x] **E6-S2 — 구성 요청서와 규칙** — 녹화 응답으로 JSON 복원, 정보 제한과 규칙 위반 검사 통과.
- [x] **E6-S3 — 규칙 기반 구성기** — 고정 대본 20개에서 릴스 계획과 카드뉴스 덱의 검증과 구성 규칙 40/40 통과.
- [x] **E6-S4 — compose 작업** — 작업 API로 공급자 선택·한 번 재시도·대체·취소·새 계획/덱과 정제 기록을 검증.
- [x] **E6-S5 — 평가 묶음과 실측** — Codex 재평가 검증 38/40(95%), 평균 규칙 위반 0.18개. 클린 룩으로 실촬영 릴스와 카드뉴스 재렌더. [수치와 결과](docs/compose-evaluation.md).

### Codex — E7 화면

기준 문서: [E7 기술 설계](_bmad-output/arch-epic-e7-ui/arch-epic-e7-ui.md)

- [x] **E7-S1 — 틀과 연결** — 화면 틀과 새 작업 API, 프로젝트 미디어의 읽기·범위·경로 제한을 검증.
- [x] **E7-S2 — 릴스 1~4단계** — 영상 선택 즉시 분석, 추천값 질문과 컷 다시 만들기, 미리보기 연결.
- [x] **E7-S3 — 릴스 5~6단계** — 편집 대본 보존, 장면·컷·룩 수정, 빠른 재생과 완성 내보내기 검증.
- [x] **E7-S4 — 카드뉴스 흐름** — 템플릿 선택과 릴스 프로젝트의 편집 대본 이어 쓰기, 캡션 복사 확인.
- [x] **E7-S5 — 설정** — 공급자 순서와 동의, 보안 키 마스킹, 결과·받아쓰기 설정 검증.
- [x] **E7-S6 — 실제 사용 검토** — Codex로 촬영본 릴스와 카드뉴스를 만들고 자막과 장면 수정 및 화면 녹화 완료. [검증 기록](docs/ui-review.md).

### Codex — E8 설치·배포

기준 문서: [E8 기술 설계](_bmad-output/arch-epic-e8-install/arch-epic-e8-install.md)

- [ ] **E8-S1 — 내려받기와 준비 화면** (AD-74, AD-75)
- [ ] **E8-S2 — 설치 묶음**
- [ ] **E8-S3 — 고지와 문제 보고** (AD-77, AD-78)
- [ ] **E8-S4 — 서명·공증 파이프라인** (AD-76) — 출시 계정은 사용자 준비
- [ ] **E8-S5 — 자동 업데이트**
- [ ] **E8-S6 — 출시 점검 목록 1회 실행** (AD-80)

### Codex — E9 MCP 어댑터(2단계)

기준 문서: [E9 기술 설계](_bmad-output/arch-epic-e9-mcp/arch-epic-e9-mcp.md)

- [ ] **E9-S1 — 어댑터 서버와 연결** (AD-81, AD-86)
- [ ] **E9-S2 — 작업 도구** (AD-82, AD-83, AD-84)
- [ ] **E9-S3 — 배포 묶음** (AD-85)
- [ ] **E9-S4 — 사용자 검토**

### Claude Code — 설계

- [x] **D-1 — E1 arch-epic** (엔진 호스트와 작업 API)
  - 작업 API 경로와 필드, 작업 상태 저장 방식, `engine.json` 형식, 계획 스키마 초안을 정한다. 기준은 AD-1, AD-2, AD-3, AD-7, AD-9 다.
  - 완료: 2026-12-06. AD-15 ~ AD-23, contract.yaml.
- [x] **D-2 — UX 설계** (E7) — E7 설계 문서의 화면 흐름으로 대신함(릴리컷 질문 순서 기반)
  - Sally(`bmad-agent-ux-designer`)와 화면 흐름을 정한다. 영상 고르기 → 컷 확인 → 효과 → 미리보기 → 완성.
- [x] **D-3a — E2 arch-epic** (2026-12-06 확정, AD-24 ~ AD-32. S-4 결과로 상위 AD-6·AD-10 개정)
- [x] **D-3b — E3 arch-epic** (2026-12-06 확정, AD-33 ~ AD-42. 출력 30fps, 결과 폴더 ~/Movies/short-cut · 동영상\\short-cut)
- [x] **D-3c — E4 arch-epic** (2026-12-06 확정, AD-43 ~ AD-50. 1차 장면 약 20개, 효과음 기본 켬, 기본 룩 clean)
- [x] **D-3d — E5·E6·E7·E8·E9 arch-epic** (2026-12-07 확정. 사용자 지시에 따라 판단이 어려운 부분은 릴리컷 동작 규칙을 따름)
  - D-1 이후 순서대로 진행한다.

### 사용자 확인 필요

- [ ] **Q-1 — Anthropic:** 앱이 사용자가 설치한 Claude Code CLI(`claude -p`)를 부르는 것이 허용되는가? 상업 약관이 필요한가? 영업팀에 문의한다. CLI 공급자 출시 전 필수.
- [ ] **Q-2 — OpenAI:** 유료 앱이 사용자의 `codex exec` 로그인을 써도 되는가? "Sign in with ChatGPT – 요금제 사용" 신청이 필요한가? CLI 공급자 출시 전 필수.
- [ ] **Q-3 — 법률 검토:** ffmpeg LGPL 고지 방식과 H.264 특허. 출시 전 필수.
- [ ] **Q-4 — 제품 이름과 브랜드:** "short-cut" 을 그대로 쓸지 정한다.
- [x] **Q-5 — 한글 글꼴:** (2026-12-06 닫힘: Pretendard, Black Han Sans, LINE Seed Sans KR, SUIT — E4 AD-50) 상업 사용과 앱 내장이 가능한 한글 글꼴을 고른다. E4 착수 전에 정한다.

## 검증·배포

설치·개발 실행·빌드·검사·테스트 명령은 [AGENTS.md](AGENTS.md)의 실행·검증 명령 절을 따른다. 서명·배포 명령은 E8에서 추가한다.
