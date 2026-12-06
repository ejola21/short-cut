---
title: '코드 조사: 릴리컷 로컬 플러그인 내부 구조'
type: codebase
ask: |-
  설치된 릴리컷 로컬 플러그인(reelycut-local 0.2.7)이 내부에서 어떻게 동작하는지 조사한다. 대상은 도구 서버, 컷편집과 받아쓰기, plan JSON 에서 릴스를 렌더링하는 과정, 자막·효과·룩·효과음, 자동 구성, 모션 에셋, 카드뉴스, 그리고 실행 환경에 기대는 부분(설치, 결과 전달, 오래 걸리는 작업)이다. 읽기만 한다. 라이선스가 UNLICENSED 라서 코드는 가져다 쓰지 않는다.
repository: '/private/tmp/claude-501/-Users-root1-Documents-workspace-ejola21-short-cut/30e70ea7-4b1c-466f-9299-0365fc3245af/scratchpad/reelycut-0.2.7'
commit: '2840ecf4e566816ecc3403633e0c1cece400a126'
branch: 'master (~/.claude/plugins/cache/reelycut/reelycut-local/0.2.7 를 임시 폴더에 복사한 스냅샷)'
status: complete
validation: 'normal'
claims: {"disputed": 1, "verified": 25}
created: '2026-12-06'
updated: '2026-12-06'
---

# 코드 조사: 릴리컷 로컬 플러그인 내부 구조

## 질문

1. (how) 도구 서버는 어떻게 실행되고, 도구를 어떻게 노출해 실제 작업 코드로 연결하나? 필요한 외부 프로그램과 Python 꾸러미는 무엇인가?
2. (how) 컷편집은 어떻게 동작하나? 받아쓰기 모델과 라이브러리, 침묵·더듬음 기준, 결과 파일은?
3. (how) 릴스 plan(JSON)은 어떻게 완성 영상이 되나? plan 형식, 렌더링 단계, ffmpeg 사용 방식은?
4. (how) 자막, 화면 효과, 효과 세트, 룩, 효과음은 어떻게 정의되고 적용되나?
5. (how) 자동 구성은 어떻게 동작하나? compose_brief, 자동 plan 생성, fit_video 의 얼굴 검출과 세로 화면 맞추기는?
6. (how) 모션 에셋은 어떻게 목록화되고 장면으로 렌더링되나? Chrome 은 어떤 역할을 하나?
7. (how) 카드뉴스는 템플릿 JSON 에서 PNG 와 한눈에보기 그림까지 어떻게 만들어지나?
8. (how) 코드는 실행 환경의 어디에 기대나? (플러그인 정의 파일, 플러그인 루트 변수, 안내 문서, 서버 시작, 환경 변수, 고정된 홈 폴더 경로)
9. (how) 도구마다 무엇을 돌려주나? 확인 그림은 어떻게 전달되고, show_catalog 는 브라우저를 어떻게 여나?
10. (how) 첫 준비는 어떻게 진행되나? (venv, 내려받기, ready 표시 파일, check_setup, 운영체제별 분기)
11. (how) 오래 걸리는 작업은 어떻게 동작하나? (기다림, 진행 상황, 시간 제한, 동시 실행)

플러그인 폴더에는 git 이력이 없다. 그래서 `__pycache__` 와 `.in_use` 만 빼고 그대로 임시 git 저장소에 복사했다. 모든 출처는 그 스냅샷 커밋 `2840ecf` 기준이다. 조사 담당에게는 질문만 넘겼고 조사 목적은 알리지 않았다.

## 1. 도구 서버의 실행, 노출, 연결

실행 환경은 `bash ${CLAUDE_PLUGIN_ROOT}/run/start.sh` 로 서버를 띄운다 `.mcp.json:3-6 (mcpServers) @ 2840ecf`. `start.sh` 는 `DATA=${RC_HOME:-$HOME/.reelycut}` 를 정하고 venv 의 Python 을 고른다. 그 Python 이 없거나 `$DATA/ready` 내용이 `run/requirements.txt` 의 sha256 과 다르면 준비 안내를 내고 exit 1 로 끝난다 `run/start.sh:5-14 (start.sh) @ 2840ecf`. 통과하면 `RC_WORK`, `MOTION_CACHE`, `MOTION_PY`, `PYTHONUNBUFFERED`, `PYTHONUTF8` 를 내보내고 `scripts/mcp_server.py` 를 `exec` 한다 `run/start.sh:15-25 (start.sh) @ 2840ecf`.

서버는 `mcp.server.mcpserver` 의 `MCPServer("cardnews-reels", instructions=…)` 다. `@mcp.tool()` 함수의 시그니처와 docstring 이 그대로 도구 스키마가 된다 `scripts/mcp_server.py:17-32 (mcp) @ 2840ecf`. 통신은 stdio 로 한다 `scripts/mcp_server.py:260-263 (__main__) @ 2840ecf`. 등록된 도구는 16개다: check_setup, list_cardnews_templates, cardnews_new, cardnews_make, list_reel_effects, list_motion_assets, show_catalog, list_reel_sets, cut_edit, transcript, compose_brief, fit_video, reel_new, graphic_reel_new, reel_check, reel_make.

연결 방식:
- 하위 프로세스를 띄우는 도구는 모두 `_run` 을 거친다. `_run` 은 `subprocess.run(cwd=ROOT, capture_output, timeout=1800)` 을 부르고, `W0000`·`WARN` 줄을 지우며, 0 이 아닌 종료 코드면 `RuntimeError` 를 낸다 `scripts/mcp_server.py:35-39 (_run) @ 2840ecf`.
  - cut_edit → `scripts/cut_edit.py` `scripts/mcp_server.py:151-155 (cut_edit) @ 2840ecf`
  - fit_video → `reels.py fit` `scripts/mcp_server.py:191-194 (fit_video) @ 2840ecf`
  - reel_new → `reels.py new` `scripts/mcp_server.py:198-202 (reel_new) @ 2840ecf`
  - reel_check → `reels.py check` `scripts/mcp_server.py:233-248 (reel_check) @ 2840ecf`
  - reel_make → `reels.py make` `scripts/mcp_server.py:252-257 (reel_make) @ 2840ecf`
  - cardnews_new / cardnews_make → `cardnews.py new|make` `scripts/mcp_server.py:80-95 (cardnews_make) @ 2840ecf`
- 서버 안에서 바로 처리하는 도구: list_reel_effects, list_reel_sets, compose_brief 는 `rx_presets` 를 불러 쓴다. list_motion_assets 와 graphic_reel_new 는 `모션에셋/catalog.json` 을 읽는다. transcript 는 `<영상>_cut.json` 을 읽는다. show_catalog 는 `webbrowser.open` 을 부른다 `scripts/mcp_server.py:111-141 (show_catalog) @ 2840ecf`.
- `motion` 효과는 `$MOTION_PY`(없으면 `python3`, 그다음 `sys.executable`)로 `scripts/motion_render.py` 를 띄운다 `scripts/rx_motion.py:749-753 (motion_clip) @ 2840ecf`.

필요한 것:
- Python 꾸러미는 `run/requirements.txt:2-8 (requirements) @ 2840ecf` 에 고정돼 있다. mcp 2.3.0, numpy 2.5.4, opencv-python 5.0.0.93, pillow 13.0.0, mediapipe 1.2.0, faster-whisper 1.2.1, 그리고 버전을 고정하지 않은 websockets 다. 1행에 Python 3.12 라고 적혀 있다.
- 외부 프로그램은 다음과 같다.
  - ffmpeg 와 ffprobe: 곳곳에서 쓴다.
  - Chromium 계열 브라우저: 모션 에셋에만 쓴다 `scripts/motion_render.py:13-27 (_chrome) @ 2840ecf`.
  - uv 또는 python3.12: 첫 준비에 쓴다.
- 모델 파일 `assets/models/yunet.onnx`(MIT)와 `selfie_segmenter.tflite`(Apache 2.0)는 플러그인에 들어 있다 `assets/models/NOTICE.md:3-4 (Models) @ 2840ecf`.

## 2. 컷편집

받아쓰기는 faster-whisper 로 한다. `WhisperModel(model_name, device="cpu", compute_type="int8")` 이고 기본 모델은 `medium` 이다 `scripts/cut_edit.py:27-32 (transcribe) @ 2840ecf`. 먼저 faster-whisper 에 들어 있는 Silero VAD 로 소리를 조각낸다. 설정은 `min_silence_duration_ms=250`, `speech_pad_ms=120`, `max_speech_duration_s=12` 다 `scripts/cut_edit.py:35 (transcribe) @ 2840ecf`. 조각마다 `language="ko"`, `word_timestamps=True`, `beam_size=5`, `condition_on_previous_text=False` 로 받아 적는다 `scripts/cut_edit.py:39 (transcribe) @ 2840ecf`. docstring 에 따르면 조각내는 이유가 있다. 한 번에 받아 적으면 whisper 가 같은 말을 두 번 한 것을 하나로 합쳐 다시 말한 부분이 숨기 때문이다 `scripts/cut_edit.py:28 (transcribe) @ 2840ecf`. 받아쓴 결과는 `<stem>_transcript.json` 으로 남기고 다음에 다시 쓴다 `scripts/cut_edit.py:191-196 (main) @ 2840ecf`.

자를 곳은 `plan_cuts` 가 정한다 `scripts/cut_edit.py:47-111 (plan_cuts) @ 2840ecf`.
- 다시 찍기: `RETAKE_MARK`(다시, 아 잠깐, 컷, 오케이 …)에 맞는 문장은 통째로 자른다 `scripts/cut_edit.py:20 (RETAKE_MARK) @ 2840ecf`. 뒤따르는 14문장 안에서 같은 문장을 찾는다. `SequenceMatcher` 비율이 0.55 이상(간격 8초 미만)이거나 0.6 이상이면 같은 문장으로 본다. 앞 6글자나 8글자가 같아도 같은 문장이다. 같은 문장이 있으면 첫 시도부터 마지막 시도 직전까지 모두 자른다 `scripts/cut_edit.py:55-63 (plan_cuts) @ 2840ecf`.
- 그 밖에 다음도 자른다 `scripts/cut_edit.py:65-88 (plan_cuts) @ 2840ecf`.
  - 말하다 만 시작
  - 문장 안에서 되감아 다시 한 부분
  - 촬영 스태프에게 하는 말(줄까, 해줘봐 같은 어미로 끝나는 문장)
  - 문장 앞의 군말
- 더듬음: `FILLERS`(어, 음, 아, 그, 저, 뭐, 약간 …)에 든 단어 가운데 0.6초보다 짧은 것 `scripts/cut_edit.py:94-107 (plan_cuts) @ 2840ecf`.
- 단어 사이 침묵: 간격이 `sil_gap`(명령줄 기본 0.6초)보다 길면 자르고, 양쪽에 `sil_keep`(0.22초)씩 남긴다 `scripts/cut_edit.py:94-107 (plan_cuts) @ 2840ecf`.
- 소리 침묵: ffmpeg `silencedetect=noise=-32dB` 에 `--pause` 0.35초를 쓴다. 받아쓴 단어가 있는 구간은 빼고, 양쪽에 0.06초씩 남긴다 `scripts/cut_edit.py:114-118 (audio_silences) @ 2840ecf`.
- `keep_intervals` 는 자를 구간을 합치고, 남길 조각이 0.25초보다 짧으면 버린다 `scripts/cut_edit.py:121-134 (keep_intervals) @ 2840ecf`.

결과 파일은 입력 영상 옆에 생긴다.
- 항상 만드는 파일: `<stem>_transcript.json`, `<stem>_transcript.srt`
- `--dry` 가 아닐 때 더 만드는 파일 `scripts/cut_edit.py:216-222 (main) @ 2840ecf`
  - `<stem>_cut.mp4`: ffmpeg `select`/`aselect`, libx264 crf 18, AAC 192k 로 만든다 `scripts/cut_edit.py:165-169 (render) @ 2840ecf`.
  - `<stem>_cut.json`: `source`, `keeps`, `cuts[{s,e,why}]`, `duration`, 그리고 새 타임라인으로 옮긴 `segments` 가 들어 있다.
  - `<stem>_cut.srt`

이후 `captions` 효과가 이 `_cut.json` 의 `segments` 를 읽는다 `scripts/rx_effects2.py:1175-1188 (fx_captions) @ 2840ecf`.

## 3. plan 에서 완성 영상까지

plan 은 dict 다. 키는 `preset`, `name`, `video`(절대 경로), `width`, 그리고 `effects[]` 다. 효과 하나는 `{fx, start, end, [look], …옵션}` 이고 시간 단위는 초다. `brand` 와 `sfx` 는 넣어도 되고 빼도 된다 `references/plan-format.md:52-66 (plan.json) @ 2840ecf`. 효과 목록만 담은 배열도 받는다 `scripts/rx_engine.py:2416 (main) @ 2840ecf`.

plan 을 만드는 길은 세 가지다.
- `reel_new`: 효과나 세트 번호로 본보기 plan 을 만든다(`build_plan`). 세트는 시간을 `영상 길이/10` 배로 늘린다 `scripts/rx_presets.py:253-263 (build_plan) @ 2840ecf`.
- `graphic_reel_new`: lavfi 로 1080×1920 빈 바탕 영상을 만들고 `motion` 효과를 이어 붙인다 `scripts/mcp_server.py:206-230 (graphic_reel_new) @ 2840ecf`.
- `compose_brief`: 이 도구를 부른 모델이 plan 을 직접 쓴다(5번 참고).

호출 흐름:
- `reel_make` 가 `plan.json` 을 쓰고 `reels.py make` 를 실행한다 `scripts/mcp_server.py:252-257 (reel_make) @ 2840ecf`.
  - `cmd_make` 는 렌더링 → `add_sfx` → 포스터 순서로 진행하고 `완성.mp4` 와 `.jpg` 를 쓴다 `scripts/reels.py:123-129 (cmd_make) @ 2840ecf`.
    - `run_engine` 이 `rx_engine.py --plan` 을 하위 프로세스로 띄운다. 실패하면 "렌더 실패" 로 끝난다 `scripts/reels.py:37-45 (run_engine) @ 2840ecf`.
    - `rx_engine.main` 이 먼저 plan 을 정리한다 `scripts/rx_engine.py:2413-2440 (main) @ 2840ecf`.
      - `brand` 를 켠다.
      - 효과 별칭을 풀고, `EFFECTS` 에 없는 효과면 끝낸다.
      - 글자 장면 순서를 맞추고, 룩의 도입부 모양을 입힌다.
      - `motion` 효과를 맨 뒤로 보낸다.
      - 효과 끝 시간을 영상 길이에 맞춰 자른다.
      - 9:16 에 가까운 세로 영상은 가운데를 잘라 9:16 으로 맞춘다.
    - 1차 패스: ffmpeg rgb24 파이프로 540px 크기 프레임을 읽는다 `scripts/rx_engine.py:2292-2305 (read_frames) @ 2840ecf`. 효과 구간 안의 프레임만 추적한다. 사람 모양(마스크)은 MediaPipe selfie segmenter 로, 얼굴은 YuNet 으로 찾는다 `scripts/rx_engine.py:2314-2346 (Tracker) @ 2840ecf`. 그다음 얼굴 위치를 부드럽게 다듬는다.
    - 2차 패스: 원래 크기 프레임마다 그 순간 켜진 효과를 plan 순서대로 `EFFECTS[f.name][0](c, f)` 로 부른다. 결과 RGB 는 ffmpeg 인코더 하나로 보낸다. 인코더는 libx264 crf 17 이고 원본 소리를 두 번째 입력으로 붙인다 `scripts/rx_engine.py:2459-2487 (main) @ 2840ecf`.
    - `add_sfx` 가 렌더링된 파일에 효과음을 섞는다. 영상 스트림은 다시 인코딩하지 않고 복사한다 `scripts/rx_sfx.py:166-176 (mix) @ 2840ecf`.

`reel_check` 는 같은 엔진을 `--still` 모드로 돌린다. 효과마다 구간 한가운데의 정지 화면을 폭 720 PNG 로 하나씩 만든다 `scripts/reels.py:107-111 (cmd_check) @ 2840ecf`.

ffmpeg 를 쓰는 곳: 정보 읽기, 프레임 읽기, 최종 인코딩, 효과음 섞기, 포스터, 그래픽 릴스 바탕 영상, `fit` `scripts/reels.py:162-183 (cmd_fit) @ 2840ecf`.

## 4. 자막, 효과, 세트, 룩, 효과음

- 효과: `@effect(name, desc)` 로 `EFFECTS` 에 등록하는 Python 함수다 `scripts/rx_engine.py:49-53 (effect) @ 2840ecf`. 두 번째 모듈도 같은 등록부에 효과를 더한다 `scripts/rx_engine.py:2490-2494 (__main__) @ 2840ecf`.
  - 사용자에게 보이는 목록은 119행짜리 표 `R` 이다. 각 행에 번호, 이름, fx, look, 묶음, 자리, 길이, 설명, 본보기 옵션이 들어 있다 `scripts/rx_presets.py:13-140 (R) @ 2840ecf`.
  - 효과마다 받는 옵션 이름은 따로 적혀 있지 않다. `_opts_of` 가 엔진 소스에서 `e.o.get('key')` 를 찾아 알아낸다 `scripts/rx_presets.py:197-209 (_opts_of) @ 2840ecf`.
- 세트 S1~S24: 효과 번호 목록이다. 시간은 10초 영상 기준으로 적혀 있다 `scripts/rx_presets.py:142-192 (SETS) @ 2840ecf`.
- 자막: `captions` 효과다.
  - `segments` 가 있으면 `_cut.json` 의 단어 시간을 읽는다. `caption_chunks` 가 11글자, 0.3초 쉼, 문장부호에서 자막을 끊는다 `scripts/rx_effects2.py:1153-1169 (caption_chunks) @ 2840ecf`.
  - `segments` 가 없으면 `|` 로 나눈 글을 고르게 펼친다.
- 룩: plan 맨 위의 `brand`(이름 또는 dict)다. 색, 글꼴, 자막 모양, 도입부 움직임을 바꾼다. 적용 순서는 효과 옵션 > brand > 효과 기본값이다 `scripts/rx_brand.py:1-32 (module docstring) @ 2840ecf`.
  - 이름 있는 룩은 6개다: mono, warm, navy, showreel, calm, type `scripts/rx_brand.py:62-83 (BRANDS) @ 2840ecf`.
  - `activate` 가 고른 글꼴을 엔진의 글꼴 표에 넣는다 `scripts/rx_brand.py:311-332 (activate) @ 2840ecf`.
  - `FOLLOWS` 에 든 효과만 룩을 따른다 `scripts/rx_brand.py:122-135 (FOLLOWS) @ 2840ecf`.
- 효과음: 배경음악은 없다.
  - `CUES` 가 `fx` 마다 언제 어떤 소리를 낼지 정한다 `scripts/rx_sfx.py:81-142 (CUES) @ 2840ecf`.
  - `cues_for` 가 plan 을 절대 시간 기준 소리 목록으로 바꾼다. `"sfx": false` 인 효과는 건너뛰고, 음량에 0.55 를 곱하고, 0.08초 안에 같은 소리가 겹치면 하나만 남긴다 `scripts/rx_sfx.py:146-163 (cues_for) @ 2840ecf`.
  - `mix` 는 `adelay`, `amix`, `alimiter` 로 섞고 영상 스트림은 복사한다.

## 5. 자동 구성

`compose_brief(video)` 는 문자열 하나를 돌려준다. `COMPOSE_RULES`, 효과 목록, `_cut.json` 에서 가져온 대본을 이어 붙인 것이다. 모델을 부르지도 않고 plan 을 만들지도 않는다 `scripts/mcp_server.py:183-188 (compose_brief) @ 2840ecf`. 규칙 내용은 다음과 같다 `scripts/mcp_server.py:169-180 (COMPOSE_RULES) @ 2840ecf`.
- 영상 전체에 `captions` 효과 하나를 깐다.
- 다른 글자는 `pos: top` 에 둔다.
- `lean-in` 카메라로 점프컷 리듬을 만든다.
- 첫 2~3초에 훅을 넣는다.
- 효과는 15~22개를 쓴다.
- 모션 에셋은 1~2개를 넣되 훅과 마지막 권유(CTA)에는 넣지 않는다.

plan 은 도구를 부른 모델이 쓰고, 이어서 `reel_check` 와 `reel_make` 를 부른다.

두 번째 길인 `scripts/rx_autoplan.py` 는 도구가 아니라 명령줄 스크립트다. 자체 `RULES` 와 효과 목록으로 Anthropic API 를 부른다 `scripts/rx_autoplan.py:72-91 (ask) @ 2840ecf`. 답은 `sanitize` 를 거친다. 모르는 효과, 잘못된 시간, 없는 사진을 버리고 카메라 효과를 앞으로 정렬한다 `scripts/rx_autoplan.py:94-132 (sanitize) @ 2840ecf`.

두 길은 다음 두 가지가 다르다.
- MCP 쪽에는 `sanitize` 에 해당하는 검사가 없다.
- `compose_brief` 는 룩의 `compose_hint` 를 붙이지 않는다.

`fit_video` 는 `reels.py fit --face 0.27` 을 실행한다 `scripts/mcp_server.py:191-194 (fit_video) @ 2840ecf`. `cmd_fit` 의 동작은 다음과 같다 `scripts/reels.py:162-183 (cmd_fit) @ 2840ecf`.
- 1.0초 지점의 프레임 하나를 꺼낸다.
- OpenCV `FaceDetectorYN` 과 `yunet.onnx`(점수 0.6)로 얼굴을 찾는다. 얼굴이 없으면 끝낸다.
- 가장 큰 얼굴을 고른다.
- 얼굴 폭이 1080 의 27% 가 되도록 크기를 바꾸고, 얼굴 중심을 높이 36% 에 둔다.
- 같은 영상을 흐리고 어둡게 해서 1080×1920 배경으로 깔고, 그 위에 올린다.

`fit_video` 를 쓸지는 안내 문서가 판단한다. 얼굴이 화면의 1/3 을 넘거나 가로 영상이면 쓴다 `skills/reelycut/SKILL.md:108 (2-5. 만들기) @ 2840ecf`.

## 6. 모션 에셋과 Chrome

모션 에셋 하나는 `모션에셋/NN_*/index.html` 폴더 하나다.
- `<meta name="asset">` 에 번호, 이름, 분류, 글자 칸이 들어 있다 `모션에셋/01_글자_한방/index.html:1 (asset) @ 2840ecf`.
- `window.DURATION` 이 있고, 시간을 넣으면 늘 같은 화면을 내는 `window.seek(t)` 가 있다 `모션에셋/01_글자_한방/index.html:19-20 (seek) @ 2840ecf`.
- `motion_catalog.py` 가 이 페이지들을 훑어 `모션에셋/catalog.json` 을 만든다 `scripts/motion_catalog.py:9-29 (load) @ 2840ecf`. 에셋은 M01~M100 의 100개, 분류는 11가지다.
- 공용 `motion.js` 가 `window.PARAMS` 로 `[data-slot]` 글자를 채운다. `[data-fit]` 글자는 칸에 맞게 줄이고, 글꼴을 다 불러오면 `window.__fit` 을 켠다 `모션에셋/lib/motion.js:28-46 (M.slots) @ 2840ecf`.

렌더링 흐름:
- `fx_motion`(효과 이름 `motion`)이 `motion_clip` 에서 영상을 받는다. 그 영상을 `cv2.VideoCapture` 로 재생해 화면 전체를 덮는다. 들어오고 나갈 때 0.22초 동안 밀려 움직인다. 효과 구간이 영상보다 짧으면 최대 2배까지 빠르게 튼다 `scripts/rx_motion.py:765-790 (fx_motion) @ 2840ecf`.
  - `motion_clip` 은 다음 순서로 영상을 구한다 `scripts/rx_motion.py:733-762 (motion_clip) @ 2840ecf`.
    - 모르는 번호면 끝낸다.
    - 바꾼 글자가 없으면 미리 만들어 둔 `out/Mxx.mp4` 를 돌려준다.
    - 아니면 md5 이름의 캐시 파일을 찾는다.
    - 캐시에 없으면 `motion_render.py` 로 `.part` 파일을 만들고 이름을 바꿔 넣는다.
    - 렌더링에 실패하면 사용자가 넣은 글자 없이 본보기 영상으로 대신한다.

Chrome 이 렌더러다. `motion_render.run` 의 동작은 다음과 같다 `scripts/motion_render.py:36-96 (run) @ 2840ecf`.
- DevTools 포트를 연 headless Chrome 을 띄우고, Playwright 없이 웹소켓으로 직접 조종한다.
- 페이지를 불러오기 전에 `window.PARAMS` 를 넣는다.
- `seek`, 글꼴, `__fit` 이 준비될 때까지 기다린다.
- 프레임마다 `seek(t)` 와 `Page.captureScreenshot` 을 부르고, JPEG 를 ffmpeg 로 보낸다. 30fps, libx264 crf 17, 무음 트랙이다.

## 7. 카드뉴스

- `cardnews_new` 는 `cardnews.py new --preset N` 을 실행하고 본보기 `plan.json` 을 돌려준다 `scripts/mcp_server.py:80-85 (cardnews_new) @ 2840ecf`. 본보기는 100행짜리 템플릿 표와 템플릿별 본보기 내용으로 만든다 `scripts/cardnews.py:35-46 (gallery_plan) @ 2840ecf`.
- `cardnews_make` 는 plan 을 쓰고 `cardnews.py make` 를 실행한다 `scripts/mcp_server.py:88-95 (cardnews_make) @ 2840ecf`.

`cmd_make` 의 동작 `scripts/cardnews.py:170-180 (cmd_make) @ 2840ecf`:
- 템플릿 기본값을 채운다. plan 에 적힌 값이 기본값보다 우선한다.
- 장마다 `완성/NN.png` 로 그린다. 파일 이름 규칙은 `render_deck` 에 있다 `scripts/cn_draw.py:1052-1062 (render_deck) @ 2840ecf`.
- `한눈에보기.jpg` 를 만든다.
- 해시태그를 넣은 `캡션.txt` 를 쓴다.

한 장은 1080×1350 이다. `render_slide` 의 동작 `scripts/cn_draw.py:1023-1049 (render_slide) @ 2840ecf`:
- 배경을 그린다.
- 장의 `kind` 에 따라 `KINDS` 의 15가지 중 하나로 그린다. 모르는 kind 는 text 로 그린다.
- 일부 kind 는 세로 가운데로 옮긴다.
- 페이지 장식은 맨 마지막에 그린다.

한눈에보기는 폭 270px 썸네일을 4열로 놓은 JPEG(품질 88)다 `scripts/cn_draw.py:1065-1073 (sheet) @ 2840ecf`. 템플릿 100개 가운데 53개에 원작자 컴퓨터의 절대 경로가 들어 있다. 예: `templates/gallery/001.json:22 (image) @ 2840ecf`. AI 사진 생성(`cn_images.py`, fal.ai)은 별도 명령줄 경로이고, 어떤 도구에서도 부르지 않는다.

## 8. 실행 환경에 기대는 부분

- 정의와 이름: 플러그인은 `reelycut-local` 0.2.7 이다 `.claude-plugin/plugin.json:2-4 (name) @ 2840ecf`. 도구 이름은 플러그인 이름과 `.mcp.json` 키를 합친 `mcp__plugin_reelycut-local_reelycut__*` 다 `skills/reelycut/SKILL.md:14-16 (가장 먼저 지킬 것) @ 2840ecf`.
- `${CLAUDE_PLUGIN_ROOT}` 는 두 곳에만 나온다. `.mcp.json:5 (mcpServers) @ 2840ecf` 와 안내 문서의 준비 지시 `skills/reelycut/SKILL.md:31 (0. 도구가 안 보이면) @ 2840ecf` 다. Python 파일은 이 변수를 읽지 않는다.
- 준비 상태 확인(`~/.reelycut/ready`)과 "클로드를 완전히 껐다 켜라"는 안내는 코드가 아니라 모델이 안내 문서를 보고 한다 `skills/reelycut/SKILL.md:20-48 (0. 도구가 안 보이면) @ 2840ecf`.
- `start.sh` 는 bash 스크립트다. 윈도우에서는 Git Bash 가 있어야 하고 경로를 `cygpath` 로 바꾼다. 주석에는 윈도우 경로를 아직 검증하지 않았다고 적혀 있다 `run/start.sh:5-14 (start.sh) @ 2840ecf`.
- 읽는 환경 변수:
  - `RC_` 계열: `RC_HOME`, `RC_WORK`, `RC_FORCE_UV`, `RC_SITE`, `RC_PLUGIN`
  - 모션 에셋: `CHROME`, `MOTION_CACHE`, `MOTION_PY`, `MOTION_CACHE_DAYS`, `MOTION_CACHE_MB`
  - 사진 생성: `FAL_KEY`
  - 윈도우: `PROGRAMFILES`, `LOCALAPPDATA`, `WINDIR`
- 고정된 폴더:
  - `~/.reelycut`: venv, uv, ready, ffmpeg, motion_cache
  - `~/릴리컷`: 아래에 `카드뉴스/`, `릴스/`, `그래픽릴스/` `scripts/mcp_server.py:15 (WORK) @ 2840ecf`
- 예전 폴더 구조의 흔적: 맨 위 docstring 이 `.venv-reels` 를 가리킨다 `scripts/mcp_server.py:4-6 (module docstring) @ 2840ecf`. 준비 안내 문구는 `scripts/setup_reels.sh` 를 가리키는데 이 파일은 없다. (처음에는 docstring 이 setup_reels.sh 를 가리킨다고 적었다. 검증 담당이 바로잡아, 그 이름은 check_setup 안내 문구에 나온다는 것을 확인했다.)

## 9. 도구가 돌려주는 것

두 도구를 빼면 모두 글만 돌려준다.
- `reel_check`: `[글, 그림]` 을 돌려준다. 그림은 정지 화면 한 장이거나, 여러 장을 높이 640px 로 왼쪽부터 이어 붙인 `확인_모음.jpg` 다 `scripts/mcp_server.py:236-248 (reel_check) @ 2840ecf`.
- `cardnews_make`: `[캡션.txt 경로가 든 글, 그림(완성/한눈에보기.jpg)]` 을 돌려준다 `scripts/mcp_server.py:88-95 (cardnews_make) @ 2840ecf`.
- `reel_make`: `→ <폴더>/완성.mp4` 로 끝나는 글만 돌려준다. 포스터 그림은 만들지만 돌려주지 않는다 `scripts/reels.py:123-129 (cmd_make) @ 2840ecf`.
- `*_new` 도구: plan JSON 을 글로 돌려준다.
- `show_catalog`: 종류(효과, 세트, 템플릿, 에셋)를 `https://reelycut.com` 의 하위 주소로 바꿔, 서버가 도는 컴퓨터에서 `webbrowser.open` 으로 연다. 오류는 삼키고, 모델이 그대로 옮겨 말할 주소 포함 문장을 돌려준다 `scripts/mcp_server.py:111-141 (show_catalog) @ 2840ecf`.

## 10. 첫 준비

`start.sh` 는 준비를 실행하지 않고 서버 시작만 거부한다 `run/start.sh:5-14 (start.sh) @ 2840ecf`. `ready` 가 없으면 안내 문서를 본 모델이 `run/setup.sh` 를 실행한다. `setup.sh` 는 다음 순서로 진행한다.
- venv 가 있고 `ready` 가 `requirements.txt` 의 sha256 과 같으면 모두 건너뛴다 `run/setup.sh:13-20 (setup.sh) @ 2840ecf`. 아니면 `ready` 부터 지운다.
- 1/4: `uv` 나 `python3.12` 를 찾는다. 둘 다 없으면 `curl … install.sh` 로 uv 를 받는다. 윈도우에서는 PowerShell 로 받고, 늘 uv 를 쓴다 `run/setup.sh:24-43 (setup.sh) @ 2840ecf`.
- 2/4: Python 3.12 로 `~/.reelycut/venv` 를 만든다.
- 3/4: `requirements.txt` 를 설치하고, import 를 확인한 뒤 해시를 `ready` 에 쓴다 `run/setup.sh:44-53 (setup.sh) @ 2840ecf`.
- 4/4: ffmpeg 를 확인한다(맥은 brew, 윈도우는 winget 안내). Chrome 이나 Edge 도 확인한다. 둘 다 없어도 준비를 막지는 않는다 `run/setup.sh:56-69 (setup.sh) @ 2840ecf`.

`check_setup` 은 서버가 뜬 뒤에만 쓸 수 있는 도구다. ffmpeg, import, 브라우저, `yunet.onnx`, Pillow 를 보고하기만 한다 `scripts/mcp_server.py:55-70 (check_setup) @ 2840ecf`.

모델을 내려받는 코드는 없다.
- YuNet 과 segmenter 는 플러그인에 들어 있다.
- whisper `medium` 가중치는 첫 `cut_edit` 때 라이브러리가 받는다 `scripts/cut_edit.py:27-32 (transcribe) @ 2840ecf`.

내려받는 크기는 `setup.sh` 에는 약 600MB, `README.md` 와 안내 문서에는 약 2GB 로 적혀 있다.

## 11. 오래 걸리는 작업

- 기다림: 모든 도구는 동기 함수다. `_run` 이 `subprocess.run(capture_output=True)` 을 쓰므로 호출은 작업이 끝날 때까지 기다린다. 작업 번호나 상태 조회는 없다 `scripts/mcp_server.py:35-39 (_run) @ 2840ecf`.
- 진행 상황: 호출한 쪽에는 알려 주지 않는다.
  - 엔진은 영상 5초마다 진행 상황을 출력한다 `scripts/rx_engine.py:2486 (main) @ 2840ecf`.
  - 하지만 `run_engine` 이 출력을 가로채고 `brand` 로 시작하는 줄만 넘긴다 `scripts/reels.py:37-45 (run_engine) @ 2840ecf`.
  - MCP 진행 알림도 보내지 않는다.
  - 안내 문서가 모델에게 미리 "몇 분 걸려요" 라고 말하게 할 뿐이다 `skills/reelycut/SKILL.md:105 (2-5. 만들기) @ 2840ecf`.
- 시간 제한: 기본 1800초, `cut_edit` 3600초, `reel_make` 3600초, `reel_check` 600초, 그래픽 릴스 바탕 영상 300초다 `scripts/mcp_server.py:252-257 (reel_make) @ 2840ecf`. `TimeoutExpired` 는 잡지 않는다.
- 동시 실행:
  - `.in_use` 를 가리키는 코드는 없다. `.in_use` 는 스냅샷 밖에 있던 실행 중 폴더다.
  - 잠금 파일이나 PID 파일도 없다.
  - 같은 결과 폴더로 동시에 부르면 `plan.json`, `확인*.png`, `완성.mp4` 를 서로 덮어쓴다.
  - 모션 영상만 동시 렌더링을 견딘다 `scripts/rx_motion.py:733-762 (motion_clip) @ 2840ecf`.
    - 렌더링마다 `<이름>.<pid>.part.mp4` 로 쓴 뒤 이름을 바꾼다.
    - Chrome 은 렌더링마다 자기 임시 프로필을 쓴다.
    - 캐시 정리는 1시간 안에 만든 파일을 건드리지 않는다.

## 답들이 만나는 곳

- `_run` `scripts/mcp_server.py:35-39 (_run) @ 2840ecf`: 질문 1, 9, 11. 하위 프로세스를 띄우는 모든 도구가 거친다. 0 이 아닌 종료 코드면 `RuntimeError` 를 내고, `TimeoutExpired` 는 그대로 위로 올린다.
- `rx_engine.main` `scripts/rx_engine.py:2413-2440 (main) @ 2840ecf`: 질문 3, 4, 5, 6. 어느 길로 만든 plan 이든 여기에 닿는다. `EFFECTS` 에 없는 `fx` 면 "Unknown effect" 로 끝낸다.
- `_cut.json` 의 `segments`: 질문 2, 4, 5.
  - `cut_edit` 가 쓴다 `scripts/cut_edit.py:216-222 (main) @ 2840ecf`.
  - `captions` 가 읽는다 `scripts/rx_effects2.py:1175-1188 (fx_captions) @ 2840ecf`.
  - `transcript`·`compose_brief` 도 읽는데, 파일이 없으면 거절한다.

## 남은 질문

- 외부 `mcp` 꾸러미 2.3.0 의 `MCPServer` 가 동시에 들어온 도구 호출을 어떻게 처리하는지는 보지 않았다. 이 저장소 밖의 코드다.
- faster-whisper 가 가중치를 어디에 받는지, 그래서 첫 `cut_edit` 에 인터넷이 필요한지는 코드 흐름으로 추정했을 뿐 라이브러리 소스로 확인하지 않았다.

## 이전 문서

없음. 이 프로젝트에는 앞선 조사 폴더나 ADR 이 없다.
