# 해외 꾸밈

AD-92·AD-97의 꾸밈 4종. 화면 연결과 실제 영상 비교는 E11-S5·Claude 확인 항목.

| 구성 | 파일·기준 |
|---|---|
| 세트·장면 | `_sets/overseas-*.json`, `overseas/*/scene.json` |
| 글꼴·색·기본 수치 | `_kit/overseas.mjs`, 원본 `barcode-overseas-shorts/scripts/bos.py` STYLES·COL |
| 시간 펼치기 | `apps/desktop/src/main/engine/overseas/expand.ts` |
| 원본 컷·배속·순간 확대·소리 | 같은 폴더 `media.ts` |
| 검증 입력 | `apps/desktop/test/fixtures/overseas-plans/example-1~4.json` 원본 스킬 예시 |
| 글꼴 | `_fonts/sources.json`, 각 폴더 `OFL.txt`; Pretendard 기존 Black·ExtraBold 재사용, Medium 추가 |
| 음원 | `packages/sounds/sources.json`, `LICENSE.overseas.txt` |

- `overseas`의 대사·해설·효과음·확대 시각은 원본 초. `keep`의 남김·배속을 거쳐 장면 시각으로 변환.
- 해설은 `narrate`가 만든 프로젝트 안의 WAV만 사용하고, 실제 길이를 ffprobe로 확인.
- 제목 띠 기본은 대사 1.3초·해설+대사 3.6초, 해외 반응·해설은 끝까지. `boxAll`은 해설+대사의 칸 틀을 유지.
- 순간 확대는 보간 없이 1.4~1.5배, 기본 1.45배. 정사각은 꾸밈별 스킬 위치, tall1350은 가운데 1080×1350.
- 효과음 카탈로그는 기존 32개+해외 10개=42개 WAV. 자원 검사·고지는 배경음악 MP3 3곡까지 총 45개. MP3는 `overseas.bgm`으로 선택.
- 바코드랩 코드·자원 사용 승인: `AGENTS.md`(2026-12-18). 각 원본과 변환본 해시를 출처 목록에 기록.

출처: `~/.claude/skills/barcode-overseas-shorts/references/plan_설명.md` · `scripts/bos.py` · `assets/{fonts,bgm,sfx}` · AD-92·AD-97
