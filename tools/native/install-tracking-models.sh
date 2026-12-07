#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
scratch=$(mktemp -d "${TMPDIR:-/tmp}/shortcut-models.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
base=https://storage.googleapis.com/mediapipe-models
face="$base/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"
selfie="$base/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite"
landmarker="$base/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
curl --fail --location --retry 2 "$face" -o "$scratch/face.tflite"
curl --fail --location --retry 2 "$selfie" -o "$scratch/selfie.tflite"
curl --fail --location --retry 2 "$landmarker" -o "$scratch/face_landmarker.task"
(
  cd "$scratch"
  printf '%s\n' \
    'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f  face.tflite' \
    '191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b  selfie.tflite' \
    '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff  face_landmarker.task' | shasum -a 256 -c -
)
vision="$root/apps/desktop/node_modules/@mediapipe/tasks-vision"
mkdir -p "$root/native/models" "$root/native/vision"
cp "$scratch/"{face,selfie}.tflite "$root/native/models/"
cp "$scratch/face_landmarker.task" "$root/native/models/"
cp "$vision/vision_bundle.mjs" "$root/native/vision/"
cp -R "$vision/wasm" "$root/native/vision/"
node "$root/tools/native/tracking-manifest.mjs" "$root/native" "$face" "$selfie" "$landmarker"
