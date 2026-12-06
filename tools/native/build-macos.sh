#!/usr/bin/env bash
set -euo pipefail

if [[ "$(uname -s)-$(uname -m)" != Darwin-arm64 ]]; then
  echo '이 스크립트는 Apple Silicon macOS에서 실행해 주세요.' >&2
  exit 1
fi

root=$(cd "$(dirname "$0")/../.." && pwd)
output="$root/native"
scratch=$(mktemp -d "${TMPDIR:-/tmp}/shortcut-native.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
mkdir -p "$scratch/stage"

whisper_tag=v1.9.6
ffmpeg_version=8.1.1
whisper_url="https://github.com/ggml-org/whisper.cpp/archive/refs/tags/$whisper_tag.tar.gz"
ffmpeg_url="https://ffmpeg.org/releases/ffmpeg-$ffmpeg_version.tar.xz"
curl --fail --location --retry 2 "$whisper_url" -o "$scratch/whisper.tar.gz"
curl --fail --location --retry 2 "$ffmpeg_url" -o "$scratch/ffmpeg.tar.xz"
tar -xf "$scratch/whisper.tar.gz" -C "$scratch"
tar -xf "$scratch/ffmpeg.tar.xz" -C "$scratch"
node "$root/tools/native/patch-whisper-languages.mjs" "$scratch/whisper.cpp-${whisper_tag#v}"

whisper_flags=(
  -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_METAL=ON
  -DGGML_METAL_EMBED_LIBRARY=ON -DWHISPER_COREML=OFF -DWHISPER_BUILD_TESTS=OFF
)
# 자동 탐지를 끄므로 정지 미리보기 PNG에 필요한 시스템 zlib를 명시한다.
ffmpeg_flags=(
  --disable-autodetect --disable-network --disable-doc --disable-ffplay
  --enable-shared --disable-static --disable-gpl --disable-version3 --disable-nonfree
  --install-name-dir=@loader_path --enable-videotoolbox --enable-zlib
)
jobs=${SHORTCUT_BUILD_JOBS:-8}
cmake -S "$scratch/whisper.cpp-${whisper_tag#v}" -B "$scratch/whisper" "${whisper_flags[@]}"
cmake --build "$scratch/whisper" --target whisper-cli --parallel "$jobs"
cp "$scratch/whisper/bin/whisper-cli" "$scratch/stage/"
(
  cd "$scratch/ffmpeg-$ffmpeg_version"
  ./configure --prefix="$scratch/install" "${ffmpeg_flags[@]}"
  make -j"$jobs"
  make install
)
cp "$scratch/install/bin/"{ffmpeg,ffprobe} "$scratch/stage/"
cp -R "$scratch/install/lib/"*.dylib "$scratch/stage/"
"$scratch/stage/ffmpeg" -hide_banner -version
"$scratch/stage/ffprobe" -hide_banner -version
"$scratch/stage/whisper-cli" --help > /dev/null 2>&1

mkdir -p "$output/darwin-arm64"
cp -R "$scratch/stage/." "$output/darwin-arm64/"
node "$root/tools/native/manifest.mjs" "$output" darwin-arm64 \
  "$whisper_tag" "$whisper_url" "${whisper_flags[*]}" \
  "$ffmpeg_version" "$ffmpeg_url" "${ffmpeg_flags[*]}"
