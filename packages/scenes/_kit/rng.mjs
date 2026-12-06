export function itemSeed(seed, id) {
  for (const character of id) seed = Math.imul(seed ^ character.codePointAt(0), 16777619)
  return seed >>> 0
}

// 같은 seed와 번호를 주면 호출 순서와 관계없이 같은 값을 돌려준다.
export function randomAt(seed, index) {
  let value = (seed + Math.imul(index, 0x9e3779b1)) | 0
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32
}
