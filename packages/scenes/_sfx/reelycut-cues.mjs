import manifest from './cues.json' with { type: 'json' }
import sources from './reelycut/sources.json' with { type: 'json' }

const cue = (time, sound, gain) => [time, `reelycut-${sound}`, gain]
const text = (options, key, fallback) => String(options[key] ?? fallback)
const number = (options, key, fallback) => Number(options[key] ?? fallback)
const words = (o, key = 'text', fallback = 'a|b|c', separator = '|') => text(o, key, fallback).split(separator).filter(Boolean)
const repeat = (count, start, gap, sound, gain) => Array.from({ length: Math.min(500, Math.max(0, count)) },
  (_, i) => cue(start + i * gap, sound, gain))
const ticks = (o, d, count, sound, gain) => {
  const times = words(o, 'ticks', '').filter((time) => time.trim()).map(Number)
  return times.length ? times.map((time) => cue(time + 0.02, sound, gain)) : repeat(count, 0.02, d / count, sound, gain)
}

// 릴리컷 0.2.7 rx_sfx.py에서 옵션과 장면 길이에 따라 달라지는 신호.
const dynamic = {
  'word-pop': (o, d, n = words(o, 'text', '댓글|한 줄이면|무료').length) => repeat(n, 0.1, Math.min(0.5, d * 0.6 / n), 'pop', 0.8),
  'numbered-list': (o, d, n = words(o, 'text', '팔로우|댓글에 키워드|DM 확인').length) => repeat(n, 0.1, Math.min(0.45, d * 0.6 / n), 'text', 0.6),
  toast: (o, d, n = words(o).length) => repeat(n, 0.1, Math.min(0.5, d * 0.6 / n), 'notification', 0.7),
  'polaroid-drop': (o, d, n = words(o, 'text', '템플릿|폰트|가이드').length) => repeat(n, 0.4, Math.min(0.45, d * 0.5 / n), 'paper', 0.7),
  'sticky-notes': (o) => repeat(words(o).length, 0.25, 0.3, 'squash', 0.6),
  'sticker-pack': (o) => repeat(words(o, 'text', '🔥|✅|🎁|💬|👇|⭐').length, 0.1, 0.1, 'blip', 0.5),
  tap: (o, d, at = number(o, 'at', d * 0.45)) => [cue(0.05, 'appear', 0.5), cue(at, 'click', 0.9), cue(at + 0.15, 'shutter', 0.7)],
  'comment-box': (o) => {
    const count = Array.from(text(o, 'text', '폰트')).length
    const post = 0.4 + count * 0.06
    return [cue(0.05, 'slide', 0.5), ...repeat(count, 0.3, 0.06, 'tick', 0.5),
      cue(post, 'droplet', 0.8), cue(post + 0.25, 'pop', 0.6), cue(post + 0.4, 'chime-up', 0.7)]
  },
  'dm-chat': () => [cue(0.05, 'slide', 0.5), cue(0.2, 'droplet', 0.8), cue(0.9, 'bubbling', 0.4),
    cue(1.6, 'chime-up', 0.8), cue(1.95, 'notification', 0.6)],
  typewriter: (o) => repeat(Math.ceil(Array.from(text(o, 'text', '')).length / 2), 0, 2 / number(o, 'speed', 14), 'tick', 0.35),
  'big-counter': (o) => [cue(0.1, 'double-tick', 0.5), cue(0.1 + number(o, 'speed', 1.4), 'bell', 0.8)],
  'percent-ring': () => [cue(0.15, 'double-tick', 0.5), cue(1.25, 'correct', 0.8)],
  'star-rating': () => [...repeat(5, 0.15, 0.14, 'pop', 0.6), cue(1.2, 'bell', 0.6)],
  stepper: (o, d, n = words(o).length) => o.ticks
    ? words(o, 'ticks', '').filter((time) => time.trim()).slice(0, n).map((time) => cue(Number(time) - number(o, 'start', 0), 'correct', 0.7))
    : repeat(n, 0.3, Math.max(0.5, (d - 0.4) / n), 'correct', 0.7),
  'price-slash': () => [cue(0.1, 'text', 0.5), cue(0.35, 'pen', 0.7), cue(0.7, 'hit', 0.9)],
  'word-swap': (o, d, n = words(o, 'words', '폰트|시트|가이드|템플릿').length) => repeat(n, 0.2, Math.max(0.4, (d - 0.3) / n), 'slide', 0.5),
  'card-swipe': (o, d, n = number(o, 'count', 4), per = Math.max(0.7, (d - 0.2) / n)) =>
    [...repeat(n, per * 0.3, per, 'stapler', 0.8), ...repeat(n, per * 0.75, per, 'slide', 0.6)],
  'bar-race': (o) => repeat(words(o).length, 0.15, 0.12, 'drum', 0.5),
  bookshelf: (o, _d, n = number(o, 'count', 5)) => [...repeat(n, 0.1, 0.12, 'paper-2', 0.5), cue(0.4 + n * 0.12, 'boing', 0.7)],
  'folder-open': (o) => [cue(0.05, 'cork', 0.7), ...repeat(words(o).length, 0.35, 0.12, 'appear', 0.5)],
  'download-bar': (_o, d) => [cue(0.2, 'double-tick', 0.5), cue(Math.max(0.5, d * 0.6) + 0.2, 'correct', 0.8)],
  'link-copy': (_o, d) => [cue(0.05, 'appear', 0.5), cue(d * 0.45, 'click', 0.9), cue(d * 0.45 + 0.15, 'notification', 0.7)],
  'save-bookmark': (_o, d) => [cue(d * 0.4, 'click', 0.9), cue(d * 0.4 + 0.2, 'correct', 0.7)],
  'share-sheet': (_o, d) => [cue(0.05, 'slide', 0.6), cue(d * 0.55, 'click', 0.9), cue(d * 0.55 + 0.2, 'notification', 0.7)],
  'search-bar': (o) => repeat(Math.ceil(Array.from(text(o, 'text', '카드뉴스 템플릿')).length / 2), 0.2, 2 / 12, 'tick', 0.35),
  'like-burst': (_o, d) => repeat(Math.floor(d * 2), 0.1, 0.5, 'bubble', 0.3),
  'spinner-done': (_o, d) => [cue(d * 0.55, 'correct', 0.9)],
  'profile-pop': (_o, d) => [cue(0.05, 'appear', 0.6), cue(d * 0.6, 'click', 0.9), cue(d * 0.6 + 0.15, 'shutter', 0.7)],
  messages: () => repeat(3, 0.2, 0.7, 'droplet', 0.7),
  'icon-counter': (o) => [cue(0.1, 'double-tick', 0.5), cue(0.1 + number(o, 'speed', 1.2), 'bell', 0.7)],
  'situation-title': (o, d) => [cue(0.05, 'appear', 0.5), ...ticks(o, d, text(o, 'items', 'a|b|c').split('|').length, 'slide', 0.5)],
  'screenshot-slide': (_o, d) => [cue(0, 'slide', 0.7), cue(Math.max(0.2, d - 0.4), 'slide', 0.5)],
  'triple-stack': (o, d) => [cue(0, 'hit', 0.6), ...ticks(o, d, text(o, 'text', 'a||b||c').split('||').length, 'pop', 0.6)],
  'duo-captions': (o) => words(o, 'turns', 'L:0-2|R:2-4|L:4-6').map((turn) => cue(Number(turn.split(':')[1]?.split('-')[0]) + 0.02, 'pop', 0.6)),
  'glass-title': (o, d) => [cue(0, 'slide', 0.5), ...(o.swap ? [cue(number(o, 'swap_at', Math.max(1.22, d * 0.56)), 'click', 0.8)] : [])],
  'pick-scene': (o, d, n = words(o, 'items', 'a|b|c|d').length) =>
    [cue(0, 'slide', 0.6), ...repeat(n, 0.32, Math.max(0.16, (d - 0.86) / Math.max(1, n)), 'tick', 0.5)],
  'card-arc': (o) => repeat(number(o, 'n', 4), 0.1, 0.12, 'pop', 0.45),
  dial: (o) => [cue(0.02, 'appear', 0.5), cue(0.25, 'double-tick', 0.5), cue(0.25 + number(o, 'speed', 1.1), 'bell', 0.7)],
  'band-pick': (o) => [cue(0.15, 'slide', 0.5), cue(number(o, 'at', 0.8), 'slide', 0.5), cue(number(o, 'at', 0.8) + 0.36, 'pop', 0.6)],
  captions: (o) => {
    const normalize = (value) => value.replace(/[\s.,!?…'"()\-]/gu, '').toLowerCase()
    const emphasized = words(o, 'emph', '').map(normalize).filter(Boolean)
    return (o.words ?? []).filter(({ text }) => emphasized.some((word) => normalize(text).includes(word)))
      .map(({ start }) => cue(start - number(o, 'start', 0), 'pop', 0.9))
  },
}

export const reelycutCueEffects = [...Object.keys(manifest.effects), ...Object.keys(dynamic)]
const effectsByNumber = new Map(manifest.presets.map(({ legacyId, effect }) => [legacyId, effect]))

export function reelycutCues(effect, options, duration) {
  effect = effectsByNumber.get(effect) ?? effect
  const cues = Object.hasOwn(dynamic, effect) ? dynamic[effect](options, duration)
    : Object.hasOwn(manifest.effects, effect) ? manifest.effects[effect] : []
  return cues.filter(([at]) => Number.isFinite(at) && at < duration + 0.3).map(([at, sound, gain]) => {
    if (!Object.hasOwn(sources, sound)) throw new Error(`Unknown ReelyCut sound: ${sound}`)
    return { at, sound, gain: gain * manifest.gain }
  })
}
