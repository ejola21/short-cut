export function smoothedFace(track, time) {
  if (!track?.frames.length) return null
  const index = Math.max(0, Math.min(track.frames.length - 1, Math.round(track.fps * time)))
  if (!track.frames[index].face) return null
  const neighbors = track.frames.slice(Math.max(0, index - 2), index + 3).flatMap(({ face }) => face ?? [])
  return Object.fromEntries(['cx', 'cy', 'w', 'h', 'score'].map((key) =>
    [key, neighbors.reduce((sum, face) => sum + face[key], 0) / neighbors.length]))
}
