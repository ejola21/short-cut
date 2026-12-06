import { open, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { release } from 'node:os'
import { crc32 } from 'node:zlib'

const validEvent = /^(?:job_execution_failed|job_state_write_failed|progress_write_failed|native_(?:ffmpeg|ffprobe|whisper)_failed|cut_encoder_fallback|tracker_cpu_fallback|tracker_(?:cpu|gpu)_external_attempted_\d+_blocked_\d+|tracker_inferred_frames_\d+_output_frames_\d+)$/u
export function redactLogs(data: string) {
  return data.split('\n').flatMap((line) => {
    try {
      const { at, level, event } = JSON.parse(line)
      if (typeof event !== 'string' || !validEvent.test(event) || event.length > 100 ||
          !['error', 'info'].includes(level) || typeof at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(at)) return []
      return [JSON.stringify({ at, level, event })]
    } catch { return [] }
  }).join('\n')
}

// 작은 진단 파일 두 개만 압축 없이 표준 ZIP으로 묶는다.
export function zipReport(entries: Record<string, string>) {
  const local: Buffer[] = [], central: Buffer[] = []
  let offset = 0
  for (const [name, value] of Object.entries(entries)) {
    const filename = Buffer.from(name), bytes = Buffer.from(value), sum = crc32(bytes)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4); header.writeUInt16LE(33, 12)
    header.writeUInt32LE(sum, 14); header.writeUInt32LE(bytes.length, 18); header.writeUInt32LE(bytes.length, 22)
    header.writeUInt16LE(filename.length, 26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50); record.writeUInt16LE(20, 4); record.writeUInt16LE(20, 6)
    record.writeUInt16LE(33, 14); record.writeUInt32LE(sum, 16)
    record.writeUInt32LE(bytes.length, 20); record.writeUInt32LE(bytes.length, 24); record.writeUInt16LE(filename.length, 28)
    record.writeUInt32LE(offset, 42)
    central.push(record, filename)
    local.push(header, filename, bytes)
    offset += header.length + filename.length + bytes.length
  }
  const records = Buffer.concat(central), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entriesCount(entries), 8); end.writeUInt16LE(entriesCount(entries), 10)
  end.writeUInt32LE(records.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, records, end])
}
const entriesCount = (entries: Record<string, string>) => Object.keys(entries).length

export async function problemReport(directory: string, output: string, version: string) {
  const names = (await readdir(directory)).filter((name) => /^engine-\d{8}\.jsonl$/u.test(name)).sort().slice(-3)
  const logs = await Promise.all(names.map(async (name) => {
    const file = await open(join(directory, name), 'r')
    try {
      const { size } = await file.stat()
      const bytes = Buffer.alloc(Math.min(size, 512 * 1024))
      const { bytesRead } = await file.read(bytes, 0, bytes.length, size - bytes.length)
      return redactLogs(bytes.toString('utf8', 0, bytesRead))
    } finally { await file.close() }
  }))
  const environment = JSON.stringify({ version, platform: process.platform, arch: process.arch, release: release() }, null, 2)
  await writeFile(output, zipReport({ 'environment.json': environment, 'engine.jsonl': logs.join('\n') }), { mode: 0o600 })
}
