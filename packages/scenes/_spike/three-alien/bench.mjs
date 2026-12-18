import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { renderFrames } from '../../../../apps/desktop/src/main/engine/render/frame-worker.ts'

const repo = resolve(import.meta.dirname, '../../../..')
const spike = import.meta.dirname
const base = '/private/tmp/short-cut-nf-s5'
const mode = process.argv[2] ?? 'software'
const count = Number(process.argv[3] ?? 1890)
const scale = Number(process.argv[4] ?? 1)
const shadows = process.argv[5] !== 'off'
const trial = `${mode}-${scale}-${shadows ? 'shadows' : 'no-shadows'}`
const home = join(base, trial)
await mkdir(join(home, 'apps/desktop'), { recursive: true })
await mkdir(join(home, 'packages/scenes/dist/_spike'), { recursive: true })
await cp(join(repo, 'apps/desktop/out'), join(home, 'apps/desktop/out'), { recursive: true })
let index = await readFile(join(home, 'apps/desktop/out/main/index.js'), 'utf8')
if (mode === 'hardware' || mode === 'swiftshader') {
  if (!index.includes('electron.app.disableHardwareAcceleration();')) throw Error('Built acceleration switch changed')
  index = index.replace('electron.app.disableHardwareAcceleration();', '')
}
index += `\nelectron.app.whenReady().then(async () => { require('node:fs').writeFileSync(${JSON.stringify(join(home, 'gpu.json'))}, JSON.stringify({features:electron.app.getGPUFeatureStatus(),info:await electron.app.getGPUInfo('basic')})); });\n`
await writeFile(join(home, 'apps/desktop/out/main/index.js'), index)
await writeFile(join(home, 'apps/desktop/package.json'), JSON.stringify({main:'out/main/index.js'}))
await rm(join(home,'apps/desktop/node_modules'),{force:true,recursive:true}); await (await import('node:fs/promises')).symlink(join(repo,'apps/desktop/node_modules'), join(home,'apps/desktop/node_modules'))
await rm(join(home,'node_modules'),{force:true,recursive:true}); await (await import('node:fs/promises')).symlink(join(repo,'node_modules'), join(home,'node_modules'))
const dist = join(repo, 'packages/scenes/dist')
for (const name of ['_kit', '_fonts', '_media']) {
  await rm(join(home, 'packages/scenes/dist', name), { recursive: true, force: true })
  await cp(join(dist, name), join(home, 'packages/scenes/dist', name), { recursive: true })
}
await cp(spike, join(home, 'packages/scenes/dist/_spike/three-alien'), { recursive: true })
const scene = JSON.parse(await readFile(join(spike, 'scene.json'), 'utf8'))
await writeFile(join(home, 'packages/scenes/dist/catalog.json'), JSON.stringify({ scenes: [scene] }))
const electron = join(repo, 'apps/desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron')
const launcher = join(home, 'launch.sh')
await writeFile(launcher, '#!/bin/bash\nargs=()\nfor arg in "$@"; do\n' + (mode !== 'software' ? '  [[ "$arg" == "--disable-gpu" ]] && continue\n' : '') + '  args+=("$arg")\ndone\nexec "' + electron + '" "${args[@]}"' + (mode === 'swiftshader' ? ' --enable-unsafe-swiftshader --use-gl=angle --use-angle=swiftshader-webgl' : '') + '\n', { mode: 0o755 })
const setup = { plan: { seed: 0, source: {kind: 'graphic'}, output: { width:1080,height:1920 }, items: [{ id:'alien',sceneId:scene.id,start:0,end:64,layer:'front',params:{scale,shadows} }] } }
const ctx = { jobDir:home, signal:new AbortController().signal, trackChild() { return () => {} }, async warn(w) { if(w.length) console.error(w) } }
const command = { executable:launcher, appPath:join(home,'apps/desktop') }
const require_fs = await import('node:fs');
const hash = b => createHash('sha256').update(b).digest('hex')
let frames = 0, retries = 0, peakRss = 0
const hashes = []
const baseline = new Map()
const started = performance.now()
try {
await renderFrames(command,ctx,setup,{count,fps:30}, frame => {
  if(frame.frame !== frames) throw Error('Frame sequence mismatch')
  if ([30,540,1260,1650].includes(frame.frame)) baseline.set(frame.frame / 30, hash(frame.rgba))
  if ([0,30,59,540,1260,1650].includes(frame.frame)) require_fs.writeFileSync(join(home,`f${frame.frame}.rgba`), frame.rgba)
  frames++; retries += frame.retries; peakRss = Math.max(peakRss,frame.rss)
  if(frame.frame % 300 === 0) { hashes.push({frame:frame.frame,hash:hash(frame.rgba)}); console.error(`${trial}: ${frames}/${count}`) }
})
const total = (performance.now()-started)/1000
const repeats=[]
for(const t of [1,18,42,55]) {
  const same=[]
  for(let i=0;i<2;i++) await renderFrames(command,ctx,setup,{count:1,fps:30,start:t},frame=>same.push(hash(frame.rgba)))
  repeats.push({time:t,hashes:same,equal:same[0]===same[1],sequentialHash:baseline.get(t),matchesSequential:baseline.has(t) ? baseline.get(t)===same[0] : null})
}
const result={trial,count,frames,dropped:count-frames,retries,totalSeconds:total,msPerFrame:total*1000/frames,normalized60Seconds:total*1800/count,peakRss,gpu:JSON.parse(await readFile(join(home,'gpu.json'),'utf8')),hashes,repeats}
await writeFile(join(spike,`${trial}.json`),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result))
} catch(e) {
  const result={trial,requestedFrames:count,capturedFrames:frames,status:'blocked',elapsedSeconds:(performance.now()-started)/1000,errorCode:e.code ?? e.name,error:e.message}
  await writeFile(join(spike,`${trial}.json`),JSON.stringify(result,null,2)+'\n')
  console.error(JSON.stringify(result)); console.error("CAUSE:", String(e.cause ?? "").slice(-3000)); process.exitCode=1
}
