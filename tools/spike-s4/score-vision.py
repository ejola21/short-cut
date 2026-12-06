"""같은 프레임 번호의 마스크와 얼굴 상자를 비교한다."""
import argparse
import json
from pathlib import Path

import numpy as np


def load(path):
    data = json.loads(path.read_text())
    records = data["records"] if isinstance(data, dict) else data
    assert len(records) == 300
    mask = np.memmap(path.with_suffix(".mask"), dtype=np.uint8, mode="r", shape=(300, 360, 540))
    return records, mask


def summary(values):
    return {"mean": float(np.mean(values)), "p95": float(np.percentile(values, 95))} if values else None


def compare(first, second):
    records, masks = first
    other_records, other_masks = second
    ious = []
    centers = []
    for left, right, mask_left, mask_right in zip(records, other_records, masks, other_masks, strict=True):
        one, two = mask_left != 0, mask_right != 0
        union = np.count_nonzero(one | two)
        if union:
            ious.append(np.count_nonzero(one & two) / union)
        if left["box"] is not None and right["box"] is not None:
            xa, ya, wa, ha = left["box"]
            xb, yb, wb, hb = right["box"]
            centers.append(float(np.hypot(xa + wa / 2 - xb - wb / 2, ya + ha / 2 - yb - hb / 2)))
    return {"mask_iou": float(np.mean(ious)) if ious else None, "mask_pairs": len(ious),
            "centers_px": summary(centers), "face_pairs": len(centers)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("python", type=Path)
    parser.add_argument("web", nargs="+", type=Path)
    args = parser.parse_args()
    reference = load(args.python)
    for path in [args.python, *args.web]:
        run = load(path)
        records, masks = run
        data = {
            "method": path.stem,
            "face_ms": summary([row["face_ms"] for row in records]),
            "segment_ms": summary([row["segment_ms"] for row in records]),
            "faces": sum(row["box"] is not None for row in records),
            "nonempty_masks": sum(np.any(mask) for mask in masks),
        }
        if path != args.python:
            data.update(compare(run, reference))
        print(json.dumps(data, default=int))


if __name__ == "__main__":
    main()
