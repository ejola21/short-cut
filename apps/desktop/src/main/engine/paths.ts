import { join } from 'node:path'

export function enginePaths(dataDirectory: string) {
  return {
    dataDirectory,
    engineInfo: join(dataDirectory, 'engine.json'),
    engineInfoTemp: join(dataDirectory, 'engine.json.tmp'),
  }
}
