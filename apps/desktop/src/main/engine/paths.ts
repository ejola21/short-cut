import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export interface PythonCommand {
  executable: string
  args: string[]
  pythonPath?: string
}

export async function resolvePython({ devEngineDirectory, override }: {
  devEngineDirectory?: string
  override?: string
}): Promise<PythonCommand | undefined> {
  const executable = override ? resolve(override) : devEngineDirectory && join(devEngineDirectory, '.venv',
    ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']))
  const pythonPath = devEngineDirectory && join(devEngineDirectory, 'src')
  const ascii = /^[\x20-\x7E]+$/
  if (!executable || !ascii.test(executable) || (pythonPath && !ascii.test(pythonPath))) return
  try {
    if (!(await stat(executable)).isFile()) return
    await access(executable, constants.X_OK)
    return { executable, args: ['-m', 'shortcut_engine.worker'], pythonPath }
  } catch {
    return undefined
  }
}

export function devEnginePath(appDirectory: string) {
  return resolve(appDirectory, '..', '..', 'engine-py')
}

function jsonFile(directory: string, name: string) {
  return { file: join(directory, name), temp: join(directory, `${name}.tmp`) }
}

export function enginePaths(dataDirectory: string) {
  const projects = join(dataDirectory, 'projects')
  const logs = join(dataDirectory, 'logs')
  function project(projectId: string) {
    const directory = join(projects, projectId)
    return { directory, inputs: join(directory, 'inputs'), jobs: join(directory, 'jobs'), info: jsonFile(directory, 'project.json') }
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
    dataDirectory, engineInfo: jsonFile(dataDirectory, 'engine.json'), projects, project, job, artifact,
    logs, engineLog: (date: string) => join(logs, `engine-${date}.jsonl`),
  }
}
