export function isSceneNumber(query) {
  return /^[mr]?\d{1,3}$/iu.test(query.trim())
}

export function matchesSceneNumber(id, query) {
  const match = /^([mr]?)(\d{1,3})$/iu.exec(query.trim())
  return Boolean(id && match && (!match[1] || id[0] === match[1].toUpperCase()) && Number(id.slice(1)) === Number(match[2]))
}

export function matchesSet(set, query) {
  const search = query.trim().toLowerCase()
  const number = /^s(\d{1,2})$/u.exec(search)
  return number ? Number(set.id.slice(1)) === Number(number[1])
    : [set.id, set.name, set.description].some((value) => value.toLowerCase().includes(search))
}
