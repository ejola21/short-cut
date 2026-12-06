export function timeline(t, duration, enter, exit) {
  if (t < 0 || t >= duration) return { phase: 'outside', progress: 0 }
  const entering = Math.min(Math.max(0, enter), duration)
  const exiting = Math.min(Math.max(0, exit), duration - entering)
  if (t < entering) return { phase: 'enter', progress: t / entering }
  if (t >= duration - exiting) return { phase: 'exit', progress: (t - duration + exiting) / exiting }
  return { phase: 'hold', progress: 1 }
}
