import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'

export type NativeTool = 'ffmpeg' | 'ffprobe' | 'whisper'
export type WhisperModel = 'small' | 'medium'

const overrides = { ffmpeg: 'SHORTCUT_FFMPEG', ffprobe: 'SHORTCUT_FFPROBE', whisper: 'SHORTCUT_WHISPER' }
export const isAsciiPath = (path: string) => /^[\x20-\x7E]+$/.test(path)

export function nativePaths(dataDirectory: string, resourcesDirectory?: string, env = process.env) {
  const platformDirectory = resourcesDirectory && join(resourcesDirectory, 'native', `${process.platform}-${process.arch}`)
  const modelDirectory = env.SHORTCUT_MODELS_DIR ? resolve(env.SHORTCUT_MODELS_DIR) : join(dataDirectory, 'models')

  return {
    executable(tool: NativeTool) {
      const name = tool === 'whisper' ? 'whisper-cli' : tool
      const override = env[overrides[tool]]
      if (override) return resolve(override)
      if (platformDirectory) return join(platformDirectory, process.platform === 'win32' ? `${name}.exe` : name)
    },
    model: (size: WhisperModel) => join(modelDirectory, `ggml-${size}.bin`),
  }
}

export function trackingPaths(resourcesDirectory: string, env = process.env) {
  const models = env.SHORTCUT_TRACKING_MODELS_DIR ? resolve(env.SHORTCUT_TRACKING_MODELS_DIR) : join(resourcesDirectory, 'native', 'models')
  const vision = join(resourcesDirectory, 'native', 'vision')
  return {
    face: join(models, 'face.tflite'),
    selfie: join(models, 'selfie.tflite'),
    landmarker: join(models, 'face_landmarker.task'),
    bundle: join(vision, 'vision_bundle.mjs'),
    wasm: (asset: string) => join(vision, 'wasm', asset),
  }
}

export function compositorAssetsPath(resources: string, packaged = false) {
  return packaged ? join(resources, 'scenes') : join(resources, 'packages', 'scenes', 'dist')
}

export function soundAssetsPath(resources: string, packaged = false) {
  return packaged ? join(resources, 'sounds') : join(resources, 'packages', 'sounds')
}

export function soundWavePath(directory: string, sound: string) {
  return join(directory, `${sound}.wav`)
}

export function resultVideoPath(directory: string, name: string, index: number) {
  return join(directory, `${name}${index > 1 ? ` (${index})` : ''}.mp4`)
}

export function renderProfilePath(jobDirectory: string) {
  return join(jobDirectory, 'compositor-profile')
}

export function devResourcesPath(appDirectory: string) {
  return resolve(appDirectory, '..', '..')
}

export async function isReadableFile(file: string | undefined, mode = constants.R_OK): Promise<boolean> {
  if (!file) return false
  try {
    if (!(await stat(file)).isFile()) return false
    await access(file, mode)
    return true
  } catch {
    return false
  }
}

function jsonFile(directory: string, name: string) {
  return { file: join(directory, name), temp: join(directory, `${name}.tmp`) }
}

export function enginePaths(dataDirectory: string) {
  const projects = join(dataDirectory, 'projects')
  const logs = join(dataDirectory, 'logs')
  function project(projectId: string) {
    const directory = join(projects, projectId)
    const analysis = join(directory, 'analysis')
    return {
      directory, inputs: join(directory, 'inputs'), jobs: join(directory, 'jobs'), info: jsonFile(directory, 'project.json'),
      uiState: jsonFile(directory, 'ui-state.json'), analysis, analysisInfo: jsonFile(analysis, 'analysis.json'),
    }
  }

  function snapshot(projectId: string, id: string, folder: 'plans' | 'decks') {
    const directory = join(project(projectId).directory, folder)
    return { directory, info: jsonFile(directory, `${id}.json`),
      latest: { file: join(directory, 'latest'), temp: join(directory, `latest-${id}.tmp`) } }
  }
  const plan = (projectId: string, id: string) => snapshot(projectId, id, 'plans')
  const deck = (projectId: string, id: string) => snapshot(projectId, id, 'decks')

  function source(projectId: string, original: string) {
    const extension = extname(original).toLowerCase()
    return join(project(projectId).inputs, `source${/^\.[a-z0-9]+$/.test(extension) ? extension : '.bin'}`)
  }

  function analysisFile(projectId: string, name: string) {
    const file = join(project(projectId).analysis, name)
    return { file, temp: `${file}.part` }
  }

  function jobFile(projectId: string, jobId: string, name: string) {
    return join(job(projectId, jobId).directory, name)
  }

  function job(projectId: string, jobId: string) {
    const directory = join(project(projectId).jobs, jobId)
    const artifacts = join(directory, 'artifacts')
    return { directory, artifacts, info: jsonFile(directory, 'job.json') }
  }

  function artifact(projectId: string, jobId: string, name: string) {
    const file = join(job(projectId, jobId).artifacts, name)
    return { file, temp: `${file}.part` }
  }

  return {
    dataDirectory, storageChoice: jsonFile(dataDirectory, 'storage-choice.json'), setupWork: join(dataDirectory, 'setup-work'),
    readyModel: (model: WhisperModel) => jsonFile(dataDirectory, `ready-${model}.json`),
    engineInfo: jsonFile(dataDirectory, 'engine.json'),
    uiSettings: jsonFile(dataDirectory, 'ui-settings.json'),
    composeSettings: jsonFile(dataDirectory, 'compose-settings.json'),
    composeCredentials: jsonFile(dataDirectory, 'compose-credentials.json'), projects, project, plan, deck, source, job, jobFile, artifact, analysisFile,
    logs, engineLog: (date: string) => join(logs, `engine-${date}.jsonl`),
  }
}
