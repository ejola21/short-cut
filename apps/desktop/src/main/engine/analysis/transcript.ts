import type { Transcript } from '@short-cut/schema'
import { readJson } from '../files.ts'
import type { enginePaths } from '../paths.ts'

export async function readTranscript(paths: ReturnType<typeof enginePaths>, id: string) {
  return await readJson<Transcript>(paths.analysisFile(id, 'transcript.edited.json')) ??
    readJson<Transcript>(paths.analysisFile(id, 'transcript.json'))
}
