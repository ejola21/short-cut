import { narrateHandler } from './overseas/narrate-job.ts'
import type { VoiceDependencies } from './overseas/voices.ts'
import { overseasScriptHandler } from './overseas/script-job.ts'
import { rightsCheckHandler } from './overseas/rights.ts'
import type { RightsDependencies } from './overseas/rights.ts'
import { workflowRoute } from './workflow.ts'
import type { Job } from '@short-cut/schema'
import type { Route } from './transport.ts'
import { randomBytes } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import type { OpenTrackingWindow } from './analysis/track-video.ts'
import { analyzeHandler } from './analysis/analyze.ts'
import { whatifTopicsHandler } from './compose/whatif-topics.ts'
import { whatifStoryHandler } from './compose/whatif-job.ts'
import { composeHandler } from './compose/compose-job.ts'
import type { ProviderConfiguration } from './compose/compose-job.ts'
import { writeJson } from './files.ts'
import { startHttp } from './http.ts'
import { JobUpdates } from './job-updates.ts'
import type { WhisperModel } from './paths.ts'
import { enginePaths, nativePaths } from './paths.ts'
import { createNativeTools } from './native-tools.ts'
import { JobQueue } from './queue.ts'
import type { QueueOptions } from './queue.ts'
import { createRouter } from './router.ts'
import { selftestHandler } from './selftest.ts'
import { cardnewsHandler } from './render/cardnews-job.ts'
import { previewHandler } from './render/preview-job.ts'
import { renderHandler } from './render/render-job.ts'
import type { RenderDependencies } from './render/render-job.ts'
import { Store } from './store.ts'

export async function startEngine({ dataDirectory, engineVersion, handlers = [], timing, resourcesDirectory, nativeEnvironment, openTrackingWindow, rendering, composition, settings, rights, narration, modelInstalling, openResult }: {
  dataDirectory: string
  engineVersion: string
  resourcesDirectory?: string
  nativeEnvironment?: NodeJS.ProcessEnv
  openTrackingWindow?: OpenTrackingWindow
  rendering?: RenderDependencies
  composition?: ProviderConfiguration
  narration?: VoiceDependencies
  rights?: RightsDependencies
  settings?: Route
  modelInstalling?: (model: WhisperModel) => boolean
  openResult?: (job: Job) => string | undefined
} & Partial<QueueOptions>) {
  const paths = enginePaths(dataDirectory)
  const updates = new JobUpdates()
  const store = await Store.load(paths, (job) => updates.publish(job))
  await mkdir(paths.logs, { recursive: true })
  const native = nativePaths(dataDirectory, resourcesDirectory, nativeEnvironment)
  const tools = createNativeTools(native)
  const analyze = handlers.some((handler) => handler.type === 'analyze') ? [] : [analyzeHandler(store, tools, native.model, openTrackingWindow)]
  const render = rendering && !handlers.some(({ type }) => type === 'render') ? [renderHandler(paths, tools, rendering)] : []
  const preview = rendering && !handlers.some(({ type }) => type === 'preview') ? [previewHandler(paths, tools, rendering)] : []
  const cardnews = rendering && !handlers.some(({ type }) => type === 'cardnews') ? [cardnewsHandler(paths, rendering)] : []
  const compose = rendering && !handlers.some(({ type }) => type === 'compose')
    ? [composeHandler(paths, rendering.catalog, rendering.sceneDirectory, composition, settings)] : []
  const whatif = rendering && !handlers.some(({ type }) => type === 'whatif-story')
    ? [whatifStoryHandler(paths, rendering.catalog, composition)] : []
  const topicJobs = rendering && !handlers.some(({ type }) => type === 'whatif-topics')
    ? [whatifTopicsHandler(store, rendering.catalog, rendering.sceneDirectory, composition)] : []
  const narrationJobs = handlers.some(({ type }) => type === 'narrate') ? [] : [narrateHandler(paths, tools, narration, composition)]
  const scriptJobs = handlers.some(({ type }) => type === 'overseas-script') ? [] : [overseasScriptHandler(paths, composition)]
  const rightsJobs = handlers.some(({ type }) => type === 'rights-check') ? [] : [rightsCheckHandler(store, rights)]
  const queue = new JobQueue(store, { handlers: [selftestHandler(paths), ...rightsJobs, ...narrationJobs, ...scriptJobs, ...analyze, ...render, ...preview, ...cardnews, ...compose, ...whatif, ...topicJobs, ...handlers], timing })
  const token = randomBytes(32).toString('base64url')
  const apiVersion = 'v1'
  const route = createRouter(store, queue, engineVersion, async () => {
    const runtime = await tools.runtimeStatus()
    if (modelInstalling?.('small')) runtime.models.whisperSmall = 'installing'
    if (modelInstalling?.('medium')) runtime.models.whisperMedium = 'installing'
    return runtime
  }, workflowRoute(paths, (id) => store.getProject(id), rendering?.catalog, settings, rendering?.sceneDirectory), openResult)
  const server = await startHttp(token, route)

  try {
    const info = {
      schemaVersion: 1, apiVersion, pid: process.pid, port: server.port, token,
      startedAt: new Date().toISOString(), engineVersion,
    }
    await writeJson(paths.engineInfo, info)
  } catch (error) {
    await server.close()
    throw error
  }

  let stopped: Promise<void> | undefined
  return {
    route,
    onJobUpdate: updates.subscribe.bind(updates),
    registerHandler: queue.register.bind(queue),
    stop: () => stopped ??= server.close()
      .finally(async () => {
        try {
          await Promise.all([rm(paths.engineInfo.file, { force: true }), queue.stop()])
        } finally {
          updates.close()
        }
      }),
  }
}
