"""정규화한 문자열을 정렬해 문구 양 끝의 시간을 독립적으로 비교한다."""
import argparse
from difflib import SequenceMatcher
import json
from pathlib import Path
import re
from statistics import mean
import unicodedata


def norm(text):
    return "".join(char for char in unicodedata.normalize("NFC", text) if char.isalnum())


def distance(first, second):
    row = list(range(len(second) + 1))
    for i, a in enumerate(first, 1):
        next_row = [i]
        for j, b in enumerate(second, 1):
            next_row.append(min(row[j] + 1, next_row[-1] + 1, row[j - 1] + (a != b)))
        row = next_row
    return row[-1]


def compare(units, truth):
    recognized = "".join(norm(unit[0]) for unit in units)
    reference = "".join(norm(phrase["text"]) for phrase in truth)
    time_map = [(unit[1], unit[2]) for unit in units for _ in norm(unit[0])]
    matching = {}
    for a, b, size in SequenceMatcher(None, reference, recognized, autojunk=False).get_matching_blocks():
        matching.update({a + i: b + i for i in range(size)})
    position = 0
    errors = [[], []]
    for phrase in truth:
        length = len(norm(phrase["text"]))
        if length > 0:
            for index, target in enumerate((position, position + length - 1)):
                if target in matching:
                    estimate = time_map[matching[target]][index]
                    if estimate is not None:
                        actual = phrase[("start", "end")[index]]
                        if actual is not None:
                            errors[index].append(abs(actual - estimate) * 1000)
        position += length

    def summary(values):
        return {"n": len(values), "mean": mean(values), "max": max(values)} if values else {"n": 0}

    return {"cer": 100 * distance(reference, recognized) / len(reference),
            "errors": distance(reference, recognized), "chars": len(reference),
            "start": summary(errors[0]), "end": summary(errors[1])}


def cpp_units(data, method):
    for segment in data["transcription"]:
        if method == "sow":
            offsets = segment["offsets"]
            yield segment["text"], offsets["from"] / 1000, offsets["to"] / 1000
        else:
            for token in segment["tokens"]:
                if token["text"].startswith("[_"):
                    continue
                onset = token.get("t_dtw", -1)
                offset = token.get("offsets", {}).get("to")
                yield token["text"], onset / 100 if onset >= 0 else None, offset / 1000 if offset is not None else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("truth", type=Path)
    parser.add_argument("transcript", type=Path)
    args = parser.parse_args()
    known = json.loads(args.truth.read_text())
    speech = [{"text": args.transcript.read_text(), "start": None, "end": None}]
    for path in sorted(args.directory.glob("*.json")):
        engine, model, mode, input_name = path.stem.split("-")
        log = path.with_suffix(".log").read_text()
        data = json.loads(path.read_text())
        if engine == "cpp":
            units = list(cpp_units(data, mode))
            model_load = float(re.search(r"load time\s*=\s*([\d.]+)\s*ms", log)[1]) / 1000
        else:
            units = data["units"]
            model_load = data["load"]
        result = compare(units, known if input_name == "phrases" else speech)
        if input_name == "speech" and engine == "cpp":
            actual_text = "".join(seg["text"] for seg in data["transcription"])
            result = compare([(actual_text, None, None)], speech)
        elif input_name == "phrases" and engine == "cpp":
            actual_text = "".join(seg["text"] for seg in data["transcription"])
            result["errors"] = distance(norm("".join(x["text"] for x in known)), norm(actual_text))
            result["cer"] = 100 * result["errors"] / result["chars"]
        print(json.dumps({
            "engine": engine, "model": model, "mode": mode, "input": input_name,
            "load_s": model_load, "wall_s": float(re.search(r"^real\s+([\d.]+)", log, re.M)[1]),
            "rss_mib": int(re.search(r"(\d+)\s+maximum resident set size", log)[1]) / (1024 * 1024),
            **result,
        }))


if __name__ == "__main__":
    main()
