import { join } from 'node:path'

function jsonFile(directory: string, name: string) {
  return { file: join(directory, name), temp: join(directory, `${name}.tmp`) }
}

export function enginePaths(dataDirectory: string) {
  const projects = join(dataDirectory, 'projects')
  function project(projectId: string) {
    const directory = join(projects, projectId)
    return { directory, inputs: join(directory, 'inputs'), jobs: join(directory, 'jobs'), info: jsonFile(directory, 'project.json') }
  }

  function job(projectId: string, jobId: string) {
    const directory = join(project(projectId).jobs, jobId)
    const artifacts = join(directory, 'artifacts')
    return { directory, artifacts, info: jsonFile(directory, 'job.json') }
  }

  return { dataDirectory, engineInfo: jsonFile(dataDirectory, 'engine.json'), projects, project, job }
}
