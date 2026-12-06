import { link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { invalidInput, notFound } from '../errors.ts'
import { readJson } from '../files.ts'
import type { enginePaths } from '../paths.ts'
import { isId } from '../types.ts'

type Locations = ReturnType<ReturnType<typeof enginePaths>['plan']>

export async function saveSnapshot({ directory, info, latest }: Locations, id: string, raw: unknown) {
  await mkdir(directory, { recursive: true })
  try {
    await writeFile(info.temp, JSON.stringify(raw), { mode: 0o600, flag: 'wx' })
    await link(info.temp, info.file)
    await writeFile(latest.temp, `${id}\n`, { mode: 0o600, flag: 'wx' })
    await rename(latest.temp, latest.file)
  } finally {
    await Promise.all([rm(info.temp, { force: true }), rm(latest.temp, { force: true })])
  }
  return id
}

export async function readSnapshot(location: (id: string) => Locations, id: string | undefined, label: string) {
  const selected = id ?? (await readFile(location('').latest.file, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error
    throw notFound(`저장한 ${label}이 없습니다.`)
  })).trim()
  if (!isId(selected)) throw invalidInput(`${label} 식별자를 확인해 주세요.`)
  const data = await readJson(location(selected).info)
  if (data === undefined) throw notFound(`${label}을 찾을 수 없습니다.`)
  return { id: selected, data }
}
