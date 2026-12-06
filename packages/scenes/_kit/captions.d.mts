type Word = { start: number; end: number; text: string }
type Segment = Word & { language?: string; words: Word[] }
export function transcriptWindow(transcript: { segments: Segment[] } | undefined, range: { start: number; end: number }): {
  words: Word[]
  segments: Segment[]
}
export function makeChunks(words: Word[], limit: number): { start: number; end: number; words: string[]; starts: number[] }[]
