#!/bin/sh
set -eu
source_dir=$1
build_dir=$2
coreml=${3:-OFF}
cmake -S "$source_dir" -B "$build_dir" -DCMAKE_BUILD_TYPE=Release \
  -DBUILD_SHARED_LIBS=OFF -DGGML_METAL=ON -DGGML_METAL_EMBED_LIBRARY=ON \
  -DWHISPER_COREML="$coreml" -DWHISPER_BUILD_TESTS=OFF
cmake --build "$build_dir" --target whisper-cli --parallel 8
