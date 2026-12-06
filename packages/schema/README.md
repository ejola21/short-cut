# short-cut 스키마와 타입

작업 API 계약의 정본은 [아키텍처의 contract.yaml](../../_bmad-output/arch-epic-e1-engine-host/contract.yaml)이다. 변경 시 같은 내용을 이 패키지의 [contract.yaml](contract.yaml)에 복사하고 [TypeScript 타입](src/index.ts)을 맞춘다. 데스크톱 앱은 `@short-cut/schema`에서 타입을 가져온다.

[계획 스키마 v1](plan.schema.json)의 [정상 예제](examples/plan.valid.json)와 [실패 예제](examples/plan.invalid.json)를 제공한다. `layer`가 생략되면 기본값은 `0`이다. 장면 존재 여부나 시간 관계는 AD-7 계획 검증기가 처리한다.

저장소 루트에서 `pnpm --filter @short-cut/schema test`로 API 계약 사본의 일치 여부와 Ajv 예제 검증을 실행한다. `pnpm test`에도 포함된다.
