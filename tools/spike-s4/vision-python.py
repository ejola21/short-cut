"""동일한 RGB 프레임으로 Python 사람 마스크와 YuNet 얼굴 검출을 측정한다."""
import argparse
import json
from pathlib import Path
from time import perf_counter


WIDTH = 540
HEIGHT = 360
COUNT = 300


def generate(output):
    """얼굴과 어깨, 조명, 입 움직임을 로컬에서 합성한다."""
    import math
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    x, y = np.meshgrid(np.arange(WIDTH), np.arange(HEIGHT))
    light = np.clip(1 - ((x - 85) ** 2 + (y - 42) ** 2) / 300000, 0.2, 1)
    background = np.stack([58 + 53 * light, 72 + 50 * light, 92 + 52 * light], axis=2).astype("uint8")
    room = Image.fromarray(background)
    walls = ImageDraw.Draw(room)
    walls.rounded_rectangle((28, 38, 131, 280), radius=8, fill=(132, 164, 180))
    walls.rounded_rectangle((36, 47, 122, 271), radius=4, fill=(178, 185, 164))
    walls.rectangle((76, 48, 81, 269), fill=(131, 152, 151))
    room = room.filter(ImageFilter.GaussianBlur(3))

    with output.open("wb") as frames:
        for index in range(COUNT):
            pose = index / 30
            frame = room.copy()
            draw = ImageDraw.Draw(frame)
            cx = 276 + round(34 * math.sin(pose * 1.3))
            cy = 150 + round(8 * math.sin(pose * 2))
            def ellipse(x0, y0, x1, y1, fill, **options):
                draw.ellipse((cx + x0, cy + y0, cx + x1, cy + y1), fill=fill, **options)
            def polygon(points, fill):
                draw.polygon([(cx + px, cy + py) for px, py in points], fill=fill)

            ellipse(-177, 92, 174, 290, (42, 73, 97))
            polygon([(-48, 95), (-31, 68), (36, 69), (47, 97), (29, 123), (-20, 122)], (172, 107, 79))
            ellipse(-42, 78, 43, 113, (188, 121, 91))
            ellipse(-82, -102, 79, 40, (44, 34, 33))
            ellipse(-83, -6, -55, 42, (184, 112, 81))
            ellipse(56, -7, 83, 40, (170, 104, 79))

            light_x = ((x - cx + 26) / 100) ** 2
            light_y = ((y - cy + 28) / 120) ** 2
            skin = np.clip(1 - 0.58 * (light_x + light_y), 0.15, 1.0)
            image = Image.fromarray(np.stack([169 + 68 * skin, 100 + 84 * skin, 75 + 82 * skin], axis=2).astype("uint8"))
            alpha = Image.new("L", (WIDTH, HEIGHT))
            ImageDraw.Draw(alpha).ellipse((cx - 69, cy - 79, cx + 69, cy + 86), fill=255)
            frame.paste(image, (0, 0), alpha.filter(ImageFilter.GaussianBlur(1.4)))
            polygon([(-73, -62), (-56, -91), (10, -101), (63, -74), (69, -35), (47, -55), (-17, -66), (-62, -38)], (52, 39, 37))
            for eye in (-29, 29):
                polygon([(eye-20, -19), (eye-11, -25), (eye+11, -25), (eye+19, -18), (eye+8, -21), (eye-10, -21)], (78, 47, 37))
                ellipse(eye-17, -10, eye+17, 5, (248, 229, 213), outline=(102, 64, 53), width=2)
                pupil = eye + round(2 * math.sin(pose * 1.7))
                ellipse(pupil-7, -10, pupil+7, 5, (101, 69, 51))
                ellipse(pupil-4, -8, pupil+4, 2, (42, 36, 34))
                ellipse(pupil-3, -7, pupil, -4, (250, 231, 208))
            polygon([(-4,-5), (-12,24), (-3,30), (13,25), (8,16), (3,-5)], (203, 137, 109))
            ellipse(-12, 22, -4, 26, (119, 73, 57))
            ellipse(5, 22, 13, 26, (119, 73, 57))
            spread = 4 + round(11 * abs(math.sin(pose * 12)))
            ellipse(-27, 45, 27, 51 + spread, (162, 75, 74))
            ellipse(-20, 47, 20, 48 + spread, (71, 35, 39))
            if spread > 7:
                ellipse(-16, 47, 16, 51, (248, 225, 209))
            frames.write(frame.tobytes())
            if index == 0:
                frame.save(output.with_suffix(".png"))


def measure(frames, models, output, use_gpu):
    import cv2
    import mediapipe as mp
    import numpy as np

    cv2.setNumThreads(4)
    vision = mp.tasks.vision
    delegate = mp.tasks.BaseOptions.Delegate.GPU if use_gpu else mp.tasks.BaseOptions.Delegate.CPU
    segmenter = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(models / "selfie.tflite"), delegate=delegate),
        running_mode=vision.RunningMode.VIDEO,
        output_category_mask=True,
        output_confidence_masks=False,
    ))
    detector = cv2.FaceDetectorYN.create(str(models / "yunet.onnx"), "", (WIDTH, HEIGHT), 0.5)
    frames = np.memmap(frames, dtype=np.uint8, mode="r", shape=(COUNT, HEIGHT, WIDTH, 3))
    records = []
    with segmenter, output.with_suffix(".mask").open("wb") as masks:
        for index in range(-10, COUNT):
            frame = frames[max(0, index)]
            timestamp = (index + 10) * 1000 // 30
            begin = perf_counter()
            _, faces = detector.detect(cv2.cvtColor(frame, cv2.COLOR_RGB2BGR))
            face_ms = (perf_counter() - begin) * 1000
            begin = perf_counter()
            result = segmenter.segment_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=frame), timestamp)
            mask = (result.category_mask.numpy_view() != 0).astype(np.uint8)
            segment_ms = (perf_counter() - begin) * 1000
            if index >= 0:
                masks.write(mask.tobytes())
                box = None if faces is None else list(map(float, faces[0, :4]))
                records.append({"face_ms": face_ms, "segment_ms": segment_ms, "box": box})
    output.write_text(json.dumps(records))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("frames", type=Path)
    parser.add_argument("--models", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--gpu", action="store_true")
    args = parser.parse_args()
    if args.models:
        measure(args.frames, args.models, args.output, args.gpu)
    else:
        generate(args.frames)


if __name__ == "__main__":
    main()
