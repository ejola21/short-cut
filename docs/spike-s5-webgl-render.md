# 시험 S-5 — 렌더 워커에서 WebGL 3D 장면 렌더 (2026-12-18, macOS arm64)

목표: ‘만약에’ 3D 릴스(Three.js r187)를 기존 렌더 워커로 1080×1920·30fps로 뽑을 수 있는지와 그 속도를 확인한다. 기준은 OKR-2(1분 영상 5분 이내)다.
대상: `~/reels/alien-seoul/web/index.html`(63초, 1,890프레임)을 `seek(t)` 장면으로 감싼 `packages/scenes/_spike/three-alien/`.

| 방식 | 결과 | 63초 렌더 | 1분 환산 | 프레임당 |
|---|---|---|---|---|
| 기존 워커(가속 끔, `--disable-gpu`) | **실패**: WebGL 없음 → 장면 불러오기 실패 | — | — | — |
| 가속 끔 + SwiftShader 플래그 3종 | **실패**: 같은 원인 | — | — | — |
| **GPU 켠 워커** | **성공**: 1,890/1,890, 누락·재시도 0 | **34.6초** | **33.0초** | 18.3ms |
| 참고: Playwright + SwiftShader (스킬 방식) | 성공 | 304초 | 290초 | 161ms |

- 결정성: t = 1·18·42·55초를 각각 두 번 따로 찍었다. 화소 해시가 서로 같고, 연속 렌더의 같은 프레임과도 같다.
- 화면: 1·18·42·55초 프레임에서 숫자판, 자막, 손, UFO, 반전 점 격자가 원본과 같다(모아보기 확인).
- 메모리: 렌더 프로세스 최고 365MB.

## 핵심 결정과 이유

- **3D 장면은 GPU를 켠 별도 렌더 워커로 돌린다.**
  - 이유: 지금 워커는 `app.disableHardwareAcceleration()`과 `--disable-gpu`를 써서 WebGL 자체가 없다. GPU 워커는 OKR-2의 약 1/9 시간이다.
- **같은 컴퓨터에서는 같은 화면이 나온다. 다른 GPU 사이의 화소 일치는 보장하지 않는다.**
  - 이유: GPU 렌더는 기기마다 미세하게 다를 수 있다. 장면 결정성 규칙은 “같은 seek(t)에 같은 화면”이므로 같은 기기 기준이면 지켜진다.

## 미결

- [ ] GPU가 없거나 막힌 컴퓨터를 위한 대비책. 이번 시험에서는 소프트웨어 WebGL(SwiftShader)을 켜지 못했다. 시도한 플래그: `--enable-unsafe-swiftshader`, `--use-angle=swiftshader`, `--use-gl=angle --use-angle=swiftshader-webgl`. NF-D1에서 “안내 후 중단”과 “다른 실행 방식” 중 하나를 정한다.
- [ ] Windows(내장 GPU 노트북) 실측.
- [ ] 해상도 축소 렌더나 그림자 끄기는 측정하지 않았다. 속도가 충분해서 필요 없다.

재현: `pnpm build` 후 `node --experimental-strip-types packages/scenes/_spike/three-alien/bench.mjs hardware 1890 1 on`. 결과는 `packages/scenes/_spike/three-alien/hardware-1-shadows.json`, 임시 폴더는 `/private/tmp/short-cut-nf-s5/`.
참고: Codex 격리 환경에서는 Electron이 시작 단계에서 죽어 측정할 수 없었다(macOS 충돌 팝업이 반복됨). 그래서 이 시험은 격리 밖에서 실행했다.
