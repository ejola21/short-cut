# S-2 LGPL FFmpeg 인코더 시험

2026-12-06에 Apple M1 Max, macOS 26.6.2 arm64에서 시험했다. T-2의 오프스크린 합성 MP4(1080×1920, 30 fps, 60초, H.264/AAC)를 디코딩하고 픽셀을 FFV1으로 무손실 저장했다. 원본 MP4와 FFV1의 전체 SSIM은 1.000000이었다. 따라서 아래 화질 수치는 이미 압축된 T-2 소스를 기준으로 한 추가 인코딩 손실이다.

## 빌드와 라이선스 확인

- [FFmpeg 공식 릴리스 8.1.1](https://ffmpeg.org/releases/ffmpeg-8.1.1.tar.xz), 받은 파일의 SHA-256 `b6863adde98898f42602017462871b5f6333e65aec803fdd7a6308639c52edf3`.
- [Cisco OpenH264 v2.6.0 소스](https://github.com/cisco/openh264/tree/v2.6.0), [사용한 소스 묶음](https://codeload.github.com/cisco/openh264/tar.gz/refs/tags/v2.6.0)의 SHA-256 `558544ad358283a7ab2930d69a9ceddf913f4a51ee9bf1bfb9e377322af81a69`. 저장소 외부 임시 폴더에서 `make -j8 PREFIX=/tmp/short-cut-t3.ZTYzHtIB/prefix install`을 실행했다.

macOS에서 사용한 FFmpeg 구성 명령이다. OpenH264 이외의 외부 라이브러리 자동 탐색을 껐다.

```sh
export PKG_CONFIG_LIBDIR=/tmp/short-cut-t3.ZTYzHtIB/prefix/lib/pkgconfig
./configure --prefix=/tmp/short-cut-t3.ZTYzHtIB/prefix \
  --disable-autodetect --disable-static --enable-shared --disable-doc \
  --disable-ffplay --disable-everything --enable-videotoolbox --enable-libopenh264 \
  --enable-protocol=file,pipe --enable-demuxer=mov,matroska,aiff,wav \
  --enable-muxer=mp4,matroska,null,wav --enable-decoder=h264,aac,ffv1,pcm_s16be,pcm_s16le \
  --enable-parser=h264,aac \
  --enable-encoder=h264_videotoolbox,libopenh264,ffv1,aac,pcm_s16le,wrapped_avframe \
  --enable-filter=ssim,psnr,format,scale,null,anull,aresample,apad,atrim \
  --extra-ldflags=-Wl,-rpath,/tmp/short-cut-t3.ZTYzHtIB/prefix/lib
make -j8 && make install
/tmp/short-cut-t3.ZTYzHtIB/prefix/bin/ffmpeg -buildconf
/tmp/short-cut-t3.ZTYzHtIB/prefix/bin/ffmpeg -L
otool -L /tmp/short-cut-t3.ZTYzHtIB/prefix/lib/libavcodec.62.dylib
```

`-buildconf`에서 위 구성과 `--enable-videotoolbox`, `--enable-libopenh264`를 확인했다. `--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `--enable-libx264`는 없었다. `-L`은 LGPL 2.1 이상을 표시했고 `otool -L`은 `libopenh264.8.dylib` 동적 연결을 표시했다. `-encoders`에는 `h264_videotoolbox`와 `libopenh264`가 있었다. 이 최소 구성에는 `libvmaf`가 없으므로 SSIM과 PSNR을 측정했다.

## macOS 결과

두 인코더에 High 프로파일, yuv420p, 30 fps, GOP 60, B 프레임 0, `-b:v 8M` 또는 `12M`을 지정했다. VideoToolbox에는 `-allow_sw 0`, OpenH264에는 `-rc_mode bitrate -allow_skip_frames 0`을 지정했다. 인코딩 시간은 FFV1 읽기부터 MP4 저장 완료까지다. 화질은 디코딩한 영상과 FFV1 기준본 전체의 `ssim`(All)·`psnr`(average)를 측정했다.

| 인코더 | 목표 Mbps | 실제 영상 Mbps | 인코딩 초 | 전체 파일 MB | SSIM | PSNR dB |
|---|---:|---:|---:|---:|---:|---:|
| VideoToolbox | 8 | 3.703 | 5.04 | 28.79 | 0.999973 | 69.09 |
| VideoToolbox | 12 | 3.824 | 5.03 | 29.69 | 0.999979 | 70.86 |
| OpenH264 | 8 | 2.397 | 7.05 | 19.00 | 0.999191 | 55.79 |
| OpenH264 | 12 | 2.397 | 6.93 | 19.00 | 0.999191 | 55.79 |
| VideoToolbox | 2.4 | 2.396 | 5.05 | 18.99 | 0.999890 | 61.09 |

OpenH264의 두 설정은 이 시험 영상에서 같은 크기와 화질 수치에 도달했다. 명목 설정만 같으면 실제 비트레이트가 달라 VideoToolbox 2.4 Mbps를 추가로 측정했다. 실제 약 2.4 Mbps에서 VideoToolbox가 약 2초 빨랐고 PSNR은 5.30 dB 높았다. 8 Mbps 설정으로 만든 두 영상과 T-2 원본의 12초 위치를 축소해서 비교했을 때 제목, 프레임 번호와 원은 모두 뚜렷했다. 실사 장면이나 업로드 후 재압축의 화질을 대표하는 시험은 아니다.

다섯 MP4 모두 H.264 High, yuv420p, 1080×1920, 30/1 fps, 60.0초, 1,800프레임, AAC 48 kHz로 확인했다. MP4의 최상위 박스 순서는 모두 `ftyp, moov, free, mdat`였다.

E3는 macOS에서 VideoToolbox를 기본 인코더로 쓰고 하드웨어 초기화나 인코딩이 실패하면 OpenH264로 폴백하는 것을 권고한다. 두 인코더 모두 이 시험에서 업로드 형식에 맞는 파일을 만들었다. Windows의 Media Foundation 기본값은 아래 실기 검증을 거쳐 확정한다.

## Windows 체크리스트

Windows 11 x64에서 [MSYS2 UCRT64](https://www.msys2.org/docs/environments/)를 열고 아래 명령으로 동일한 [FFmpeg 공식 소스](https://ffmpeg.org/download.html#releases)와 [Cisco OpenH264 소스](https://github.com/cisco/openh264/releases/tag/v2.6.0)로 LGPL 공유 라이브러리 빌드를 만든다. 첫 업데이트가 셸 재시작을 요구하면 UCRT64를 다시 열고 업데이트를 완료한다.

```sh
pacman -Syu
pacman -S --needed make diffutils mingw-w64-ucrt-x86_64-gcc \
  mingw-w64-ucrt-x86_64-pkgconf mingw-w64-ucrt-x86_64-nasm
mkdir -p /c/Temp/shortcut-s2
cd /c/Temp/shortcut-s2
prefix="$(pwd -W)/prefix"
curl -fL -o ffmpeg.tar.xz https://ffmpeg.org/releases/ffmpeg-8.1.1.tar.xz
curl -fL -o openh264.tar.gz https://codeload.github.com/cisco/openh264/tar.gz/refs/tags/v2.6.0
sha256sum ffmpeg.tar.xz openh264.tar.gz
tar -xf ffmpeg.tar.xz
tar -xf openh264.tar.gz
(cd openh264-2.6.0 && make -j8 OS=mingw_nt PREFIX="$prefix" install)
export PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig"
export PATH="/c/Temp/shortcut-s2/prefix/bin:/c/Temp/shortcut-s2/prefix/lib:$PATH"
(
  cd ffmpeg-8.1.1
  ./configure --prefix="$prefix" --disable-autodetect --disable-static --enable-shared \
    --disable-doc --disable-ffplay --enable-mediafoundation --enable-libopenh264 &&
    make -j8 && make install
)
ffmpeg -buildconf
ffmpeg -L
ffmpeg -encoders | grep -E 'h264_mf|libopenh264|libx264'
ffmpeg -h encoder=h264_mf | grep hw_encoding
```

기대 결과는 위 SHA-256과 일치, LGPL 2.1 이상 표시, `--enable-gpl`·`--enable-nonfree`·`libx264` 부재, `h264_mf`와 `libopenh264` 및 `hw_encoding` 옵션 표시다. Media Foundation 런타임이 없는 Windows N에서는 Media Feature Pack이 필요하다. 다음 명령은 같은 UCRT64 셸에서 실행한다. T-2의 `tools/spike-s1/out/offscreen/composited.mp4`를 `C:\Temp\shortcut-s2\composited.mp4`로 복사한다.

```sh
ffmpeg -y -i composited.mp4 -c:v ffv1 -level 3 -pix_fmt yuv420p \
  -video_track_timescale 15360 -c:a copy reference.mov

for b in 8 12; do
  time ffmpeg -y -i reference.mov -c:v h264_mf -hw_encoding 1 -profile:v high \
    -pix_fmt yuv420p -b:v "${b}M" -g 60 -bf 0 -r 30 -video_track_timescale 15360 \
    -c:a copy -movflags +faststart "mf-$b.mp4"
  time ffmpeg -y -i reference.mov -c:v libopenh264 -rc_mode bitrate -allow_skip_frames 0 \
    -profile:v high -pix_fmt yuv420p -b:v "${b}M" -g 60 -bf 0 -r 30 \
    -video_track_timescale 15360 -c:a copy -movflags +faststart "openh264-$b.mp4"
done

for f in mf-*.mp4 openh264-*.mp4; do
  ffprobe -v error -show_entries \
    stream=codec_name,profile,pix_fmt,width,height,avg_frame_rate,nb_frames,sample_rate,bit_rate:format=size,duration \
    -of json "$f"
  ffprobe -v trace -i "$f" 2>&1 | grep -E "type:'(moov|mdat)' parent:'root'"
  ffmpeg -i "$f" -i reference.mov -lavfi '[0:v][1:v]ssim' -an -f null -
  ffmpeg -i "$f" -i reference.mov -lavfi '[0:v][1:v]psnr' -an -f null -
done
```

각 성공 파일에서 H.264 High 또는 Main, yuv420p, 1080×1920, 30/1 fps, 1,800프레임, 60초, AAC 48 kHz 및 `moov`가 `mdat` 앞에 있는지 확인한다. 인코더별 `real` 시간, 파일 크기, 실제 비트레이트, SSIM All, PSNR average를 기록한다. 하드웨어 초기화가 실패하면 오류와 GPU·드라이버 정보를 남기고 OpenH264 결과로 폴백을 확인한다. 이 Windows 절차는 실행 대기다.
