export const reelycutCueEffects: string[]
export function reelycutCues(effect: string, options: Record<string, unknown>, duration: number):
  { at: number; sound: string; gain: number }[]
