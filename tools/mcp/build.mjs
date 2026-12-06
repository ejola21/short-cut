import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ko } from '../../apps/desktop/src/renderer/strings.ko.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const adapter = join(root, 'packages/mcp-adapter')
const source = join(adapter, 'distribution')
const output = join(root, 'dist/mcp')
const pkg = JSON.parse(await readFile(join(adapter, 'package.json'), 'utf8'))
const args = ['--filter', pkg.name, 'list', '--prod', '--depth', 'Infinity', '--json']
const listing = process.env.npm_execpath
  ? execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd: root, encoding: 'utf8' })
  : execFileSync('pnpm', args, { cwd: root, encoding: 'utf8' })
const [tree] = JSON.parse(listing)

const packages = new Map()
function collect(node) {
  for (const [name, entry] of Object.entries({ ...node.dependencies, ...node.optionalDependencies })) {
    if (packages.has(name)) {
      if (packages.get(name).version !== entry.version) throw new Error(`동봉 모듈의 버전이 겹쳐요. ${name}`)
      continue
    }
    if (!entry.path || !entry.resolved?.startsWith('https://registry.npmjs.org/')) throw new Error(`동봉 모듈의 출처를 확인해 주세요. ${name}`)
    packages.set(name, entry)
    collect(entry)
  }
}
collect(tree)

const json = (data) => JSON.stringify(data, null, 2) + '\n'
async function packageFor(directory) {
  await rm(directory, { recursive: true, force: true })
  await mkdir(directory, { recursive: true })
  await cp(join(adapter, 'src'), join(directory, 'src'), { recursive: true })
  await writeFile(join(directory, 'package.json'), json({
    name: pkg.name, version: pkg.version, type: pkg.type, engines: pkg.engines, dependencies: pkg.dependencies,
  }))
  for (const [name, entry] of packages) {
    const meta = JSON.parse(await readFile(join(entry.path, 'package.json'), 'utf8'))
    if (!['MIT', 'Apache-2.0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause'].includes(meta.license)) {
      throw new Error(`동봉 모듈의 라이선스를 확인해 주세요. ${name}`)
    }
    await cp(entry.path, join(directory, 'node_modules', name), { recursive: true, dereference: true })
  }
}

const desktop = join(output, 'desktop')
const code = join(output, 'claude-code')
await Promise.all([packageFor(desktop), packageFor(code)])
const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'))
await writeFile(join(desktop, 'manifest.json'), json({ ...manifest, version: pkg.version }))
const codeSource = join(source, 'claude-code')
await cp(codeSource, code, { recursive: true })
const pluginFile = join(code, '.claude-plugin/plugin.json')
await writeFile(pluginFile, json({ ...JSON.parse(await readFile(pluginFile, 'utf8')), version: pkg.version }))

const skill = join(code, 'skills/reel/SKILL.md')
const questions = [...ko.questions.map(({ name, labels }) => `${name} (${labels.join(' / ')})`), ko.material, ko.keywordQuestion]
  .map((question, index) => `${index + 1}. ${question}`).join('\n')
const instructions = (await readFile(skill, 'utf8')).replace('<!-- 질문 목록 삽입 -->', questions)
await Promise.all([
  writeFile(skill, instructions),
  writeFile(join(desktop, 'src/guide.ko.md'), instructions.replace(/^---\n[\s\S]*?\n---\n/u, '').trim() + '\n'),
])
console.log('Claude Desktop 확장과 Claude Code 플러그인에 필요한 파일을 준비했어요.')
