# 시험 S-6 — 해설 음성: 내장 음성 · 알리바바 (2026-12-18, macOS arm64)

목표: 해외 쇼츠의 해설 음성을 내장 음성(기본)과 사용자가 구독 중인 알리바바 Model Studio Token Plan으로 만들 수 있는지 확인한다.
대본: `~/reels/overseas/macho-nacho/plan.json`의 해설 7문장. 결과물은 `~/Movies/short-cut/_시험용/해설 음성/`이며, `00 비교 - *.wav` 3개로 비교해 들을 수 있다.

| 공급자 | 모델·목소리 | 결과 | 7문장 합계 | 지연(문장당) | 한국어 확인 |
|---|---|---|---|---|---|
| 내장(macOS `say`) | 한국어 9종: Yuna, Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy, Shelley | 63/63 생성 | Yuna 약 27.6초 | 1초 미만, 무료·오프라인 | 정확 |
| 알리바바 | `qwen-audio-3.0-tts-plus` · `longanlingxin`(여) | 7/7 생성 | 약 28.0초 | 1.5~3.1초 | 정확 |
| 알리바바 | `qwen-audio-3.0-tts-plus` · `longanlufeng`(남) | 7/7 생성 | 약 33.7초 | 2.0~3.4초 | 정확 |
| 알리바바 | `qwen-audio-3.1-tts-flash` · `haneul_ko`(한국어 전용) | **불가**: Token Plan에 모델 없음(404) | — | — | — |

- “한국어 확인”: 언어를 지정하지 않고 코히어 Transcribe 2로 받아썼을 때 대본과 같게 나왔다는 뜻이다(`packages/scenes/_spike/tts/verify_korean.py`).
- Token Plan 모델 목록(`/compatible-mode/v1/models`) 중 음성 관련 모델: `qwen-audio-3.0-tts-plus`, `qwen-audio-3.0-realtime-plus`, `qwen-audio-3.0-asr-flash`.
- 공식 목록에서 3.0-tts-plus의 기본 목소리 2개는 “중국어·영어”로 표시되어 있다. 하지만 `language_hints: ["ko"]`를 주면 한국어를 정확히 읽는다.

## 핵심 결정과 이유

- **기본 목소리: 내장 `Yuna`.**
  - 이유: 나머지 8종은 장난스러운 효과 목소리다. 오프라인·무료이고 길이가 대본 칸에 맞는다. Windows는 SAPI 한국어 목소리(Heami)로 대응하며 실측은 남았다.
- **알리바바 기본 목소리: `longanlingxin`.**
  - 이유: 문장 길이가 Yuna와 비슷해 해설 시간표를 바꾸지 않아도 된다. 남자 목소리 `longanlufeng`도 고를 수 있게 한다(길이 약 20% 김).
- **호출 방식:** `POST {base}/api/v1/services/audio/tts/SpeechSynthesizer`로 보낸다.
  - 본문: `{"model", "input": {"text", "voice", "format":"wav", "sample_rate":24000, "language_hints":["ko"]}}`
  - 응답의 `output.audio.url`(24시간 유효)에서 받는다. 받은 WAV의 머리 정보에 적힌 길이가 틀리므로 ffmpeg로 다시 쓴다.
- **키 처리:** 앱은 사용자가 설정에서 넣은 키만 쓴다. 키는 AI 공급자 키처럼 OS 인증 저장소에 둔다.

## 미결

- [ ] 사람 귀로 듣고 목소리를 최종 선택한다(`00 비교 - *.wav`).
- [ ] 3.0-tts-plus의 기본 목소리 500여 개(엑셀 목록) 중 한국어 목소리를 더 찾을지 정한다.
- [ ] `instruction`(말투 지시) 활용 방식과 Windows SAPI 실측.

재현:
- 내장: `python3 -I packages/scenes/_spike/tts/bench.py`
- 알리바바: `python3 -I packages/scenes/_spike/tts/alibaba_probe.py a`. 키는 `~/.claude.json`의 alibaba-media 설정에서 읽으며 출력하지 않는다.
- 공식 문서: [음성 목록](https://www.alibabacloud.com/help/en/model-studio/qwen-audio-tts-voice-list) · [HTTP API](https://www.alibabacloud.com/help/en/model-studio/qwen-audio-tts-http-api)
