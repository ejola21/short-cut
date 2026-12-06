import argparse
import json
import locale
from pathlib import Path
import sys
from time import perf_counter
import unicodedata

from faster_whisper import WhisperModel
from faster_whisper.utils import download_model


def normalized(text):
    return "".join(char for char in unicodedata.normalize("NFC", text) if char.isalnum())


def edit_distance(reference, hypothesis):
    previous = list(range(len(hypothesis) + 1))
    for row, expected in enumerate(reference, 1):
        current = [row]
        for col, actual in enumerate(hypothesis, 1):
            current.append(min(
                previous[col] + 1,
                current[-1] + 1,
                previous[col - 1] + (expected != actual),
            ))
        previous = current
    return previous[-1]


def download(args):
    start = perf_counter()
    snapshot = Path(download_model(args.model, revision=args.revision))
    elapsed = perf_counter() - start
    files = sorted(entry for entry in snapshot.rglob("*") if entry.is_file())
    return {
        "model": args.model,
        "snapshot": str(snapshot),
        "revision": snapshot.name,
        "download_seconds": elapsed,
        "snapshot_bytes": sum(entry.stat().st_size for entry in files),
        "model_bytes": (snapshot / "model.bin").stat().st_size,
    }


def transcribe(args):
    reference = normalized(args.reference.read_text(encoding="utf-8"))
    if not reference:
        raise ValueError("기준 문장이 비어 있습니다.")

    start = perf_counter()
    model = WhisperModel(
        str(args.snapshot), device="cpu", compute_type="int8", cpu_threads=4,
        local_files_only=True,
    )
    load_seconds = perf_counter() - start
    start = perf_counter()
    segments, info = model.transcribe(
        str(args.audio), language="ko", word_timestamps=True, beam_size=5,
    )
    segments = list(segments)
    transcription_seconds = perf_counter() - start
    hypothesis = "".join(segment.text for segment in segments).strip()
    words = [word for segment in segments for word in (segment.words or [])]
    if not words or any(word.start is None or word.end is None or word.end < word.start for word in words):
        raise RuntimeError("단어 타임스탬프가 없거나 시작·종료 순서가 잘못됐습니다.")
    errors = edit_distance(reference, normalized(hypothesis))
    return {
        "utf8_mode": sys.flags.utf8_mode,
        "filesystem_encoding": sys.getfilesystemencoding(),
        "locale_encoding": locale.getencoding(),
        "audio": str(args.audio),
        "audio_seconds": info.duration,
        "load_seconds": load_seconds,
        "transcription_seconds": transcription_seconds,
        "reference_chars": len(reference),
        "character_errors": errors,
        "cer_percent": 100 * errors / len(reference),
        "words": len(words),
        "first_word_start": words[0].start,
        "last_word_end": words[-1].end,
        "hypothesis": hypothesis,
    }


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(required=True)
    downloader = commands.add_parser("download")
    downloader.add_argument("model", choices=["small", "medium"])
    downloader.add_argument("--revision")
    downloader.set_defaults(run=download)
    transcriber = commands.add_parser("run")
    transcriber.add_argument("snapshot", type=Path)
    transcriber.add_argument("audio", type=Path)
    transcriber.add_argument("reference", type=Path)
    transcriber.set_defaults(run=transcribe)
    args = parser.parse_args()
    print(json.dumps(args.run(args), ensure_ascii=True))


if __name__ == "__main__":
    main()
