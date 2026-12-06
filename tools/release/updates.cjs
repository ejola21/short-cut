const { readdirSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

function feedUrl(value, production) {
  if (!value) return undefined
  const url = new URL(value)
  if (url.username || url.password || url.search || url.hash ||
    !(url.protocol === 'https:' || (!production && url.protocol === 'http:' && url.hostname === '127.0.0.1'))) {
    throw new Error('업데이트 서버는 HTTPS 주소여야 합니다. 로컬 검증에는 127.0.0.1을 쓸 수 있습니다.')
  }
  return url.href.endsWith('/') ? url.href : url.href + '/'
}

function rollout(directory, percentage) {
  if (!Number.isInteger(percentage) || percentage < 0 || percentage > 100) throw new Error('단계적 배포 비율은 0~100의 정수여야 합니다.')
  const manifests = readdirSync(directory).filter((name) => /^(?:latest|latest-mac)\.yml$/u.test(name))
  for (const name of manifests) {
    const file = join(directory, name)
    const prior = readFileSync(file, 'utf8').replace(/^stagingPercentage:.*\n/gmu, '')
    writeFileSync(file, `${prior.trimEnd()}\nstagingPercentage: ${percentage}\n`)
  }
  return manifests
}
module.exports = { feedUrl, rollout }
