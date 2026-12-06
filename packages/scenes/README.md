# 장면 라이브러리

`pnpm --filter @short-cut/scenes build`가 각 매니페스트와 금지 API를 검사하고 `dist/catalog.json`을 생성한다. 기본 자막과 제목에는 직접 작성한 스타일과 운영체제 기본 글꼴을 쓴다. 장면 매니페스트의 라이선스는 `own`이다.

`ctx.transcript.words`의 시간은 항목 시작을 0으로 하고 항목 밖 단어를 잘라 낸 값이다. `ctx.face(t)`도 같은 기준이다. 얼굴 위치는 가장 가까운 프레임과 앞뒤 두 프레임 중 검출된 상자의 평균이며, 가장 가까운 프레임에 얼굴이 없으면 `null`이다. `ctx.random(index)`는 계획 시드와 항목 ID로부터 계산하며 같은 정수 번호에 항상 같은 값을 준다.
