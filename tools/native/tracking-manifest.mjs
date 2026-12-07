import { createHash } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const [directory, face, selfie, landmarker] = process.argv.slice(2)
const file = join(directory, 'manifest.json')
const manifest = await readFile(file, 'utf8').then(JSON.parse, (error) => {
  if (error.code !== 'ENOENT') throw error
  return {}
})
const models = {}
for (const [name, source] of Object.entries({ 'face.tflite': face, 'selfie.tflite': selfie, 'face_landmarker.task': landmarker })) {
  const data = await readFile(join(directory, 'models', name))
  models[name] = { source, version: '1', sha256: createHash('sha256').update(data).digest('hex') }
}
models['face_landmarker.task'].modelCard = 'https://huggingface.co/litert-community/MediaPipe-FaceLandmarker'
await writeFile(`${file}.part`, JSON.stringify({ ...manifest, models }, null, 2) + '\n')
await rename(`${file}.part`, file)
