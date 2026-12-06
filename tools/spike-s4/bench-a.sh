#!/bin/sh
set -eu
work=$(cd "$1" && pwd)
ffmpeg=$work/fflg/bin/ffmpeg
python=$work/python/bin/python
whisper=$work/whisper-metal/bin/whisper-cli
tool=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$work/a"
export PYTHONUTF8=1 HF_HUB_OFFLINE=1
for model in small medium; do
  case "$model" in
    small) rev=536b0662742c02347bc0e980a01041f333bce120 ;;
    medium) rev=08e178d48790749d25932bbc082711ddcfdfbc4f ;;
  esac
  for sample in phrases speech; do
    for mode in sow dtw; do
      case "$mode" in
        sow) set -- -ml 1 -sow ;;
        dtw) set -- -dtw "$model" -nfa ;;
      esac
      out="$work/a/cpp-$model-$mode-$sample"
      /usr/bin/time -lp "$whisper" -t 4 -bs 5 -l ko -m "$work/models/ggml-$model.bin" \
        -f "$work/media/$sample.wav" -ojf -of "$out" "$@" > "$out.out" 2> "$out.log"
    done
    out="$work/a/py-$model-words-$sample"
    dirname="$work/hf/hub/models--Systran--faster-whisper-$model/snapshots/$rev"
    /usr/bin/time -lp "$python" "$tool/whisper-python.py" "$ffmpeg" "$dirname" \
      "$work/media/$sample.wav" > "$out.json" 2> "$out.log"
  done
done
"$python" "$tool/score-audio.py" "$work/a" "$work/media/truth.json" "$tool/../spike-s3/speech.txt"
