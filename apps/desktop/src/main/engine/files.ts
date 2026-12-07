import { readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'

export interface JsonFile {
  file: string
  temp: string
}

export async function writeJson({ file, temp }: JsonFile, value: unknown, signal?: AbortSignal) {
  await rm(temp, { force: true })
  try {
    await writeFile(temp, JSON.stringify(value), { mode: 0o600, flag: 'wx', signal })
    signal?.throwIfAborted()
    await rename(temp, file)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

export async function readJson<T>({ file }: JsonFile): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

export async function directories(path: string): Promise<string[]> {
  try {
    return (await readdir(path, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return []
  }
}
