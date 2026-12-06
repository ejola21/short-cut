---
title: '기술 조사: 로컬 영상 도구를 Claude Desktop 연동으로 낼지, Electron 앱으로 낼지'
type: 'technical'
topic: 'Claude Desktop 연동(MCP·확장·플러그인)과 Electron 단독 앱 비교 — 로컬 영상·카드뉴스 도구 배포 방식'
decision: '비개발자 크리에이터에게 맥·윈도우로 릴리컷 같은 도구를 낼 때 어떤 형태로 만들지'
source: 'native run (웹 조사 3명 + 검증 1명)'
status: complete
preset: 'standard'
validation: 'normal'
claims: {"verified": 7, "unverified": 6}
created: '2026-12-06'
updated: '2026-12-06'
---

# 기술 조사: 로컬 영상 도구를 Claude Desktop 연동으로 낼지, Electron 앱으로 낼지

**이 조사가 돕는 결정:** 비개발자 크리에이터에게 맥·윈도우용으로 릴리컷 같은 도구(로컬 Python 엔진, 몇 분 걸리는 렌더링)를 낼 때 어떤 형태로 만들지.

## 요약

**추천: D. 혼합형으로 가되 순서를 나눈다.** 먼저 Electron 앱(C)을 만들고, 그 엔진을 Claude Desktop·Claude Code 에서도 부를 수 있게 MCP 연결을 두 번째 단계로 붙인다.

이 결론을 이끈 사실은 세 가지다.
1. **Claude Desktop 은 로컬 도구 호출을 약 60초에 끊는다.** 설정으로 늘릴 수 없다는 보고가 있고, 이슈는 "계획 없음"으로 닫혔다 [5]. 오래 걸리는 작업용 MCP `tasks` 를 Desktop 이 지원한다는 근거도 없다 [6][8]. 그래서 몇 분 걸리는 렌더링을 Desktop 대화 안에서 돌리려면 "작업 시작 → 상태 확인" 식으로 쪼개야 한다. 진행 화면은 대화 밖에 있는 편이 낫다.
2. **우리 앱이 사용자의 Claude 구독으로 로그인시키는 것은 금지다** [12]. 사용자가 자기 구독으로 쓰게 하는 합법적인 길은 하나뿐이다. 사용자가 자기 Claude Desktop·Claude Code 에서 우리 로컬 도구를 부르는 것이다. 그래서 "구독과 API 둘 다"라는 요구를 만족하는 후보는 혼합형(D)뿐이다.
3. **Desktop 확장(.mcpb)을 받던 공식 디렉터리는 새 제출을 받지 않는다** [1]. 플러그인에 넣은 로컬 MCP 서버는 일반 채팅에서 무시되고 Cowork·Claude Code 에서만 돈다 [4]. 비개발자에게 "Claude 안에서만" 배포하는 길은 좁고 불안정하다.

**가장 큰 단서:** 점수표의 점수는 조사 근거를 바탕으로 했지만 판단이 들어갔다. 특히 Electron 쪽 개발·운영 비용은 실제 사례 숫자를 찾지 못했다. 혼합형은 두 경로를 함께 유지하는 비용이 들고, 이 부분이 추천에 대한 가장 강한 반론이다.

## 요구 사항과 가중치

사용자가 2026-12-06 에 정한 요구 사항이다.
- **반드시 충족(통과 조건):** 맥과 윈도우를 둘 다 지원한다.
- **가중치를 매긴 기준(합계 100):**
  - 설치·사용 쉬움 35: 사용자는 비개발자 크리에이터이고, 사용자가 가장 중요하다고 고른 기준이다.
  - 오래 걸리는 작업과 미리보기 경험 20
  - 로컬 프로그램 함께 배포하기 15: Python ML 약 2GB, ffmpeg, 브라우저
  - 결제 유연성 15: 사용자 구독과 우리 API 를 둘 다 지원
  - 개발·운영 비용 15

가중치 숫자는 조사 담당이 정했다. 아래 표에서 바꿔 다시 계산하면 된다.

## 후보

- **A. Claude Desktop 확장(.mcpb):** 더블클릭으로 설치하는 로컬 MCP 서버. 사용자는 자기 Claude 구독으로 쓴다.
- **B. Claude 플러그인:** 지금 릴리컷 방식이다. Claude Code 와 Desktop 의 Cowork 에서 로컬 MCP 서버가 돌고, 사용자 구독으로 쓴다.
- **C. Electron 단독 앱:** 화면과 엔진과 AI 를 모두 앱 안에 둔다. AI 비용은 우리 API(서버 경유) 또는 사용자 API 키로 낸다.
- **D. 혼합형:** C 의 앱이 로컬 MCP 도 함께 제공해 Claude Desktop·Claude Code 에서도 같은 엔진을 부르게 한다.

넷 다 맥·윈도우 통과 조건은 만족한다. 다만 A 의 Python 번들은 윈도우에서 문제가 보고돼 있다 [2].

## 1. Claude Desktop 연동

**연결 방식**
- 로컬 MCP 서버를 붙이는 길은 두 가지다.
  - 설정 파일(`claude_desktop_config.json`)을 고치고 앱을 다시 켠다 [9].
  - `.mcpb` 확장 파일을 더블클릭·끌어다 놓기·설정 메뉴로 설치한다 [1]. 확장은 설치 화면에서 권한과 설정 칸을 보여 준다.
- 공식 디렉터리는 확장 등록을 더 받지 않는다. 디렉터리로 배포하려면 플러그인을 쓰라고 한다 [1].
- 디렉터리 밖에서 받은 `.mcpb` 는 자동 업데이트가 되지 않아 사용자가 다시 설치해야 한다 [3].

**Python 엔진을 넣을 때**
- 규격상 Python 서버는 의존성을 모두 번들에 넣거나, `uv` 방식(규격 v0.4 이상)으로 설치 시 내려받는다 [2] (미검증).
- Anthropic 은 Node 를 권하는데, Node 는 Desktop 에 들어 있기 때문이다 [1].
- 윈도우에서 `uv` 가 꾸러미를 설치하는 도중에 연결을 시도해 실패한다는 보고가 있다. 2GB 번들의 실제 사례나 크기 제한은 찾지 못했다 (신뢰도 낮음).

**플러그인**
- Desktop 과 claude.ai 의 Customize > Plugins 에서 설치하고, 한 개당 200MB·5,000파일까지 올릴 수 있다 [4].
- 플러그인 안의 로컬 MCP 서버는 일반 채팅에서 **무시되고**, 사용자 컴퓨터에서 도는 Cowork 와 Claude Code 에서만 동작한다 [4] (검증됨).

**오래 걸리는 작업**
- 로컬 stdio 도구 호출이 약 60초에 `-32001` 로 끊긴다. `MCP_TOOL_TIMEOUT` 도, 설정 파일의 `timeout` 도 무시된다. 같은 호출이 CLI 에서는 끝까지 돈다 [5] (검증됨). 다만 이 이슈 제목은 Desktop 앱의 Code 탭이라, 일반 채팅에서 똑같은지는 따로 보고된 것들(설정 무시, 윈도우 약 4분 차단)로 미루어 볼 뿐이다.
- Desktop 이 MCP `tasks` 를 지원해 달라는 요청은 "계획 없음"으로 닫혔다 [6] (미검증).
- 2026-11-24 변경 기록에 "커넥터가 tasks 를 지원하면 새 채팅에서 백그라운드 작업을 시작할 수 있다"는 문구가 있다 [32]. 로컬 확장에도 해당하는지는 확인하지 못했다.

**결과 보여 주기**
- MCP Apps(대화 안 인터랙티브 화면)는 Desktop 에서 로컬 stdio 서버로도 대화 안에 렌더링된다 [9] (검증됨).
- 다만 앱 도구·진입점·외부 웹은 원격 서버가 필요하다 [9]. 윈도우에서 화면이 안 뜬다는 보고도 있다 [31].
- 도구가 돌려준 그림은 접힌 블록 안에 숨거나 보이지 않는다는 보고가 여럿 있다 [11] (미검증).

## 2. Electron 단독 앱

**Claude 넣기**
- Anthropic 은 다른 회사 앱이 Claude.ai 로그인을 제공하거나, 사용자의 Free·Pro·Max·Ultra 구독으로 요청을 보내는 것을 허용하지 않는다. Agent SDK 로 만든 제품은 API 키를 써야 한다 [12] (검증됨).
- 허용되는 예외는 하나다. 사용자가 **수정하지 않은** Claude Code 프로그램에 자기 구독으로 로그인하는 것이다. 이때 우리가 사용 비용을 대신 내거나 되팔 수는 없다 [12].
- 구독 사용량 안내 문서 [13] 는 "구독으로 로그인한 SDK 사용은 구독 한도에서 빠진다"는 계산 방식을 설명할 뿐이다. 앱 개발자에게 구독 로그인을 허락하는 내용이 아니다 (검증됨).
- 2026-02 에 이 금지가 명확해졌다는 보도가 있다 [30].
- 따라서 Electron 앱의 AI 비용은 둘 중 하나다.
  - 우리 서버를 거쳐 우리 API 로 낸다.
  - 사용자가 자기 API 키를 넣는다.

**API 가격** (100만 토큰당 입력/출력) [14] (미검증)
- Sonnet 5.5 $2/$10
- Haiku 5.5 $0.10/$0.50
- Opus 5.5 $4/$20
- 배치 처리는 50% 할인된다.

**배포와 서명**
- 맥: Apple Developer Program 이 연 $99 이고 공증(notarization)은 무료다 [17]. 앱 안에 넣은 Python 실행 파일과 라이브러리는 하나하나 서명해야 공증이 통과한다 [22].
- 윈도우:
  - EV 인증서로도 SmartScreen 경고를 피할 수 없다. 서명한 앱은 모두 설치가 쌓여 평판이 생길 때까지 경고가 뜬다 [15] (검증됨).
  - Azure Artifact Signing 은 한국 법인도 쓸 수 있고 [16] (검증됨), 기본 요금은 월 $9.99 다.
- 자동 업데이트: electron-builder 는 맥 zip 과 윈도우 NSIS 에서 차등 업데이트를 지원한다 [18]. 2GB 엔진과 모델은 앱 묶음 밖에 두고 따로 받는 편이 안전하다.

**Python 엔진 넣기**
- python-build-standalone 을 앱 리소스에 넣고 하위 프로세스로 띄우는 방식이 검증된 패턴이다 [21].
- 큰 ML 앱은 첫 실행 때 Python 환경과 모델을 내려받는다 [29].
- 위험 요소:
  - 윈도우 사용자 이름이 한글처럼 ASCII 가 아니면 Python 과 ffmpeg 이 깨지는 사례가 있다 [23]. 캐시와 임시 폴더를 ASCII 경로에 둬야 한다.
  - PyInstaller 한 파일 빌드는 백신에 걸리기 쉽다.

**렌더링과 ffmpeg**
- Electron 에 든 Chromium 으로 화면 밖 렌더링이 가능하다 [19]. 그러면 모션 에셋에 Chrome 을 따로 깔 필요가 없어질 수 있다. 다만 페이지가 멈춰 있으면 프레임이 나오지 않아서, 프레임 단위로 정확한 렌더링이 되는지는 검증하지 못했다.
- ffmpeg 기본 빌드는 LGPL 이지만 libx264 는 GPL 이라, LGPL 을 지키는 앱에는 넣을 수 없다 [20] (미검증). 하드웨어 인코더(VideoToolbox, Media Foundation)나 OpenH264 가 대안이다 (미확인).

## 3. 공통 규격과 혼합형 사례

**MCP 규격**
- 최신 개정은 2026-07-28 이다. 세션이 없어졌고(stateless), `tasks` 는 확장(`io.modelcontextprotocol/tasks`)으로 빠졌다 [7][8].
- 규격 스스로 "많은 클라이언트가 몇 초 넘으면 끊는다"며 작업 번호 방식을 권한다 [8].
- sampling 은 폐기 예정이다. 서버 쪽에서 LLM API 를 직접 부르라고 한다 [7].

**MCP Apps 를 띄우는 호스트**
- Claude 웹, Claude Desktop, VS Code Copilot 등이 표시한다. Claude Code 와 Cursor 는 목록에 없다 [10].
- 공식 예제에 영상 리소스 서버가 있다 [10].

**혼합형 사례**
- Figma: 데스크톱 앱이 켜져 있는 동안 `127.0.0.1:3845` 에 로컬 HTTP MCP 를 연다. 지금은 원격 서버를 먼저 권한다. 방화벽 때문에 연결이 안 된다는 불만이 있다 [24].
- Blender MCP: 앱 애드온이 소켓을 열고, Claude Desktop 이 띄운 stdio 서버가 그 소켓으로 전달한다. 앱이 먼저 켜져 있어야 하고, GUI 로 실행한 클라이언트는 셸 PATH 를 못 물려받는다 [25].

**원격 커넥터**
- Claude 의 원격 커스텀 커넥터는 **Anthropic 서버에서** 접속한다. 그래서 사용자 컴퓨터의 localhost 엔진에는 닿지 않는다 [26] (미검증).

**경쟁 도구**
- Descript 와 OpusClip 은 클라우드 제품이다. 자기 앱이나 웹을 그대로 두고 원격 MCP 를 부가 기능으로 붙였다 [27][28].

## 후보 비교표

점수는 1~5 이고, 가중 합계는 500점 만점을 100점으로 환산했다.

| 기준 (가중치) | A. Desktop 확장 | B. Claude 플러그인 | C. Electron 단독 | D. 혼합형 |
|---|---|---|---|---|
| 설치·사용 쉬움 (35) | 3 — 더블클릭 설치지만 2GB Python 번들은 검증되지 않았고, 업데이트는 다시 설치해야 함 [1][2][3] | 3 — Desktop 에서 플러그인을 올리면 되지만 일반 채팅에서는 안 되고, Cowork·Claude Code 를 써야 함 [4] | 4 — 설치 프로그램 하나에 첫 실행 때 내려받기. 윈도우 첫 경고가 있음 [15][29] | 4 — C 와 같고, Claude 연결은 원하는 사람만 추가로 함 |
| 오래 걸리는 작업·미리보기 (20) | 2 — 60초에 끊기고 tasks 미지원. 대화 안 화면(MCP Apps)은 가능 [5][6][9] | 2 — Cowork 도 60초 보고가 있고, CLI 는 가능하지만 비개발자용이 아님 [5] | 5 — 진행 막대와 영상 미리보기를 우리가 직접 만듦 | 5 — 앱 안에서는 C 와 같고, Claude 쪽은 작업 번호로 확인 |
| 로컬 프로그램 배포 (15) | 2 — 번들 크기와 윈도우 uv 문제. ffmpeg·브라우저는 따로 필요 [2] | 3 — 지금 릴리컷처럼 준비 스크립트로 해결하지만 터미널 성격이 남음 | 4 — 우리가 모두 통제. 대신 서명과 한글 경로 대응이 필요 [22][23] | 4 — C 와 같음 |
| 결제 유연성 (15) | 3 — 사용자 구독만 가능 | 3 — 사용자 구독만 가능 | 3 — 우리 API 나 사용자 키만 가능하고, 구독 로그인은 금지 [12] | 5 — 앱은 API·사용자 키로, Claude 연결은 사용자 구독으로 |
| 개발·운영 비용 (15) | 4 — 엔진 재사용, 화면 없음 | 5 — 이미 있는 방식 | 2 — 화면, AI 연동, 결제 서버, 서명, 업데이트를 다 만들어야 함 (사례 숫자 없음) | 1 — C 에 MCP 경로 유지 비용까지 더해짐 |
| **합계 (100점 환산)** | **56** | **62** | **75** | **78** |

가중치를 바꾸면 결과도 달라진다.
- 개발·운영 비용 가중치를 35 로 올리고 설치·사용 쉬움을 15 로 내리면 C 와 D 의 차이가 거의 없어진다.
- 결제 유연성을 빼면 C 가 앞선다.

## 결론

**추천: D. 혼합형으로 가되 순서를 나눈다.**
1. **1단계 (= C):** Electron 앱을 만든다. 렌더링 엔진은 앱과 분리된 로컬 서비스로 둔다. 서비스는 작업 시작, 상태, 결과, 취소 네 가지 요청을 받는다. AI 는 우리 서버를 거친 API 와 사용자 API 키를 둘 다 지원한다.
2. **2단계:** 같은 엔진 서비스 위에 얇은 MCP 어댑터를 붙인다. 이 어댑터를 `.mcpb` 확장이나 Claude Code 플러그인으로 배포하면, Claude 구독자는 자기 Claude 에서 같은 엔진을 쓸 수 있다. 도구는 몇 초 안에 돌려주는 형태(작업 번호 → 상태 확인)로 만들어 60초 제한을 피한다.

**2위는 C(Electron 단독)다.** 다음 경우에는 C 가 낫다.
- 구독 사용자 지원이 꼭 필요하지 않을 때
- 개발 인력이 적어 경로를 하나만 유지해야 할 때

D 의 2단계는 나중에 붙여도 되므로, C 로 시작해도 잃는 것이 없다.

**D 에 대한 가장 강한 반론**
- 두 경로를 함께 유지하면 테스트와 지원 부담이 커진다.
- Figma 도 로컬 데스크톱 MCP 보다 원격 서버를 먼저 권하는 쪽으로 바뀌었다. 방화벽과 포트 문제가 실제로 생겼기 때문이다 [24].
- Desktop 의 60초 제한과 그림 표시 문제 [5][11] 가 계속되면, Claude 쪽 경험은 "앱에서 확인하세요" 수준에 머문다.

**되돌리기 쉬운 장치**
- 엔진을 작업 API 를 가진 로컬 서비스로 분리해 두면 화면(Electron)과 MCP 를 어느 쪽이든 붙이거나 뗄 수 있다.
- 처음에는 맥 하나, 사용자 키(BYOK) 방식으로 소수에게 시범 배포해 설치 실패율을 먼저 잰다.

**A 가 이기는 조건:** Anthropic 이 Desktop 도구 시간 제한을 늘리거나 tasks 를 지원하고, 화면 개발 인력이 전혀 없을 때.

## 여러 조사를 합쳐야 보이는 것

- **결제 정책이 형태를 정한다.** "구독도 API 도"라는 요구는 기술보다 Anthropic 정책 [12] 때문에 혼합형으로만 풀린다. 사용자의 Claude 가 우리 도구를 부르는 것은 허용되고, 우리 앱이 사용자 Claude 로 로그인하는 것은 금지다.
- **오래 걸리는 작업 문제는 어디서나 같다.** 규격 [8] 도, Desktop [5] 도, OpenAI 터널(120초)도 "도구는 짧게, 작업은 번호로"를 요구한다. 지금 릴리컷은 도구 호출 하나가 렌더링이 끝날 때까지 최대 1시간 기다리는 구조라, 어떤 후보를 고르든 엔진 쪽을 작업 큐로 바꿔야 한다.
- **Electron 의 Chromium 은 모션 에셋의 Chrome 의존을 없앨 기회다.** 지금은 사용자 컴퓨터에 Chrome 이 있어야 하는데, 앱 안 Chromium 으로 바꾸면 그 요구가 사라진다. 다만 프레임 단위로 정확한 렌더링은 검증이 필요하다 [19].

## 남은 질문

- **Desktop 일반 채팅의 실제 시간 제한과 진행 알림 처리:** 공식 문서가 없다. 현재 버전으로 맥·윈도우에서 직접 시험해야 한다.
- **2GB Python 번들 `.mcpb` 가 실제로 설치·동작하는가:** 사례를 찾지 못했다. 시험 번들로 확인해야 한다.
- **Electron 화면 밖 렌더링으로 모션 에셋을 정확히 프레임 단위로 뽑을 수 있는가:** `beginFrameSubscription` 이나 가상 시간으로 시험해야 한다.
- **LGPL ffmpeg 와 하드웨어 인코더로 화질과 속도가 충분한가.** 상용 배포 전에 법률 검토도 필요하다.
- **사용자 구독 쪽 상업 조건:** 수정하지 않은 Claude Code 를 앱이 띄우는 방식은 상업 약관이 필요하다 [12]. 이 길을 쓰려면 Anthropic 에 문의해야 한다.
- **Electron 앱 개발·운영 비용:** 실제 사례 숫자를 찾지 못했다.

## 출처

| # | 뒷받침하는 내용 | 발행처 | 발행일 | 접근일 | 신뢰도 |
|---|---|---|---|---|---|
| [1] | .mcpb 설치 방식, 디렉터리 제출 중단, Node 권장 | [Anthropic — MCPB docs](https://claude.com/docs/connectors/building/mcpb.md) | 날짜 없음(현행) | 2026-12-06 | 높음 |
| [2] | MCPB 규격: Python 의존성 번들, uv 타입 v0.4 | [MCP project — MANIFEST.md](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md) | 2025-12-02 | 2026-12-06 | 중간 |
| [3] | 비공식 배포 확장은 다시 설치해야 업데이트 | [Anthropic 지원 — 로컬 MCP 시작하기](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) | 날짜 없음 | 2026-12-06 | 높음 |
| [4] | 플러그인 로컬 MCP: Chat 무시, Cowork·Code 동작, 200MB | [Anthropic — plugins platform support](https://claude.com/docs/plugins/platform-support.md) | 날짜 없음 | 2026-12-06 | 높음 |
| [5] | Desktop 약 60초 도구 호출 차단, 설정 무시, 계획 없음으로 닫힘 | [GitHub — anthropics/claude-code #63379](https://github.com/anthropics/claude-code/issues/63379) | 2026-05-28 | 2026-12-06 | 중간 |
| [6] | Desktop tasks 지원 요청 계획 없음으로 닫힘 | [GitHub — anthropics/claude-code #52137](https://github.com/anthropics/claude-code/issues/52137) | 2026-04-22 | 2026-12-06 | 중간 |
| [7] | MCP 2026-07-28 개정: stateless, sampling 폐기 예정 | [MCP — specification changelog](https://modelcontextprotocol.io/specification/latest/changelog) | 2026-07-28 | 2026-12-06 | 높음 |
| [8] | tasks 확장, 작업 번호 방식의 근거 | [MCP — tasks](https://modelcontextprotocol.io/specification/draft/basic/utilities/tasks) | 날짜 없음(draft) | 2026-12-06 | 높음 |
| [9] | MCP Apps 가 Desktop 로컬 stdio 로 대화 안에 렌더링, 원격 필요 기능 | [Anthropic — MCP Apps getting started](https://claude.com/docs/connectors/building/mcp-apps/getting-started.md) | 날짜 없음 | 2026-12-06 | 높음 |
| [10] | MCP Apps 규격, 지원 호스트, 영상 예제 | [MCP — Apps overview](https://modelcontextprotocol.io/extensions/apps/overview.md) | 날짜 없음 | 2026-12-06 | 높음 |
| [11] | Desktop 에서 도구 반환 그림이 숨거나 안 보임 | [GitHub — anthropics/claude-code #53256](https://github.com/anthropics/claude-code/issues/53256) | 2026-04 | 2026-12-06 | 낮음 |
| [12] | 다른 회사 앱의 구독 로그인 금지, API 키 사용, Claude Code 예외 | [Anthropic — Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) | 날짜 없음 | 2026-12-06 | 높음 |
| [13] | 구독 로그인 SDK 사용량 계산 방식 | [Anthropic 지원 — Agent SDK with your Claude plan](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) | 2026-10-30 | 2026-12-06 | 높음 |
| [14] | API 가격 | [Anthropic — pricing](https://platform.claude.com/docs/en/about-claude/pricing) | 날짜 없음 | 2026-12-06 | 중간 |
| [15] | EV 인증서도 SmartScreen 평판 필요 | [Microsoft Learn — SmartScreen reputation](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) | 2026-08-17 | 2026-12-06 | 높음 |
| [16] | Artifact Signing 한국 법인 사용 가능 | [Microsoft Learn — Artifact Signing quickstart](https://learn.microsoft.com/azure/artifact-signing/quickstart) | 2026-11-20 | 2026-12-06 | 높음 |
| [17] | Apple $99/년, 공증 무료 | [Apple Developer Forums](https://developer.apple.com/forums/thread/746992) | 날짜 없음 | 2026-12-06 | 중간 |
| [18] | electron-builder 자동·차등 업데이트 | [electron.build — auto update](https://www.electron.build/docs/features/auto-update) | 날짜 없음 | 2026-12-06 | 높음 |
| [19] | Electron 화면 밖 렌더링 방식과 한계 | [Electron — offscreen rendering](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering) | 날짜 없음 | 2026-12-06 | 높음 |
| [20] | ffmpeg LGPL/GPL, libx264 는 GPL | [FFmpeg — legal](https://ffmpeg.org/legal.html) | 날짜 없음 | 2026-12-06 | 중간 |
| [21] | Electron 에 python-build-standalone 넣기 | [Simon Willison — Python inside Electron](https://til.simonwillison.net/electron/python-inside-electron) | 날짜 없음 | 2026-12-06 | 중간 |
| [22] | 내장 Python 바이너리 하나하나 서명해야 공증 통과 | [Apple Developer Forums](https://developer.apple.com/forums/thread/765679) | 날짜 없음 | 2026-12-06 | 중간 |
| [23] | ASCII 아닌 윈도우 사용자 이름 문제 | [CPython — bpo-45176](https://bugs.python.org/issue45176) | 날짜 없음 | 2026-12-06 | 중간 |
| [24] | Figma 데스크톱 로컬 MCP, 원격 우선 권고, 방화벽 문제 | [Figma — local server installation](https://developers.figma.com/docs/figma-mcp-server/local-server-installation) | 날짜 없음 | 2026-12-06 | 중간 |
| [25] | Blender MCP 앱 소켓 + stdio 중계, PATH 문제 | [GitHub — ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | 날짜 없음 | 2026-12-06 | 중간 |
| [26] | 원격 커스텀 커넥터는 Anthropic 서버에서 접속 | [Anthropic 지원 — custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | 날짜 없음 | 2026-12-06 | 낮음 |
| [27] | Descript 원격 MCP | [Descript — MCP](https://help.descript.com/api-and-mcp/mcp) | 날짜 없음 | 2026-12-06 | 낮음 |
| [28] | OpusClip 원격 MCP | [OpusClip — MCP](https://www.opus.pro/mcp) | 날짜 없음 | 2026-12-06 | 낮음 |
| [29] | 첫 실행 때 Python 환경·모델 내려받는 데스크톱 앱 | [GitHub — Lightricks/LTX-Desktop](https://github.com/Lightricks/LTX-Desktop) | 날짜 없음 | 2026-12-06 | 낮음 |
| [30] | 2026-02 서드파티 구독 사용 금지 명확화 보도 | [The Register](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access) | 2026-02-20 | 2026-12-06 | 중간 |
| [31] | 윈도우 Desktop 에서 MCP Apps 화면 안 뜸 보고 | [GitHub — ext-apps #671](https://github.com/modelcontextprotocol/ext-apps/issues/671) | 2026-05-27 | 2026-12-06 | 낮음 |
| [32] | 2026-11-24 백그라운드 작업 관련 변경 | [Anthropic — changelog](https://claude.com/changelog) | 2026-11-24 | 2026-12-06 | 낮음 |

## 다시 확인할 시점

빨리 바뀌는 내용은 다시 확인할 날짜가 정해져 있다.
- 3개월 기준 (2027-03 이전): Desktop 시간 제한, tasks 지원, 그림 표시, MCPB·플러그인 동작, Anthropic 구독 정책, API 가격
- 6개월 기준: 서명·SmartScreen 정책

가장 이른 재확인 날짜는 2027-03-06 이다. 그 전에라도 Desktop 버전이 바뀌면 시간 제한부터 다시 시험한다. 선택 보고서는 두 분기가 지나면 행동하기 전에 새로 확인해야 한다. 다시 확인하려면 Refresh 를, 더 깊이 보려면 Deepen 을 쓴다.
