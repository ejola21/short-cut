#!/bin/sh
set -eu
cd "$1"
prefix=$2
./configure --prefix="$prefix" --disable-autodetect --enable-shared --disable-static \
  --disable-doc --disable-ffplay --disable-everything --enable-protocol=file,pipe \
  --enable-demuxer=aiff,wav,rawvideo --enable-muxer=wav,pcm_f32le,matroska,null \
  --enable-decoder=pcm_s16be,pcm_s16le,rawvideo \
  --enable-encoder=pcm_s16le,pcm_f32le,ffv1,wrapped_avframe \
  --enable-filter=aresample,apad,atrim,scale,format,anull,null
make -j8
make install
