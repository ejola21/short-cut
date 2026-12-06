# S-3 한글 경로와 한국어 받아쓰기 시험

2026-12-06에 Apple M1 Max, macOS 26.6.2 arm64에서 실제 계정을 추가하지 않고 계정의 홈·캐시 경로를 모의했다. `HOME`을 `/tmp/short-cut-t4.SKcLzxPk/한글사용자/홈`으로 지정했다. `TMPDIR`, `XDG_CACHE_HOME`, `HF_HOME`, `UV_CACHE_DIR` 및 런타임과 가상 환경도 그 안에 뒀다. 운영체제 로그인명과 실제 사용자 프로필 권한은 이 시험의 범위 밖이다.

## 런타임과 시험 음원

- [python-build-standalone CPython 3.12.12, 20251209 arm64 macOS install_only](https://github.com/astral-sh/python-build-standalone/releases/download/20251209/cpython-3.12.12%2B20251209-aarch64-apple-darwin-install_only.tar.gz)의 SHA-256은 `c53781d2dc3bf2fd8a4dcc21843ce11f3ec5b1993442f4f78ee01bec73da0997`이다.
- uv 0.9.17로 다운로드한 런타임을 지정해 가상 환경을 만들고 [faster-whisper 1.2.1](https://pypi.org/project/faster-whisper/1.2.1/)을 설치했다. 성공한 측정은 CTranslate2 4.9.2, PyAV 16.1.0, huggingface-hub 2.6.0을 사용했다.
- [직접 작성한 한국어 대본](../tools/spike-s3/speech.txt)을 macOS 내장 Yuna 음성으로 `say -v Yuna -r 130 -f tools/spike-s3/speech.txt -o "$job/speech.aiff"`로 합성했다. 원음은 28.406032초다. S-2의 LGPL FFmpeg 8.1.1로 `-af apad -t 30 -ac 1 -ar 16000 -c:a pcm_s16le`를 지정해 끝에 무음을 더했다.
- ASCII 경로의 `job/speech.aiff`와 한글 경로의 `한글 작업/음성 원본.aiff`를 각각 FFmpeg로 변환했다. 두 WAV는 16 kHz 모노 PCM, 정확히 30초였으며 SHA-256이 `b1dabb0ab45c3e1f6465c937d0960534de0882cc28c5fd218e4cca4403fff925`로 일치했다.
- [시험 스크립트](../tools/spike-s3/transcribe.py)는 모델을 먼저 내려받고 각 시험을 새 프로세스에서 실행한다. CPU int8, 스레드 4개, 언어 `ko`, 빔 크기 5, 단어 타임스탬프를 사용했다. 모델 로드와 `transcribe()`부터 세그먼트 반복 완료까지의 시간을 따로 잰다. CER은 NFC 정규화 후 공백과 구두점을 제거하고 문자 편집 거리를 기준 문자 수로 나눈 값이다.

## 실패와 수정

처음 버전 범위를 고정하지 않고 설치했을 때 resolver가 PyAV 19.0.2를 선택했다. `small`·`medium`, ASCII·한글 입력, UTF-8 모드 켬·끔의 여덟 조합 모두 모델을 로드한 뒤 오디오 열기에서 동일한 오류로 실패했다. 공통 오류 원문이다.

```text
  File "/tmp/short-cut-t4.SKcLzxPk/한글사용자/홈/venv/lib/python3.12/site-packages/faster_whisper/transcribe.py", line 876, in transcribe
    audio = decode_audio(audio, sampling_rate=sampling_rate)
            ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/tmp/short-cut-t4.SKcLzxPk/한글사용자/홈/venv/lib/python3.12/site-packages/faster_whisper/audio.py", line 46, in decode_audio
    with av.open(input_file, mode="r", metadata_errors="ignore") as container:
         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "av/container/core.py", line 479, in av.container.core.open
TypeError: open() got an unexpected keyword argument 'metadata_errors'
```

`av.open.__doc__`에서 19.0.2에는 `metadata_errors`가 없고 16.1.0에는 있음을 확인했다. `uv pip install --python "$HOME/venv/bin/python" 'av==16.1.0'`으로 바꿔 같은 조합을 다시 실행했다. 모델 다운로드의 비인증 요청 안내와 CTranslate2의 MPS 사용 안내는 경고였으며 시험은 CPU int8을 유지했다.

PyAV 휠의 내장 FFmpeg는 S-2에서 빌드한 CLI와 별개다. 시험에 사용한 macOS PyAV 16.1.0 휠의 `avcodec_license()`는 `LGPL version 3 or later`를 반환했지만 `avcodec_configuration()`에 `--enable-libx264 --enable-libx265`가 있었고 `otool -L`과 휠 파일 목록에서 두 라이브러리의 동적 링크와 포함을 확인했다. 이 휠은 시험용 임시 환경에서 사용했다. E8은 AD-12에 맞는 FFmpeg에 연결한 PyAV 묶음을 준비하고 포함된 라이브러리까지 검증해야 한다.

## 모델 다운로드

`HF_HOME/hub/models--Systran--faster-whisper-<모델>/` 아래에 저장했다. 표의 용량은 첫 다운로드에서 받은 스냅샷 파일들의 바이트 합계이며 모델 바이너리와 설정·토크나이저 등을 포함한다. 모델 다운로드 시간과 로컬 모델 로드 시간은 별개다.

| 모델 | 모델 바이너리 | 전체 스냅샷 | 최초 다운로드 | 모델 리비전 |
|---|---:|---:|---:|---|
| [small](https://huggingface.co/Systran/faster-whisper-small/tree/536b0662742c02347bc0e980a01041f333bce120) | 483,546,902 B | 486,212,372 B | 13.69초 | `536b0662742c02347bc0e980a01041f333bce120` |
| [medium](https://huggingface.co/Systran/faster-whisper-medium/tree/08e178d48790749d25932bbc082711ddcfdfbc4f) | 1,527,906,378 B | 1,530,571,735 B | 38.27초 | `08e178d48790749d25932bbc082711ddcfdfbc4f` |

## macOS 결과

| 모델 | WAV 경로 | `PYTHONUTF8` | 로드 초 | 받아쓰기 초 | CER |
|---|---|---|---:|---:|---:|
| small | ASCII | `1` | 0.389 | 4.244 | 1.45% |
| small | ASCII | 미설정 | 0.387 | 3.813 | 1.45% |
| small | 한글 | `1` | 0.385 | 3.756 | 1.45% |
| small | 한글 | 미설정 | 0.389 | 3.763 | 1.45% |
| medium | ASCII | `1` | 1.146 | 7.204 | 0.72% |
| medium | ASCII | 미설정 | 1.084 | 7.095 | 0.72% |
| medium | 한글 | `1` | 1.084 | 6.981 | 0.72% |
| medium | 한글 | 미설정 | 1.127 | 6.936 | 0.72% |

PyAV 고정 뒤 여덟 조합에서 모두 성공했다. `sys.flags.utf8_mode`는 설정 시 1, 미설정 시 0이었고 두 경우 모두 파일시스템 및 로캘 인코딩은 UTF-8이었다. 모델별 출력 문자열은 네 조합에서 동일했다. 기준 138자에서 `small`은 2자 오류(`중간에`의 `에`, `뒤`), `medium`은 1자 오류(`뒤`)였다. 단어 타임스탬프는 `small` 46개(0.00~28.12초), `medium` 47개(0.00~28.44초)였다.

이 Mac의 모의 경로에서 한글을 피하거나 `PYTHONUTF8=1`을 지정해야만 성공하는 상황은 재현되지 않았다. 제품에서는 플랫폼과 로캘이 다를 때의 동작을 위해 AD-11의 ASCII 작업 경로 및 `PYTHONUTF8=1`을 유지한다. macOS 대체 위치는 `/Users/Shared/ShortCut/<사용자 해시>`다.

E2 기본 모델은 `small`을 권고한다. 이 합성 음성에서 `medium`은 문자 오류 1개를 줄이는 데 모델 용량이 약 3.1배, 받아쓰기 시간이 약 1.7~1.9배였다. 실제 촬영 음성과 소음이 있는 표본에서 `medium` 선택 옵션의 정확도 이득을 추가로 측정한다.

### 재현 명령

같은 시험을 재현하려면 앞의 런타임 묶음을 `HOME/runtime`에 풀고 S-2에서 빌드한 LGPL ffmpeg를 사용한다. 아래에서는 `root`를 시험용 ASCII 임시 경로, `ffmpeg`를 그 바이너리의 절대 경로로 지정한 상태에서 실행한다.

```sh
export HOME="$root/한글사용자/홈"
export TMPDIR="$HOME/tmp" XDG_CACHE_HOME="$HOME/cache" HF_HOME="$HOME/huggingface"
export UV_CACHE_DIR="$XDG_CACHE_HOME/uv" HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_TELEMETRY=1
job="$root/job"
mkdir -p "$TMPDIR" "$UV_CACHE_DIR" "$HF_HOME" "$job" "$HOME/한글 작업"
PYTHONUTF8=1 uv venv --no-project --python "$HOME/runtime/python/bin/python3.12" "$HOME/venv"
python="$HOME/venv/bin/python"
PYTHONUTF8=1 uv pip install --python "$python" faster-whisper==1.2.1 av==16.1.0
say -v Yuna -r 130 -f tools/spike-s3/speech.txt -o "$job/speech.aiff"
"$ffmpeg" -v error -y -i "$job/speech.aiff" -af apad -t 30 -ac 1 -ar 16000 -c:a pcm_s16le "$job/speech.wav"
cp "$job/speech.aiff" "$HOME/한글 작업/음성 원본.aiff"
"$ffmpeg" -v error -y -i "$HOME/한글 작업/음성 원본.aiff" -af apad -t 30 -ac 1 -ar 16000 \
  -c:a pcm_s16le "$HOME/한글 작업/한국어 음성.wav"

tool=tools/spike-s3/transcribe.py
text=tools/spike-s3/speech.txt
for model in small medium; do
  if [ "$model" = small ]; then
    revision=536b0662742c02347bc0e980a01041f333bce120
  else
    revision=08e178d48790749d25932bbc082711ddcfdfbc4f
  fi
  result=$(PYTHONUTF8=1 "$python" "$tool" download "$model" --revision "$revision")
  printf '%s\n' "$result"
  snapshot=$(printf '%s\n' "$result" | jq -r .snapshot)
  for audio in "$job/speech.wav" "$HOME/한글 작업/한국어 음성.wav"; do
    HF_HUB_OFFLINE=1 PYTHONUTF8=1 "$python" "$tool" run "$snapshot" "$audio" "$text"
    HF_HUB_OFFLINE=1 env -u PYTHONUTF8 "$python" "$tool" run "$snapshot" "$audio" "$text"
  done
done
```

## Windows 체크리스트

한글 사용자 이름으로 로그인한 Windows 11 x64에서 Windows PowerShell 5.1을 연다. 계정 이름과 실제 프로필 경로는 다를 수 있으므로 두 값을 출력하고 `USERPROFILE` 자체에 한글이 있는지 확인한다. 테스트할 체크아웃 루트에서 다음을 실행한다. [MSYS2에서 빌드한 S-2 LGPL ffmpeg](spike-s2-encoder.md#windows-체크리스트), [uv](https://docs.astral.sh/uv/getting-started/installation/), [python-build-standalone Windows x64 릴리스](https://github.com/astral-sh/python-build-standalone/releases/tag/20251209)를 사용한다. 한국어 음성이 없으면 Windows 언어 설정에서 한국어 음성을 설치하고 `GetInstalledVoices()`를 다시 확인한다.

```powershell
$env:USERNAME
$env:USERPROFILE
if ($env:USERPROFILE -notmatch '[가-힣]') { throw '한글이 포함된 실제 프로필 경로가 필요합니다.' }
$repo = (Get-Location).Path
$tool = Join-Path $repo 'tools\spike-s3\transcribe.py'
$text = Join-Path $repo 'tools\spike-s3\speech.txt'
$ffmpeg = 'C:\Temp\shortcut-s2\prefix\bin\ffmpeg.exe'
$ffprobe = 'C:\Temp\shortcut-s2\prefix\bin\ffprobe.exe'
$env:Path = "C:\Temp\shortcut-s2\prefix\bin;C:\Temp\shortcut-s2\prefix\lib;C:\msys64\ucrt64\bin;$env:Path"
$koreanRoot = Join-Path $env:USERPROFILE 'ShortCut-시험'
$koreanAudio = Join-Path $koreanRoot '한글 작업'
New-Item -ItemType Directory -Force $koreanAudio | Out-Null
$raw = Join-Path $koreanAudio '음성 원본.wav'
$wave = Join-Path $koreanAudio '한국어 음성.wav'

Add-Type -AssemblyName System.Speech
$tts = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $tts.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'ko-KR' }
if (!$voices) { throw 'System.Speech에서 한국어 음성을 사용할 수 없습니다.' }
$tts.SelectVoice(($voices | Select-Object -First 1).VoiceInfo.Name)
$tts.Rate = 1
$tts.SetOutputToWaveFile($raw)
$tts.Speak((Get-Content -Raw -Encoding UTF8 $text))
$tts.Dispose()
& $ffprobe -v error -show_entries format=duration -of csv=p=0 $raw
& $ffmpeg -v error -y -i $raw -af apad -t 30 -ac 1 -ar 16000 -c:a pcm_s16le $wave
& $ffprobe -v error -show_entries stream=codec_name,sample_rate,channels,duration -of compact $wave
```

기대 결과는 한글 폴더와 파일명에서 FFmpeg가 PCM s16le, 모노, 16 kHz, 30.0초 WAV를 만들고 Python이 이를 읽는 것이다. 원음이 30초보다 길면 `$tts.Rate`를 올려 생성 블록을 다시 실행해 마지막 문장이 잘리지 않게 한다. 변환 실패 시 오류를 그대로 남기고 아래 대체 경로 블록에서 원음 복사 후 변환부터 진행한다.

다음 함수는 같은 PowerShell 세션에서 실행한다. 다운로드마다 `Get-FileHash`를 기록하고, 같은 아키텍처의 반복 실행에서 비교한다.

```powershell
$uri = 'https://github.com/astral-sh/python-build-standalone/releases/download/20251209/cpython-3.12.12%2B20251209-x86_64-pc-windows-msvc-install_only_stripped.tar.gz'
function Test-WhisperPaths([string]$Root, [string]$Audio) {
  $env:HOME = $Root
  $env:TMPDIR = Join-Path $Root 'tmp'
  $env:TEMP = $env:TMPDIR
  $env:TMP = $env:TMPDIR
  $env:XDG_CACHE_HOME = Join-Path $Root 'cache'
  $env:UV_CACHE_DIR = Join-Path $env:XDG_CACHE_HOME 'uv'
  $env:HF_HOME = Join-Path $Root 'huggingface'
  $env:HF_HUB_DISABLE_XET = '1'
  $env:HF_HUB_DISABLE_TELEMETRY = '1'
  Remove-Item Env:HF_HUB_OFFLINE,Env:HF_HUB_CACHE -ErrorAction SilentlyContinue
  $runtime = Join-Path $Root 'runtime'
  New-Item -ItemType Directory -Force $env:TMPDIR,$env:XDG_CACHE_HOME,$env:HF_HOME,$runtime | Out-Null
  $archive = Join-Path $runtime 'python.tar.gz'
  Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $archive
  Get-FileHash -Algorithm SHA256 $archive
  tar.exe -xf $archive -C $runtime
  $base = Join-Path $runtime 'python\python.exe'
  $env:PYTHONUTF8 = '1'
  $venv = Join-Path $Root 'venv'
  uv venv --no-project --python $base $venv
  if ($LASTEXITCODE) { throw 'uv venv 실패' }
  $python = Join-Path $venv 'Scripts\python.exe'
  uv pip install --python $python faster-whisper==1.2.1 av==16.1.0
  if ($LASTEXITCODE) { throw 'faster-whisper 설치 실패' }
  foreach ($model in 'small','medium') {
    Remove-Item Env:HF_HUB_OFFLINE -ErrorAction SilentlyContinue
    $env:PYTHONUTF8 = '1'
    $revision = if ($model -eq 'small') { '536b0662742c02347bc0e980a01041f333bce120' } else { '08e178d48790749d25932bbc082711ddcfdfbc4f' }
    $download = & $python $tool download $model --revision $revision
    if ($LASTEXITCODE) { throw "$model 다운로드 실패" }
    $download
    $snapshot = ($download | ConvertFrom-Json).snapshot
    $env:HF_HUB_OFFLINE = '1'
    & $python $tool run $snapshot $Audio $text
    Remove-Item Env:PYTHONUTF8
    & $python $tool run $snapshot $Audio $text
  }
}
Test-WhisperPaths $koreanRoot $wave
```

이후 AD-11 대체 경로를 시험한다. 아래 해시는 이 체크리스트의 임시 식별자로, 앱의 해시 규약을 정하는 용도가 아니다. 일반 계정에서 폴더 생성이 거부되면 오류 전문을 기록한다. 관리자는 같은 SID를 사용해 폴더를 만들고 아래 주석의 명령으로 해당 계정에만 수정 권한을 부여한다. 다시 일반 계정으로 돌아와 대체 경로 시험을 실행한다.

```powershell
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$sha = [Security.Cryptography.SHA256]::Create()
$userHash = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sid)))).Replace('-','').Substring(0,16).ToLowerInvariant()
$fallback = "C:\ProgramData\ShortCut\$userHash"
$sid
$fallback
# 권한이 거부된 경우 관리자 셸에서 위 두 출력값을 $sid, $fallback에 넣고 실행한다.
# New-Item -ItemType Directory -Force $fallback | Out-Null
# icacls.exe $fallback /grant ('*{0}:(OI)(CI)M' -f $sid)
$job = Join-Path $fallback 'job'
New-Item -ItemType Directory -Force $job | Out-Null
$asciiRaw = Join-Path $job 'speech-source.wav'
$asciiWave = Join-Path $job 'speech.wav'
Copy-Item -LiteralPath $raw -Destination $asciiRaw
& $ffmpeg -v error -y -i $asciiRaw -af apad -t 30 -ac 1 -ar 16000 -c:a pcm_s16le $asciiWave
Test-WhisperPaths $fallback $asciiWave
Copy-Item -LiteralPath $asciiWave -Destination (Join-Path $koreanAudio '완성 음성.wav')
```

기대 결과는 두 모델 모두 UTF-8 모드 설정 시 설치·로드·한국어 받아쓰기에 성공하고 단어 타임스탬프와 CER이 출력되는 것이다. UTF-8 모드 미설정 시에는 `utf8_mode`, 파일시스템 인코딩, 발생한 오류를 함께 기록한다. 대체 경로에서는 런타임·캐시·입력에 ASCII 경로만 사용하고, 일반 사용자로 최종 파일을 한글 결과 폴더에 복사할 수 있어야 한다. WAV 두 개가 생성됐으면 `Get-FileHash $wave,$asciiWave`가 같아야 한다. Windows 실기 결과는 아직 없다.
