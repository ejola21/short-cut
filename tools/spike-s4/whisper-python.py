"""LGPL FFmpeg의 float32 PCM을 faster-whisper에 입력한다."""
import argparse
import json
import subprocess
from time import perf_counter

import numpy as np
from faster_whisper import WhisperModel


def main():
    parser = argparse.ArgumentParser()
    for argument in ("ffmpeg", "model", "audio"):
        parser.add_argument(argument)
    args = parser.parse_args()
    decoded = subprocess.check_output([
        args.ffmpeg, "-v", "error", "-i", args.audio, "-ac", "1", "-ar", "16000",
        "-c:a", "pcm_f32le", "-f", "f32le", "pipe:1",
    ])
    audio = np.frombuffer(decoded, dtype="<f4").copy()
    start = perf_counter()
    model = WhisperModel(args.model, device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)
    loaded = perf_counter()
    segments, _ = model.transcribe(audio, language="ko", beam_size=5, word_timestamps=True)
    segments = list(segments)
    print(json.dumps({
        "load": loaded - start,
        "inference": perf_counter() - loaded,
        "text": "".join(segment.text for segment in segments),
        "units": [[word.word, word.start, word.end] for segment in segments for word in segment.words or []],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
