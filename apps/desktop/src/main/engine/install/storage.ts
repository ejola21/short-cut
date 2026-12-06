import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, writeFile, rm, realpath, lstat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { isAsciiPath } from '../paths.ts'

export async function writeTest(folder: string) {
  if (!isAbsolute(folder) || !isAsciiPath(folder)) return undefined
  let probe: string | undefined
  try {
    await mkdir(folder, { recursive: true, mode: 0o700 })
    if (!(await lstat(folder)).isDirectory()) return undefined
    const canonical = await realpath(folder)
    if (!isAsciiPath(canonical)) return undefined
    probe = await mkdtemp(join(canonical, '.write-'))
    await writeFile(join(probe, 'test'), 'ok', { flag: 'wx', mode: 0o600 })
    return canonical
  } catch { return undefined } finally {
    if (probe) await rm(probe, { recursive: true, force: true }).catch(() => undefined)
  }
}

export function fallbackPath(profile: string, platform = process.platform, systemRoot?: string, home = homedir()) {
  const identity = createHash('sha256').update(home).update('\0').update(profile).digest('hex').slice(0, 24)
  return join(systemRoot ?? (platform === 'win32' ? process.env.ProgramData ?? 'C:\\ProgramData' : '/Users/Shared'), 'ShortCut', identity)
}

export async function selectStorage(profile: string, chosen?: string, alternative = fallbackPath(profile)) {
  if (chosen) {
    const selected = await writeTest(chosen)
    if (selected) return selected
  }
  return await writeTest(profile) ?? writeTest(alternative)
}
