import { FaceDetector, FaceLandmarker, FilesetResolver, ImageSegmenter } from '/vision_bundle.mjs'

function lutMask(source) {
  const pixels = new Uint8Array(source.length)
  // selfie.tflite의 단일 범주 0은 사람이다. 저장 마스크에서는 사람을 흰색으로 표시한다.
  for (let i = 0; i < source.length; i++) pixels[i] = source[i] === 0 ? 255 : 0
  return pixels.buffer
}

const clamp = (value) => Math.min(1, Math.max(0, value))
const canvas = document.createElement('canvas')
const context = canvas.getContext('2d')
let setup
let face
let segmenter
let image
let landmarker

function drawFrame(frame) {
  const rgb = new Uint8Array(frame)
  for (let r = 0, w = 0; r < rgb.length; r += 3, w += 4) {
    image.data[w] = rgb[r]
    image.data[w + 1] = rgb[r + 1]
    image.data[w + 2] = rgb[r + 2]
    image.data[w + 3] = 255
  }
  context.putImageData(image, 0, 0)
}

async function init(next) {
  setup = next
  canvas.width = setup.width
  canvas.height = setup.height
  image = new ImageData(setup.width, setup.height)
  const vision = await FilesetResolver.forVisionTasks('/wasm')
  face = await FaceDetector.createFromOptions(vision, {
    baseOptions: { modelAssetPath: '/models/face.tflite', delegate: setup.delegate },
    runningMode: 'VIDEO',
  })
  segmenter = await ImageSegmenter.createFromOptions(vision, {
    baseOptions: { modelAssetPath: '/models/selfie.tflite', delegate: setup.delegate },
    runningMode: 'VIDEO', outputCategoryMask: true, outputConfidenceMasks: false,
  })
}

function analyze({ start, frames }) {
  const started = performance.now()
  let inferenceMs = 0
  const faces = []
  const masks = []
  for (const [index, frame] of frames.entries()) {
    drawFrame(frame)
    const timestamp = (start + index) * 1000 / setup.fps
    const detect = performance.now()
    const { boundingBox: box, categories } = face.detectForVideo(canvas, timestamp).detections[0] ?? {}
    const result = segmenter.segmentForVideo(canvas, timestamp)
    const mask = result.categoryMask.getAsUint8Array()
    inferenceMs += performance.now() - detect
    masks.push(lutMask(mask))
    result.close()
    faces.push(box ? {
      cx: clamp((box.originX + box.width / 2) / setup.width), cy: clamp((box.originY + box.height / 2) / setup.height),
      w: clamp(box.width / setup.width), h: clamp(box.height / setup.height), score: clamp(categories[0].score),
    } : null)
  }
  return { faces, masks, inferenceMs, processingMs: performance.now() - started }
}

async function scoreEyes({ size, frames }) {
  if (!landmarker) {
    const vision = await FilesetResolver.forVisionTasks('/wasm')
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
      runningMode: 'IMAGE', numFaces: 1, outputFaceBlendshapes: true,
    })
    canvas.width = size
    canvas.height = size
    image = new ImageData(size, size)
  }
  return frames.map((frame) => {
    drawFrame(frame)
    const { faceBlendshapes } = landmarker.detect(canvas)
    const categories = faceBlendshapes[0]?.categories
    const left = categories?.find(({ categoryName }) => categoryName === 'eyeBlinkLeft')?.score
    const right = categories?.find(({ categoryName }) => categoryName === 'eyeBlinkRight')?.score
    return left === undefined || right === undefined ? null : 1 - Math.max(left, right)
  })
}

window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== location.origin || event.data !== 'tracker:port' || !event.ports[0]) return
  const port = event.ports[0]
  port.onmessage = async ({ data }) => {
    try {
      if (data.type === 'init') {
        await init(data.payload)
        port.postMessage({ ok: true })
      } else if (data.type === 'eyes') {
        port.postMessage({ ok: true, data: await scoreEyes(data.payload) })
      } else {
        port.postMessage({ ok: true, data: analyze(data.payload) })
      }
    } catch {
      port.postMessage({ ok: false })
    }
  }
  port.postMessage({ ok: true })
})
