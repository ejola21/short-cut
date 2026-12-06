# S-4 분석 엔진 비교

2026-12-06, Apple M1 Max 10코어·32 GiB, macOS 26.6.2 arm64에서 실시했다. 합성 데이터로 처리 방식과 패키징 비용을 비교했다. 실제 사람의 촬영 영상, 배경 소음, 조명 변화, Windows 구동은 별도 검증 범위다.

## A. 한국어 받아쓰기

### 입력과 측정 기준

[직접 쓴 대본](../tools/spike-s4/phrases.txt)의 15개 한국어 문구를 macOS 내장 Yuna로 하나씩 합성했다. [음원 준비 코드](../tools/spike-s4/audio.py)는 각 16 kHz 모노 클립의 첫·마지막 샘플을 절댓값 96 이상 기준으로 찾고, 그 범위를 결합하면서 0.35·0.65·0.90초 무음을 순환 삽입한다. 총 61.924초이며 각 문구의 시작·끝을 샘플 번호로 기록했다. 단어별 수작업 주석이 있는 자료는 아니다. S-3 대본도 같은 조건으로 다시 합성했고, 30초 WAV의 SHA-256이 S-3 기록과 동일했다.

두 엔진에 한국어, 빔 크기 5, 스레드 4개를 지정했다. whisper.cpp는 GGML 기본 모델과 Metal을, faster-whisper 1.2.1은 Systran 모델과 CTranslate2 4.9.2 CPU int8을 사용했다. 후자는 별도 LGPL FFmpeg 8.1.1 CLI로 WAV를 16 kHz float32 PCM으로 디코딩한 뒤 NumPy 배열을 넘겼다. whisper.cpp는 `-ml 1 -sow`와 `-dtw <모델> -nfa`를 분리해 전체 JSON을 저장했다. Flash Attention을 켠 첫 시도에서 CLI가 DTW를 끄고 토큰 시간에 `-1`을 기록했다.

CER은 NFC 정규화 후 공백과 문장부호를 제외한 문자 편집 거리다. 문구 경계는 인식 문자열을 정답에 정렬하여 첫 글자와 마지막 글자가 각각 정확히 대응한 경우에만 잰다. 시작과 끝의 매칭 수가 달라질 수 있으므로 아래에 분모를 표시했다. 일반 whisper.cpp 모드는 단어 분할 세그먼트의 시작·끝을 사용했다. DTW 모드는 토큰의 `t_dtw`를 시작 시각으로, 별도로 출력된 토큰 종료 시각을 끝으로 사용했다. 이 끝 시각은 DTW 자체의 산출물이 아니다.

매 측정에 새 프로세스를 띄웠다. 표의 로드는 각 엔진의 모델 초기화 시간, 전체는 실행·디코딩·추론·출력의 경과 시간, 메모리는 macOS `/usr/bin/time -lp`의 프로세스 최대 RSS다. OS 파일 캐시는 비우지 않았고 GPU·ANE의 별도 메모리 사용량은 측정하지 않았다.

### 빌드와 모델 출처

- [whisper.cpp v1.9.6](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.6), MIT. [빌드 스크립트](../tools/spike-s4/build-whisper.sh)에서 Release, 정적 라이브러리, Metal 및 내장 Metal 커널을 지정했다. 처음 빌드는 29.96초, `whisper-cli`는 8,183,944 B였다.
- whisper.cpp 모델은 [GGML 공식 변환 저장소](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1)의 `ggml-small.bin`과 `ggml-medium.bin`, MIT 표기다. faster-whisper 모델은 기존 S-3과 같은 [small](https://huggingface.co/Systran/faster-whisper-small/tree/536b0662742c02347bc0e980a01041f333bce120)·[medium](https://huggingface.co/Systran/faster-whisper-medium/tree/08e178d48790749d25932bbc082711ddcfdfbc4f) 스냅샷이며 MIT 표기다. [원본 Whisper 저장소](https://github.com/openai/whisper#license)에서 코드와 모델에 MIT를 명시한다.
- [FFmpeg 8.1.1](https://ffmpeg.org/releases/ffmpeg-8.1.1.tar.xz)을 [별도 스크립트](../tools/spike-s4/build-ffmpeg.sh)로 빌드했다. `-L`은 LGPL 2.1 이상을 표시했다. 빌드에 GPL·nonfree·libx264 옵션이 없다.

| 모델 | whisper.cpp 다운로드 | faster-whisper 전체 스냅샷 | faster-whisper 첫 다운로드 |
|---|---:|---:|---:|
| small | 487,601,967 B | 486,212,372 B | 13.65초 |
| medium | 1,533,763,059 B | 1,530,571,735 B | 35.41초 |

### 정확도·속도

| 엔진·모델·시간 방식 | 61.9초 CER | S-3 CER | 61.9초 전체 / 로드 | S-3 전체 / 로드 | 최대 RSS 61.9초 / S-3 |
|---|---:|---:|---:|---:|---:|
| whisper.cpp small 단어 분할 | 3.26% | 1.45% | 2.43 / 0.24초 | 1.46 / 0.21초 | 910 / 880 MiB |
| whisper.cpp small DTW | 3.26% | 1.45% | 3.26 / 0.19초 | 1.74 / 0.22초 | 925 / 902 MiB |
| whisper.cpp medium 단어 분할 | 2.90% | 0.72% | 6.01 / 1.06초 | 2.40 / 0.57초 | 2,147 / 2,188 MiB |
| whisper.cpp medium DTW | 2.90% | 0.72% | 6.06 / 0.52초 | 2.60 / 0.51초 | 2,212 / 2,202 MiB |
| faster-whisper small 단어 시간 | 2.90% | 1.45% | 9.63 / 0.68초 | 5.50 / 0.46초 | 1,192 / 1,070 MiB |
| faster-whisper medium 단어 시간 | 2.17% | 0.72% | 24.87 / 1.17초 | 8.71 / 1.15초 | 2,307 / 2,188 MiB |

| 61.9초 문구 경계 | 시작 평균 / 최대 | 시작 매칭 | 끝 평균 / 최대 | 끝 매칭 |
|---|---:|---:|---:|---:|
| whisper.cpp small 단어 분할 | 76 / 283 ms | 14/15 | 518 / 854 ms | 15/15 |
| whisper.cpp small DTW | 182 / 347 ms | 14/15 | 369 / 854 ms | 15/15 |
| whisper.cpp medium 단어 분할 | 117 / 450 ms | 15/15 | 561 / 993 ms | 15/15 |
| whisper.cpp medium DTW | 287 / 547 ms | 15/15 | 401 / 873 ms | 15/15 |
| faster-whisper small 단어 시간 | 153 / 906 ms | 15/15 | 226 / 306 ms | 15/15 |
| faster-whisper medium 단어 시간 | 167 / 450 ms | 15/15 | 367 / 802 ms | 15/15 |

Metal 단어 분할은 긴 음원에서 CPU int8보다 약 4배 빨랐다. 문구 끝의 평균 오차는 이 입력에서 faster-whisper small이 가장 작았고, 문구 시작의 평균 오차는 whisper.cpp small 단어 분할이 가장 작았다. S-3의 CER은 모델 크기가 같으면 모두 같았다. 각 조합은 한 번씩 측정했고, 두 엔진의 백엔드와 정밀도가 다르므로 같은 실행 장치의 엔진 성능 비교로 해석하지 않는다.

### Core ML 추가 시험

같은 [MIT 표기 GGML 모델 저장소](https://huggingface.co/ggerganov/whisper.cpp/blob/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-encoder.mlmodelc.zip)에서 small Core ML 인코더 ZIP을 받았다. SHA-256은 `de43fb9fed471e95c19e60ae67575c2bf09e8fb607016da171b06ddad313988b`다. 163,083,239 B를 내려받아 모델 옆에 `ggml-small-encoder.mlmodelc`로 풀었다. 디스크에서 약 192 MB를 차지했다. Xcode 26.3에서 CMake의 추가 빌드 인자 `-DWHISPER_COREML=ON`을 사용했고 새 빌드는 27.56초, CLI는 8,208,984 B였다. 로그에서 Core ML 인코더가 로드된 것을 확인했다. 사전 변환본을 쓰지 못하는 경우 공식 절차는 Python 3.11 환경에 `ane_transformers`, `openai-whisper`, `coremltools`를 설치하고 `models/generate-coreml-model.sh small`로 변환한 뒤 Xcode Core ML 도구로 컴파일하는 것이다.

S-3 30초 파일을 small 단어 분할로 실행했을 때 첫 프로세스는 53.01초, 두 번째는 1.47초였고 최대 RSS는 각각 1,081·900 MiB였다. 내부 모델 로드 지표는 0.23·0.18초였지만 첫 실행의 전체 시간은 그보다 훨씬 길었다. 두 실행의 CER은 1.45%로 같았다. small만 검증했고 Core ML을 공통 수치와 패키징 합계에 포함하지 않았다.

### PyAV 의존성

PyAV 16.1.0 휠의 `av.library_versions`에서 libavcodec 62.11.100, libavformat 62.3.100, libavutil 60.8.100을 확인했다. `avcodec_license()`는 LGPL 3 이상이라고 표시하지만 `avcodec_configuration()`에는 `--enable-libx264 --enable-libx265`가 있고, 휠에 각각 `libx264.165.dylib`, `libx265.215.dylib`가 들어 있다. 이 결과는 S-3과 같다.

가상 환경에서 PyAV를 제거한 뒤 `import faster_whisper`는 `faster_whisper/audio.py`의 모듈 최상단 `import av`에서 `ModuleNotFoundError: No module named 'av'`로 실패했다. 일반 NumPy 경로는 런타임 오디오 디코딩을 우회하지만 이 import 의존성은 그대로다.

진단용 프로세스 안에서만 빈 `av` 모듈을 등록하고 LGPL FFmpeg의 float32 PCM 배열을 넘겨 S-3 음성을 small로 처리했다. 전체 4.02초, 모델 로드 0.38초, 추론 3.40초, 최대 RSS 약 1,047 MiB를 기록했다. PyAV를 설치한 NumPy 경로와 텍스트 및 46개 단어 타임스탬프가 모두 일치했다. 이 우회 코드는 저장소에 넣지 않았다. 제품이 PyAV를 제거하려면 `decode_audio()` 안으로 import를 지연시키거나 디코더를 분리하고 패키지 의존성을 선택 사항으로 바꾼 뒤, 깨끗한 환경에서 NumPy 경로를 검증해야 한다. 단일 진단 실행과 기존 5.50초의 차이로 PyAV 제거 자체의 성능 이득을 판단할 수는 없다.

## B. 얼굴 검출과 사람 마스크

[로컬 합성 코드](../tools/spike-s4/vision-python.py)로 얼굴·어깨·입 움직임을 그렸다. 개인 영상과 카메라는 사용하지 않았다. 540×360 RGB, 30 fps, 300프레임을 FFV1 10초 영상으로도 저장했다. 추론은 영상 디코딩 비용을 분리하기 위해 동일한 RGB 바이트를 양쪽에 같은 순서로 넣어 비교했다. 최초 프레임으로 10회 워밍업한 뒤 300프레임을 측정했다. 웹은 [숨은 Electron 창](../tools/spike-s4/vision-web.cjs)과 로컬 설치된 `@mediapipe/tasks-vision 1.3.0`을 사용했다. WASM·모델·프레임은 로컬 HTTP에서만 제공하고 요청 가로채기로 외부 통신을 막았다. Python은 MediaPipe 1.3.0 Image Segmenter와 OpenCV 5.1.0.95 FaceDetectorYN(ONNX Runtime 백엔드)을 사용했다. 얼굴 검출 신뢰도 문턱은 두 경로 모두 0.5다.

브라우저 얼굴 시간은 `detectForVideo`의 동기 호출, 마스크 시간은 `segmentForVideo`와 CPU 픽셀 읽기를 포함한다. Python 얼굴 시간은 RGB→BGR 변환을 포함하고 마스크 시간은 추론 및 픽셀 복사를 포함한다. 모델 초기화, 영상 디코딩, 파일 출력은 여기서 제외한다. IoU는 프레임별 마스크 교집합을 합집합으로 나눈 값이며 양쪽 마스크가 빈 프레임은 제외한다. 얼굴 중심 거리는 같은 프레임에서 양쪽 검출이 있는 경우만 비교한다.

| 모델 | 쓰임 | 라이선스 근거 |
|---|---|---|
| [BlazeFace Short Range float16](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) | 웹 얼굴 검출 | [Google LiteRT 배포 모델 카드](https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range)의 Apache 2.0 표기 |
| [Selfie Segmenter float16](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite) | 웹·Python 사람 마스크 | [Google 모델 카드](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf)의 Apache 2.0 표기 |
| [YuNet 2026년 5월 모델](https://github.com/opencv/opencv_zoo/tree/47534e27c9851bb1128ccc0102f1145e27f23f98/models/face_detection_yunet) | Python 얼굴 검출 | OpenCV Zoo 해당 디렉터리 MIT |

| 방식 | 얼굴 평균 / p95 (ms) | 마스크 평균 / p95 (ms) | 얼굴 / 마스크 검출 | 마스크 IoU¹ | 얼굴 중심 평균 / p95¹ |
|---|---:|---:|---:|---:|---:|
| Python CPU | 4.30 / 5.10 | 6.13 / 8.20 | 300/300 · 300/300 | 기준 | 기준 |
| Python Metal 사람 마스크 | 4.57 / 5.63 | 5.32 / 6.29 | 300/300 · 300/300 | 0.99719 | 0.00 / 0.00 px |
| Electron 웹 CPU | 4.00 / 4.40 | 9.91 / 10.30 | 300/300 · 300/300 | 0.99999 | 18.06 / 21.53 px |
| Electron 웹 GPU | 5.79 / 7.81 | 8.97 / 11.50 | 300/300 · 300/300 | 0.99704 | 16.52 / 20.00 px |

¹ Python CPU 대비 300개 프레임 쌍이다. 웹 GPU와 Python Metal 사람 마스크를 직접 비교한 IoU는 0.99899다. Python GPU 행에서 GPU를 쓴 것은 사람 마스크이며, YuNet은 두 행 모두 CPU다. Python 로그에서 Metal delegate 초기화가 확인됐다. 웹 두 실행에서 각 2건의 로컬 주소 밖 요청이 차단되었고 300프레임 모두 처리했다. 합성 얼굴 하나를 움직였으므로 IoU는 두 구현의 출력 일치도이며 실제 사람 마스크 정확도를 나타내지 않는다.

## C. 패키징 영향

기준은 기본 모델을 받은 뒤의 디스크 용량이다. 수치는 압축 다운로드와 구분한 십진 MB다. 두 경로에 공통인 Electron 45.6.1 앱은 이 Mac에서 약 265 MB, 공식 Windows x64 ZIP 내부는 약 375 MB다. AD-10에 따라 모델을 첫 실행에 따로 내려받을 경우 설치 파일 자체에는 이 모델의 크기가 더해지지 않는다.

| 구성 | macOS arm64 추정 | Windows x64 추정 |
|---|---:|---:|
| Python 없이, small 포함 | 약 792 MB | 약 899~909 MB |
| Python 없이, medium 포함 | 약 1,839 MB | 약 1,945~1,955 MB |
| Python 유지, small 포함 | 약 1,247 MB | 약 1,424~1,464 MB |
| Python 유지, medium 포함 | 약 2,292 MB | 약 2,469~2,509 MB |

Python 없는 경로는 Electron, whisper.cpp 실행 파일, Web Tasks의 로컬 JS·WASM 30.70 MB, 웹 모델 약 0.48 MB, GGML 모델 한 개를 합산했다. 실행 파일은 macOS 실측 8.18 MB, Windows 예상 5~15 MB다. Python 경로는 Electron, python-build-standalone(릴리스 파일을 풀었을 때 macOS 약 47.1 MB, Windows 약 62.8 MB), 의존 패키지, B의 Python 모델 약 0.48 MB, Systran 모델 한 개의 합이다. PyAV를 뺀 macOS 시험 환경은 약 448 MB였고 Windows 주요 휠 5개(MediaPipe, OpenCV, ONNX Runtime, CTranslate2, NumPy)는 ZIP 내부 합계 약 410 MB다. Windows 나머지 의존성에 90~130 MB를 잡았다. 출시용 LGPL PyAV를 넣는다면 그 크기가 추가된다. 두 경로에 공통인 최종 FFmpeg·앱 자원의 크기와 압축률은 미확정이라 표에서 제외했다.

Windows에서는 두 경로 모두 서명과 깨끗한 시스템에서의 검증이 필요하다. 이 시험에서 Windows 실행이나 서명, 설치 파일 패키징은 수행하지 않았다.

- **Python 없이 구성하는 경우** Windows x64에서 Visual Studio Build Tools와 CMake로 whisper.cpp를 빌드하고, CPU 빌드의 예로 `cmake -S . -B build-win -A x64 -DBUILD_SHARED_LIBS=OFF -DGGML_METAL=OFF`, `cmake --build build-win --config Release --target whisper-cli`를 쓸 수 있다. EXE와 추가 DLL을 서명하고 MSVC 런타임 포함 여부를 확인한다. Electron 리소스에 필요한 WASM, JS, 모델을 두고 설치 직후 외부 통신 차단 상태에서 로드한다. Windows WebGL GPU delegate와 CPU 폴백을 실기로 확인한다.
- **Python을 유지하는 경우** Windows x64의 python-build-standalone과 동일 ABI의 CTranslate2·MediaPipe·OpenCV 휠을 고정한다. PyAV를 유지하면 같은 대상에 맞는 LGPL 공유 FFmpeg를 MSYS2 또는 MSVC 도구로 빌드하고 PyAV 소스를 해당 헤더와 DLL에 연결해 휠을 만든다. Python EXE와 의존 DLL에 서명하고, 휠에 실제 포함된 라이브러리를 검사한다. PyAV를 없애면 공식 import 경로에서 PyAV를 요구하지 않는 버전이나 변경을 확정해야 한다. Python 경로 폴백과 CPU int8, 사람 마스크 결과를 한글 프로필에서 실기로 확인한다.

최종 선택은 이 시험 결과와 Windows 검증, 실제 영상 샘플의 결과를 함께 보고 결정한다.

## 실행 재현

모든 다운로드와 빌드는 ASCII 임시 경로 `$work`에 둔다. 위 버전의 whisper.cpp와 FFmpeg 소스를 각각 `$work/whisper.cpp-1.9.6`, `$work/ffmpeg-8.1.1`에 푼다. GGML 가중치 `ggml-small.bin`·`ggml-medium.bin` 및 B 모델 `face.tflite`·`selfie.tflite`·`yunet.onnx`를 위 출처에서 받아 `$work/models`에 저장한다.

```sh
export PYTHONUTF8=1 HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_TELEMETRY=1
uv venv --python 3.12 "$work/python"
uv pip install --python "$work/python/bin/python" faster-whisper==1.2.1 ctranslate2==4.9.2 av==16.1.0 mediapipe==1.3.0 opencv-contrib-python==5.1.0.95 numpy==2.5.5
npm install --prefix "$work/web" --save-exact --ignore-scripts @mediapipe/tasks-vision@1.3.0
HF_HOME="$work/hf" "$work/python/bin/python" -c 'from faster_whisper.utils import download_model; download_model("small", revision="536b0662742c02347bc0e980a01041f333bce120"); download_model("medium", revision="08e178d48790749d25932bbc082711ddcfdfbc4f")'
sh tools/spike-s4/build-whisper.sh "$work/whisper.cpp-1.9.6" "$work/whisper-metal"
sh tools/spike-s4/build-ffmpeg.sh "$work/ffmpeg-8.1.1" "$work/fflg"
"$work/python/bin/python" tools/spike-s4/audio.py "$work/fflg/bin/ffmpeg" "$work/media"
sh tools/spike-s4/bench-a.sh "$work"

mkdir -p "$work/b"
"$work/python/bin/python" tools/spike-s4/vision-python.py "$work/media/frames.rgb"
"$work/fflg/bin/ffmpeg" -f rawvideo -pixel_format rgb24 -video_size 540x360 -framerate 30 -i "$work/media/frames.rgb" -c:v ffv1 -pix_fmt bgr0 "$work/media/synthetic.mkv"
OPENCV_FORCE_DNN_ENGINE=4 "$work/python/bin/python" tools/spike-s4/vision-python.py "$work/media/frames.rgb" --models "$work/models" --output "$work/b/python-CPU.json"
OPENCV_FORCE_DNN_ENGINE=4 "$work/python/bin/python" tools/spike-s4/vision-python.py "$work/media/frames.rgb" --models "$work/models" --output "$work/b/python-GPU.json" --gpu
for backend in CPU GPU; do
  pnpm --filter @short-cut/desktop exec electron ../../tools/spike-s4/vision-web.cjs "$work/web/node_modules/@mediapipe/tasks-vision" "$work/models" "$work/media/frames.rgb" "$work/b/web-$backend.json" "$backend" "--user-data-dir=$work/electron-$backend"
done
"$work/python/bin/python" tools/spike-s4/score-vision.py "$work/b/python-CPU.json" "$work/b/python-GPU.json" "$work/b/web-CPU.json" "$work/b/web-GPU.json"
```
