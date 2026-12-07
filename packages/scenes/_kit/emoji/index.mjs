const supported = new Set(['1f525', '2705', '1f381', '1f4ac', '1f447', '2b50', '1f4e9', '1f441', '2764', '1f680',
  '1f64c', '1f44f', '1f622', '1f60d', '1f62e', '1f602', '1f517', '1f4f7', '1f7e1', '2708',
  '1f4e8', '2795', '1f4ce', '1f4c4', '1f5c2', '2b07', '1f516'])
const emojiPattern = /\p{RGI_Emoji}|[\u2764\u{1f441}]/gv
const code = (emoji) => Array.from(emoji.replaceAll('\uFE0F', ''), (char) => char.codePointAt(0).toString(16)).join('-')

export function emojiUrl(emoji) {
  const id = code(emoji)
  return supported.has(id) ? new URL(`./${id}.svg`, import.meta.url).href : undefined
}

export function unsupportedEmoji(text) {
  return [...text.matchAll(emojiPattern)].map(([emoji]) => emoji).filter((emoji) => !supported.has(code(emoji)))
}

export function stripSupportedEmoji(text) {
  return text.replace(emojiPattern, (emoji) => supported.has(code(emoji)) ? '' : emoji)
}

export function appendEmojiText(node, text) {
  let end = 0
  for (const { 0: emoji, index } of text.matchAll(emojiPattern)) {
    node.append(text.slice(end, index))
    const url = emojiUrl(emoji)
    if (url) {
      const icon = document.createElement('img')
      icon.alt = emoji
      icon.src = url
      Object.assign(icon.style, { width: '1em', height: '1em', verticalAlign: '-0.15em' })
      node.append(icon)
    }
    end = index + emoji.length
  }
  node.append(text.slice(end))
}
