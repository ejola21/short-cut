import type { TranscriptSegment } from '@short-cut/schema'

export function motionWindow(duration: number, length: number, segments: TranscriptSegment[], time?: number) {
  const ordered = [...segments].sort((a, b) => a.start - b.start)
  const gaps: { start: number; end: number }[] = []
  let previousEnd = 0
  for (const segment of ordered) {
    const end = Math.min(segment.start, duration)
    if (end - previousEnd >= 0.15) gaps.push({ start: previousEnd, end })
    previousEnd = Math.max(previousEnd, Math.min(segment.end, duration))
  }
  if (duration - previousEnd >= 0.15) gaps.push({ start: previousEnd, end: duration })
  const anchor = time ?? ordered[0]?.end ?? 0
  const distance = ({ start, end }: { start: number; end: number }) => Math.max(start - anchor, anchor - end, 0)
  const gap = gaps.sort((a, b) => distance(a) - distance(b) || b.end - b.start - (a.end - a.start))[0]
  const boundary = ordered.find(({ end }) => end >= anchor)?.end ?? anchor
  const start = gap?.start ?? Math.max(0, Math.min(boundary, duration - Math.min(length, duration)))
  return { start, end: Math.min(gap?.end ?? duration, start + length) }
}
