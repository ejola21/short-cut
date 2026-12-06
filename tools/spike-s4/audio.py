"""문구별 합성 음성으로 경계가 알려진 시험 WAV를 만든다."""
import argparse
import array
import json
from pathlib import Path
import subprocess
import wave

RATE = 16000


def run(*args):
    subprocess.run(args, check=True)


def read_wav(path):
    with wave.open(str(path), "rb") as source:
        assert source.getparams()[:3] == (1, 2, RATE)
        return array.array("h", source.readframes(source.getnframes()))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ffmpeg")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    original = root / "spike-s3" / "speech.txt"
    aiff = output / "speech.aiff"
    run("say", "-v", "Yuna", "-r", "130", "-f", str(original), "-o", str(aiff))
    run(args.ffmpeg, "-v", "error", "-y", "-i", str(aiff), "-af", "apad",
        "-t", "30", "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", str(output / "speech.wav"))

    text = Path(__file__).with_name("phrases.txt").read_text(encoding="utf-8").splitlines()
    signal = array.array("h", [0]) * int(0.45 * RATE)
    truth = []
    for index, phrase in enumerate(text):
        raw = output / f"phrase-{index}.aiff"
        wav = raw.with_suffix(".wav")
        run("say", "-v", "Yuna", "-r", "150", "-o", str(raw), phrase)
        run(args.ffmpeg, "-v", "error", "-y", "-i", str(raw),
            "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", str(wav))
        clip = read_wav(wav)
        voiced = [i for i, value in enumerate(clip) if abs(value) >= 96]
        assert voiced
        clip = clip[voiced[0]:voiced[-1] + 1]
        start = len(signal)
        signal.extend(clip)
        truth.append({"text": phrase, "start": start / RATE, "end": len(signal) / RATE})
        gap = [0.35, 0.65, 0.90][index % 3]
        signal.extend(array.array("h", [0]) * round(gap * RATE))

    with wave.open(str(output / "phrases.wav"), "wb") as target:
        target.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        target.writeframes(signal.tobytes())
    (output / "truth.json").write_text(json.dumps(truth, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"duration": len(signal) / RATE, "phrases": len(truth)}))


if __name__ == "__main__":
    main()
