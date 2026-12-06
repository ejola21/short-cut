---
title: "E8 설치·첫 실행·업데이트·서명 기술 설계"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
category: delivery
status: final
created: "2026-12-07"
updated: "2026-12-07"
sources: ["_bmad-output/arch-spine-short-cut/arch-spine-short-cut.md", "_bmad-output/arch-epic-e2-analysis/arch-epic-e2-analysis.md", "_bmad-output/research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md", "docs/windows-check.md"]
---

# E8 설치·첫 실행·업데이트·서명 기술 설계

## 목차

- [맥락과 물려받은 뼈대](#맥락과-물려받은-뼈대)
- [이야기 사이 계약](#이야기-사이-계약) — 설치 묶음, 내려받기 목록, 준비 화면, 업데이트
- [불변 조건과 결정](#불변-조건과-결정) — AD-74 ~ AD-80
- [사용자가 해야 할 일](#사용자가-해야-할-일)
- [뼈대 영향과 미룬 것](#뼈대-영향과-미룬-것)

## 맥락과 물려받은 뼈대

상위 결정:
- 모델은 첫 실행 때 내려받기(AD-10 개정), 한글 경로 회피(AD-11)
- LGPL ffmpeg(AD-12), 모든 실행 파일 서명(AD-13)
- 네이티브 도구 빌드(E2 AD-32), 글꼴 OFL 원본(E4 AD-50)
- 효과음 출처 기록(E4 AD-46)

목표: 설치 시작부터 첫 완성 영상까지 30분 이내(OKR-1). 비개발자 설치(INV-2).

근거:
- [배포 방식 비교 조사](../research-claude-desktop-vs-electron-delivery-for/research-claude-desktop-vs-electron-delivery-for.md)의 서명·SmartScreen·자동 업데이트 항목
- [윈도우 점검 안내](../../docs/windows-check.md). 윈도우 실기 결과는 아직 없다.

## 이야기 사이 계약

### 설치 묶음

| 넣는 것 | 크기(대략) | 비고 |
|---|---|---|
| Electron 앱(엔진 호스트, 화면, 렌더 워커) | 맥 265 MB / 윈도우 375 MB | S-4 측정 |
| LGPL ffmpeg·ffprobe 와 공유 라이브러리 | 약 30~60 MB | E2 `tools/native` 빌드 |
| whisper-cli | 약 8~15 MB | 맥 Metal, 윈도우는 E2-S8 결과로 CPU/Vulkan |
| MediaPipe 웹 WASM·모델 | 약 31 MB | E2 |
| 글꼴(OFL 원본) | 약 14 MB | E4 |
| 효과음 | 약 0.5 MB | E4 |
| 장면 목록·미리보기 그림 | 약 3 MB | E4 |

- 설치 파일 형식: 맥 `dmg`(첫 설치)와 `zip`(자동 업데이트), 윈도우 NSIS `exe`(사용자 단위 설치, 관리자 권한 없음).
- whisper 모델은 넣지 않는다(AD-74).

### 내려받기 목록 (`downloads.json`, 앱에 들어 있음)

```json
{
  "schemaVersion": 1,
  "items": [
    { "id": "whisper-medium", "url": "https://huggingface.co/ggerganov/whisper.cpp/resolve/<고정 커밋>/ggml-medium.bin",
      "bytes": 1533763059, "sha256": "<값>", "license": "MIT", "required": true },
    { "id": "whisper-small", "url": "…/ggml-small.bin", "bytes": 487601967, "sha256": "<값>", "license": "MIT", "required": false }
  ]
}
```

- 주소는 고정 커밋(S-4 에서 쓴 `5359861c`)을 가리킨다. 해시가 맞지 않으면 파일을 지우고 실패로 처리한다.
- 대체 주소(우리 정적 서버)를 두 번째 `mirrors` 로 둘 수 있다. 1차는 공식 주소만 쓴다. [ASSUMPTION]

### 준비 화면 (첫 실행)

1. 디스크 여유 공간을 확인한다(모델 크기 + 2 GB). 부족하면 안내하고 멈춘다.
2. 데이터 폴더 경로를 확인한다(AD-11). 한글이 있으면 ASCII 대체 위치를 쓰고, 쓰기에 실패하면 사용자에게 다른 위치를 고르게 한다.
3. 기본 모델(medium)을 내려받는다. 진행률, 남은 시간, 일시 정지·이어받기를 제공한다(HTTP Range).
4. 자체 점검 작업(`selftest`)과 짧은 합성 영상 분석으로 도구가 도는지 확인한다.
5. 끝나면 첫 화면으로 간다. 모델을 받는 동안에도 화면 둘러보기는 할 수 있다. 분석은 모델이 준비된 뒤에 시작한다.

### 자동 업데이트

- electron-builder 자동 업데이트를 쓴다. 차등 업데이트는 맥 `zip`, 윈도우 NSIS 다.
- 업데이트 정보는 우리 정적 서버의 `latest.yml` 이다. 단계적 배포(`stagingPercentage`)를 쓴다.
- 모델은 앱 업데이트에 포함하지 않는다. 앱 새 버전의 `downloads.json` 이 다른 모델을 요구하면 준비 화면이 그것만 받는다.

## 불변 조건과 결정

### AD-74 — 모델은 공식 고정 주소에서 받고 해시로 확인한다
- **Binds:** E2, E8
- **Prevents:** 설치 파일이 1.5 GB 넘게 커지는 문제. 받은 모델이 바뀌거나 깨진 것을 모르는 문제.
- **Rule:**
  - 엔진 호스트는 `downloads.json` 의 고정 주소에서 모델을 받는다.
  - 받는 동안에는 `.part` 파일에 쓰고, SHA-256 이 맞을 때만 이름을 바꾼다.
  - 받기를 멈춘 뒤 다시 시작하면 HTTP Range 로 이어받는다.
  - 엔진 호스트는 `health.runtime.models` 에 상태를 보고한다(E2 계약).

### AD-75 — 윈도우 설치는 사용자 단위이고 관리자 권한을 요구하지 않는다
- **Binds:** E8
- **Prevents:** 회사·학교 PC 에서 설치가 막히는 문제, UAC 경고로 비개발자가 멈추는 문제.
- **Rule:** NSIS 설치는 `%LOCALAPPDATA%\Programs\short-cut` 에 사용자 단위로 한다. 한글 경로 대체 위치(AD-11)는 쓰기 시험에 실패하면 사용자에게 폴더를 고르게 한다.

### AD-76 — 앱에 든 모든 실행 파일과 라이브러리를 서명하고, 서명 검사를 빌드에서 한다
- **Binds:** E8
- **Prevents:** 공증 실패, 윈도우 백신 오탐, 일부 파일만 서명된 설치 파일.
- **Rule:**
  - 맥은 Developer ID 로 ffmpeg·whisper-cli·dylib 까지 서명한다(hardened runtime, secure timestamp). 이어서 앱을 공증하고 스테이플한다.
  - 윈도우는 Azure Artifact Signing 으로 exe·dll 을 모두 서명한다.
  - 빌드 단계는 서명되지 않은 실행 파일이 있으면 실패한다(`codesign --verify --deep --strict`, `signtool verify /pa`).

### AD-77 — 고지 화면은 빌드할 때 출처 기록에서 만든다
- **Binds:** E4, E8
- **Prevents:** 글꼴·ffmpeg·효과음·모델의 라이선스 고지가 빠지는 문제.
- **Rule:**
  - 빌드 단계는 다음 출처에서 `notices.html` 을 만든다.
    - `packages/scenes/_fonts/sources.json`
    - `packages/sounds/sources.json`
    - `native/manifest.json`
    - `downloads.json`
    - npm 의존성 라이선스 목록
  - 앱의 설정 → 정보 화면이 이 파일을 연다.
  - LGPL ffmpeg 는 빌드 설정 줄과 소스 주소를 함께 적는다.

### AD-78 — 로그와 오류 보고는 사용자 컴퓨터에만 남고, 보낼 때는 사용자가 직접 보낸다
- **Binds:** E1, E7, E8
- **Prevents:** 대본·경로 같은 개인 정보가 동의 없이 밖으로 나가는 문제.
- **Rule:**
  - 원격 사용 통계와 자동 오류 전송은 없다(뼈대 결정).
  - 설정 → 정보의 "문제 보고 파일 만들기"는 최근 로그와 환경 정보를 zip 하나로 묶는다. 이때 대본 본문, 파일 이름, 사용자 이름은 지운다.
  - 사용자는 이 파일을 직접 보낸다.

### AD-79 — 제거해도 사용자 프로젝트와 결과물은 남는다
- **Binds:** E8
- **Prevents:** 앱 제거로 만든 영상이 사라지는 문제.
- **Rule:** 제거 프로그램은 앱 파일만 지운다. 데이터 폴더의 모델은 "모델도 지울까요?"를 물어 지운다. 프로젝트와 결과 폴더는 지우지 않는다.

### AD-80 — 출시 전 점검 목록을 통과해야 출시 빌드를 올린다
- **Binds:** all
- **Prevents:** 윈도우·한글 경로·서명 문제를 사용자가 먼저 발견하는 문제.
- **Rule:** 출시 점검 목록은 다음과 같다.
  - 맥과 윈도우 각각 깨끗한 계정과 한글 이름 계정에서 설치 → 모델 받기 → 촬영본 1개로 릴스·카드뉴스 완성까지
  - 서명·공증 검사
  - 고지 화면
  - AI 평가 관문(E6)
  - CLI 공급자 확인 기록(E6 AD-62)

  결과는 `docs/release/<버전>.md` 에 기록한다.

## 사용자가 해야 할 일

출시 빌드에는 다음 계정이 필요하다. 개발 빌드에는 필요 없다.
- **Apple Developer Program:** 연 $99. 맥 서명과 공증에 쓴다.
- **Azure Artifact Signing:** 월 $9.99, 한국 법인 사용 가능. 윈도우 서명에 쓴다.
- **정적 파일 서버:** 업데이트 정보와 설치 파일을 둔다. 예: GitHub Releases, S3, Cloudflare R2.
- **윈도우 실기 점검:** [windows-check.md](../../docs/windows-check.md) 결과 파일을 보낸다.

## 뼈대 영향과 미룬 것

**상위 문서에 반영할 것**
- 뼈대 "구조 씨앗과 운영"의 배포 항목을 이 문서로 구체화한다. 충돌은 없다.

**이 묶음의 이야기**

| id | 이야기 | 완료 조건 |
|---|---|---|
| E8-S1 | **내려받기와 준비 화면:** `downloads.json`, 이어받기·해시(AD-74), 디스크 확인, 한글 경로 대체(AD-11, AD-75), 준비 화면 | 끊었다 이어받기 시험, 해시 불일치 시험 |
| E8-S2 | **설치 묶음:** electron-builder 설정, 네이티브 도구·글꼴·효과음·WASM 넣기, 맥 dmg/zip, 윈도우 NSIS(사용자 단위) | 서명 없는 개발 설치 파일이 깨끗한 맥 계정에서 동작 |
| E8-S3 | **고지와 문제 보고:** `notices.html`(AD-77), 문제 보고 zip(AD-78) | 고지 누락 검사, 개인 정보 제거 시험 |
| E8-S4 | **서명·공증 파이프라인:** 서명 검사(AD-76). 계정이 생기면 실제 서명 | 계정 없이도 검사 단계 동작, 계정 준비 후 공증 통과 |
| E8-S5 | **자동 업데이트:** `latest.yml`, 단계적 배포, 모델 별도 | 이전 버전 → 새 버전 업데이트 시험(로컬 서버) |
| E8-S6 | **출시 점검 목록 1회 실행:** AD-80 목록을 맥에서 실행, 윈도우는 사용자 점검 결과로 | `docs/release/0.1.0.md` |

**미룬 것**
- 앱 스토어 배포(Mac App Store, Microsoft Store): 2차
- 대체 다운로드 서버: 공식 주소 문제가 생기면
