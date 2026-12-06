# S-1 정확한 프레임 렌더 시험

시험일은 2026-12-06이다. Apple M1 Max, 메모리 32 GiB, macOS 26.6.2에서 Electron 45.6.1, Node.js 22.23.2, Homebrew ffmpeg 8.1.1을 사용했다.

## 방법

- [시험 장면](../tools/spike-s1/scene.html)은 1080×1920 투명 캔버스에 움직이는 한글 제목, 프레임 카운터, 반투명 원을 그린다. `seek(t)`가 받은 시간으로 모든 위치와 번호를 계산한다. 30 fps 영상의 프레임 `n`은 `seek(n / 30)`으로 그린다.
- **오프스크린 `paint`**는 숨은 창에서 GPU 가속을 끈 소프트웨어 렌더링을 사용했다. `setFrameRate(60)`으로 페인트 빈도의 상한을 두고 `seek(t)` 이후 `invalidate()`를 호출했다. 페인트 이벤트에서 요청 번호가 들어 있는 이미지 하나를 골랐다. 60은 캡처 설정이고 결과 영상은 30 fps다.
- **`capturePage`**는 별도의 일반 숨은 창에서 `seek(t)` 이후 두 번의 `requestAnimationFrame`으로 브라우저 렌더링 경계를 기다리고 `capturePage(rect, { stayHidden: true, stayAwake: true })`를 호출했다. 이 Mac에서 원본 캡처는 2160×3840이었다. 1080×1920으로 축소한 뒤 같은 방식으로 프레임 번호와 알파를 확인했다.
- FFmpeg `testsrc`와 440 Hz `sine`으로 1080×1920, 30 fps, 60초 소스를 만들었다. 투명 PNG를 프레임 번호순으로 파일에 저장한 뒤 FFmpeg의 표준 입력으로 전달했다. `image2pipe`에 30 fps를 지정하고 `overlay=shortest=1:alpha=straight`로 합성했다. 인코더는 `h264_videotoolbox`로 고정했고 `-allow_sw 0`으로 소프트웨어 폴백을 껐다. AAC 오디오는 스트림 복사했다.

Electron의 [오프스크린 렌더링 가이드](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering/)와 [webContents API](https://www.electronjs.org/docs/latest/api/web-contents/)를 참고했다.

### ffmpeg 구성

설치된 바이너리는 `--enable-gpl`, `--enable-libx264` 옵션을 포함한 GPL 빌드다. 이번 시험에서 libx264 인코더 호출과 ffmpeg 바이너리 배포는 없었다. 제품에는 AD-12에 따라 LGPL 빌드를 사용해야 한다.

```text
--prefix=/opt/homebrew/Cellar/ffmpeg/8.1.1 --enable-shared --enable-pthreads --enable-version3 --cc=clang --host-cflags= --host-ldflags= --enable-ffplay --enable-gpl --enable-libsvtav1 --enable-libopus --enable-libx264 --enable-libmp3lame --enable-libdav1d --enable-libvmaf --enable-libvpx --enable-libx265 --enable-openssl --enable-videotoolbox --enable-audiotoolbox --enable-neon
```

## 측정 결과

캡처 시간에는 1,800회 `seek(t)`, 캡처, 프레임 번호와 알파 확인, PNG 변환과 저장을 포함한다. 합성·인코딩 시간에는 저장된 PNG 읽기, 파이프 전송, FFmpeg 합성·인코딩과 MP4 저장을 포함한다. 두 단계는 겹치지 않는다. 시험 원본 생성, 창 로드, 반복 해시 검사와 출력 검증은 측정 범위 밖이다. 메모리는 Electron 메인 프로세스의 최대 RSS다.

| 항목 | 오프스크린 `paint` | `capturePage` |
|---|---:|---:|
| 캡처 및 PNG 저장 | 36.43초 | 147.88초 |
| 합성·인코딩 | 5.11초 | 5.09초 |
| 두 단계 합계 | **41.54초** | **152.98초** |
| 번호 또는 기준 픽셀이 일치하지 않아 건너뛴 캡처 이미지 | 1,801장 | 0장 |
| Electron 메인 최대 RSS | 336.1 MiB | 723.5 MiB |

`paint` 이벤트에서 요청한 번호가 확인될 때까지 기다렸다. 건너뛴 이미지는 PNG나 최종 영상에 들어가지 않았다. `capturePage`의 측정에는 두 번의 렌더링 경계 대기와 2배 이미지의 축소가 포함된다. 이 Mac에서 두 방식 모두 OKR-2의 5분 기준을 충족했고, 오프스크린 방식의 두 단계 합계가 약 3.7배 빨랐다.

### 픽셀 결정성과 출력 검증

각 방식에서 `0 → 12.345 → 59.9 → 0 → 12.345 → 59.9`초 순서로 이동하고, 같은 시각의 1080×1920 전체 픽셀 버퍼를 SHA-256으로 비교했다. 각 방식에서 세 쌍 모두 일치했다. 방식 간 해시는 서로 달랐다. 두 방식의 캡처 배율과 래스터 경로가 달랐다.

| 시각 | 오프스크린 `paint` SHA-256 | `capturePage` SHA-256 |
|---:|---|---|
| 0초 | `ff9d6d4daf275f19bccffaa7a063f4cd92c28aa19e11cc38dc3cb75d4c6c3696` | `acfe72a803214f94d682f072e4f3c9bec8babd1e88ee1fe3a9f279c414f890c1` |
| 12.345초 | `6a830d898292ceb1626e9e9e0e283ec78ad0715207ff5f6bed45b8c4c597491d` | `74de5dd4dad7fdc634a01b14fc1f3dc68ab89a710bb7cedab6023ef087ed6b94` |
| 59.9초 | `958828291f55160836ea60d5e0aad3293303c0703892d9b6265525788642a3b1` | `9e859416887ed3ffeb560466356aaf25d42195e3f35d3b93d0cbe1c12847df8d` |

저장 전 각 프레임에서 투명, 반투명, 불투명 기준 픽셀의 알파가 각각 0, 128, 255인지 검사했다. 최종 MP4를 디코딩한 뒤 검정·흰색 기준 칸과 11비트 프레임 번호를 읽었다. `ffprobe`로 디코딩 프레임 수와 표시 타임스탬프를 독립적으로 검사했고, 오디오는 AAC 스트림 정보와 압축 패킷의 SHA-256을 원본과 비교했다.

두 MP4 모두 1080×1920, 30 fps, 60.0초였다. 번호 0~1,799와 타임스탬프 `n / 30`이 모두 일치해 누락·중복·순서 오류는 0건이었다. 두 출력의 48 kHz AAC 오디오 길이와 패킷 해시(`36a9c0023926383ce192b3103d75622d2582cbf3c8ab2be95ab5ef82725d4a15`)는 원본과 같았다.

## E3 권고

오프스크린 소프트웨어 `paint` 방식으로 시작한다. 이 Mac에서 원하는 크기의 투명 프레임을 바로 얻었다. E3의 정확성 시험에서도 이벤트가 어느 요청의 프레임인지 확인하고, 인코더에 제출하기 전에 프레임 순서를 검증한다. `capturePage`는 해상도와 배율을 별도로 검증할 수 있는 비교 경로로 둔다.

시험 범위는 이 Mac 한 대와 장면 하나다. 다른 GPU·배율·운영체제, 실제 프로젝트 장면의 복잡도, 인물 마스크 합성은 별도 측정이 필요하다.

## 재현

저장소 루트에서 실행한다. 각 방식의 캡처 정보, PNG 및 최종 영상은 Git에서 제외되는 `tools/spike-s1/out/<방식>/`에 저장된다.

- 오프스크린 결과는 [offscreen/composited.mp4](../tools/spike-s1/out/offscreen/composited.mp4)다.
- `capturePage` 결과는 [capture-page/composited.mp4](../tools/spike-s1/out/capture-page/composited.mp4)다.

```sh
pnpm install --frozen-lockfile
node tools/spike-s1/video.cjs source
for method in offscreen capture-page; do
  pnpm --filter @short-cut/desktop exec electron ../../tools/spike-s1/capture.cjs "$method" &&
    node tools/spike-s1/video.cjs compose "$method" &&
    node tools/spike-s1/video.cjs verify "$method" || exit $?
done
```
