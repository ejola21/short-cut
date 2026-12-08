import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { descriptions, groups, names, overrides } from './copy.mjs'

const repository = resolve(import.meta.dirname, '../..')
const original = join(homedir(), '.claude/plugins/cache/reelycut/reelycut-local/0.2.7/모션에셋')
const [source = original, group] = process.argv.slice(2)
if (group && !groups.includes(group)) throw new Error(`알 수 없는 분류입니다. ${group}`)
const { assets } = JSON.parse(await readFile(join(source, 'catalog.json'), 'utf8'))
if (assets.length !== 100 || descriptions.length !== 100 ||
    assets.some(({ id, cat }, index) => id !== 'M' + String(index + 1).padStart(2, '0') || !groups.includes(cat))) {
  throw new Error('릴리컷 모션 목록 M01~M100을 확인해 주세요.')
}
const media = JSON.parse(await readFile(join(repository, 'packages/scenes/_media/sources.json'), 'utf8'))
const photos = media.filter(({ kind }) => kind === 'photo')
if (photos.length !== 8) throw new Error('동봉 사진 8장을 확인해 주세요.')

const base = (await readFile(join(source, 'lib/base.css'), 'utf8'))
  .replace(/^@font-face[^\n]*\n/gmu, '')
  .replace(/^html,body[^\n]*\n/mu, '')
  .replace('#stage{', '#stage{background:#000;')
const fontNames = (value) => value.replace(/\bGalmuri\b/gu, 'Galmuri11').replace(/\bNotoSerif\b/gu, 'Noto Serif KR')
function paths(value) {
  return value.replace(/\.\.\/(?:사진|%EC%82%AC%EC%A7%84)\//giu, '/scenes/_media/photos/')
}
const json = (value) => JSON.stringify(value, null, 2)
const generated = '// tools/motion/import-reelycut.mjs에서 생성한 릴리컷 장면입니다.\n'

for (const asset of assets.filter(({ cat }) => !group || cat === group)) {
  const { id: legacyId, cat, dir, sec } = asset
  const originalHtml = await readFile(join(source, dir, 'index.html'), 'utf8')
  const header = originalHtml.match(/<meta name="asset" content='([^]*?)'>/u)
  const originalCss = originalHtml.match(/<style>([^]*?)<\/style>/u)
  const stage = originalHtml.match(/<body[^>]*>([^]*?)<script src="\.\.\/lib\/motion\.js"><\/script><script>([^]*?)<\/script>/u)
  if (!header || !originalCss || !stage) throw new Error(`장면 HTML 형식을 확인해 주세요. ${legacyId}`)
  const meta = JSON.parse(header[1])
  const originalDuration = Number(stage[2].match(/window\.DURATION\s*=\s*([\d.]+);/u)?.[1])
  if (meta.id !== legacyId || meta.cat !== cat || originalDuration !== sec) {
    throw new Error(`릴리컷 장면 번호, 분류, 길이를 확인해 주세요. ${legacyId}`)
  }
  const replacements = overrides[legacyId] ?? {}
  const slots = Object.entries(meta.slots)
  const defaults = Object.fromEntries(slots.map(([key, [, value]]) => [key, value]))
  const params = { ...defaults, ...replacements }
  if (Object.keys(replacements).some((key) => !Object.hasOwn(defaults, key))) throw new Error(`글자 칸을 확인해 주세요. ${legacyId}`)
  const name = legacyId.toLowerCase()
  const id = `motion.${name}`
  const properties = Object.fromEntries(slots.map(([key, [title]]) =>
    [key, { type: 'string', title, default: params[key], maxLength: 250 }]))
  const manifest = {
    schemaVersion: 1, id, legacyId, name: names[legacyId] ?? asset.name,
    description: descriptions[Number(legacyId.slice(1)) - 1],
    kind: 'overlay', category: 'motion', group: cat, uses: ['body'], defaultDuration: sec, needs: [],
    layerHint: 'front', textSlots: Object.keys(properties), options: { type: 'object', properties, additionalProperties: false },
    license: 'LicenseRef-ReelyCut',
    sample: { schemaVersion: 1, kind: 'reel', source: { kind: 'analysis', path: 'sample.mp4', durationSec: sec },
      output: { width: 1080, height: 1920 }, seed: 42, sfx: false,
      items: [{ id: 'sample', sceneId: id, start: 0, end: sec, layer: 'front', params }] },
    sampleAt: (Math.ceil(sec * 30) - 1) / 30,
  }
  let markup = fontNames(paths(stage[1].trim()))
  let code = fontNames(paths(stage[2]))
    .replace(/window\.DURATION\s*=\s*[\d.]+;\s*/u, '')
    .replace(/window\.READY\s*=\s*false;/gu, 'M.defer();')
    .replace(/window\.READY\s*=\s*true;/gu, 'M.finish();')
    .replaceAll('window.seek', 'M.render')
    .replaceAll('window.__t', 'M.time')
    .replace(/if\s*\(\s*window\.__fit===false\s*\)\s*return;[^\S\n]*(?:\/\/[^\n]*)?/gu, '')
    .replaceAll('window.__fit===false||', '')
    .replaceAll('document.body.appendChild', 'stage.appendChild')
    .replace(/document\.getElementById\("([\w-]+)"\)/gu, 'M.$("#$1")')
    .replace(/\bM\.boot\(\);\s*$/u, '')
    .trim()
  code = code.replace(/(\bM\.txt\(\s*(["'])([\w-]+)\2\s*,\s*)(["'`])(?:\\[\s\S]|(?!\4)[^\\])*\4(?=\s*\))/gu,
    (call, prefix, _keyQuote, key) => {
      if (!Object.hasOwn(replacements, key)) return call
      // HTML slots still need their original defaults to tell when replacement markup is needed.
      if (!markup.includes(`data-slot="${key}"`) && !markup.includes(`data-slot='${key}'`)) defaults[key] = replacements[key]
      return prefix + JSON.stringify(replacements[key])
    })
  // Eight scenes refit after a font promise without signaling READY.
  if (!code.includes('M.defer()')) {
    code = code.replace(/^Promise\.all\([^\n]*document\.fonts[^\n]*\);$/gmu, (line) => `M.wait(${line.slice(0, -1)});`)
  }
  if (/\bwindow\.|\.\.\/사진\//u.test(code) || !code.includes('M.render=')) {
    throw new Error(`장면 시간이나 사진 경로를 확인해 주세요. ${legacyId}`)
  }
  // Measure these two editable lines against the widest spacing in their original motion.
  if (legacyId === 'M52') markup = markup.replace('data-slot="no"', 'data-slot="no" data-fit-spacing=".3"')
  if (legacyId === 'M66') markup = markup.replace('data-slot="last"', 'data-slot="last" data-fit-spacing="11.04px"')
  // Explicitly hide collapsed bars so Chromium clears their previous paint when seeking backward.
  if (legacyId === 'M78') code = code.replace('g.ba.style.height=ha+"px"; g.bb.style.height=hb+"px";',
    'g.ba.style.height=Math.max(0,ha)+"px"; g.bb.style.height=Math.max(0,hb)+"px"; g.ba.hidden=ha<.01; g.bb.hidden=hb<.01;')
  if (legacyId === 'M31') code = code.replace(
    'const bu=$("#bub"), bw=bu.offsetWidth, bl=clamp(hp.x-bw/2,70,1010-bw); $("#bv").textContent=F(l>=1?V[N-1]:hp.v)+UNIT;',
    '$("#bv").textContent=F(l>=1?V[N-1]:hp.v)+UNIT; const bu=$("#bub"), bw=bu.offsetWidth, bl=clamp(hp.x-bw/2,70,1010-bw);')
  // Typing effects split formatted text into characters while retaining line breaks.
  if (legacyId === 'M70' || legacyId === 'M71') code = code.replaceAll('return [...el.children];',
    'return [...el.children].filter(child=>child.nodeName==="SPAN");')
  if (legacyId === 'M85') code = code.replace(/const nameEl=.*?\n\s*nameEl\.textContent=.*?, SP=/u,
    'const LET=M.split($("#name"), true), SP=')
  if (legacyId === 'M02') {
    code = code.replace('const lis=$$(".li");', () => `const lis=$$(".li");
const ink=document.createElement("canvas").getContext("2d");
ink.font="600 50px Pretendard";
$("#tx").style.fontSize=Math.min(50,50*605/Math.max(1,ink.measureText(MSG).width))+"px";`)
  }
  if (legacyId === 'M03') {
    markup = markup.replace('data-slot="unit"', 'data-slot="unit" data-fit="112"')
      .replace('data-slot="chip"', 'data-slot="chip" data-fit="315"').replace('data-slot="tag"', 'data-slot="tag" data-fit="300"')
  }
  if (legacyId === 'M04') {
    markup = markup.replaceAll('540 760 L540 860', '540 730 L540 750')
      .replaceAll('540 1100 L540 1200', '540 990 L540 1010')
      .replace(/data-slot="c[1-3]"/gu, '$& data-fit="110"')
      .replace('top:540px', 'top:510px').replace('top:880px', 'top:770px').replace('top:1220px', 'top:1030px')
    code = code.replace('120,900,-9', '120,790,-9').replace('40,1010,6', '40,900,6').replace('810,960,8', '810,850,8')
      .replace('*-90}px)', '*-55}px)').replace('1.05,760', '1.05,730').replace('1.8,1100', '1.8,990')
      .replace('y0+100*inout', 'y0+20*inout').replace('lerp(450,x,k)', 'x').replace('lerp(950,y,k)', 'y+(1-k)*30')
  }
  if (legacyId === 'M05') {
    markup = markup.replace('data-slot="pill"', 'data-slot="pill" data-fit="330"')
    code = code.replace('lerp(.86,1,p)', 'lerp(.86,1,p)*.82')
      .replace('style.top="520px"', 'style.top="330px"').replace('(520+Math.sin(ang)*r)', '(330+Math.sin(ang)*r)')
      .replace('feed.appendChild(d);', `feed.appendChild(d);
const ink=document.createElement("canvas").getContext("2d");
for(const [key,value,base,weight] of [["cap",c[2],66,900],["who",c[3],30,600]]){
  ink.font=weight+" "+base+"px Pretendard";
  const longest=Math.max(1,...value.split("\\n").map(line=>ink.measureText(line).width));
  d.querySelector("."+key).style.fontSize=Math.min(base,base*390/longest)+"px";
}`)
  }
  if (legacyId === 'M07') {
    code = code.replace(/fitSize=\(s,base\)=>Math.min.*?(?=;|, cv=)/u, 'fitSize=(s,base)=>M.particleSize(s,base,670)').replaceAll('p.ax-540', 'p.ax-475')
      .replace('x.fillText(text,540,300)', 'x.fillText(text,475,300)')
  }
  if (legacyId === 'M43') {
    code = code.replace(/fitSize=\(s,base\)=>Math.min.*?(?=;)/u, 'fitSize=(s,base)=>M.particleSize(s,base,840)').replace('x.fillText(text,540,300)', 'x.fillText(text,475,300)')
  }
  if (legacyId === 'M29') code = code.replace('d.className="a row r"+i;', 'd.className="a row r"+i; if(!o.n.trim() || o.n.codePointAt(0) === 0x200b && o.n.length === 1) d.style.display="none";')
  if (legacyId === 'M67') markup = markup.replace('data-slot="top" data-fit="640"', 'data-slot="top" data-fit="535"')
  if (legacyId === 'M94') code = code.replace('fly("#t2",1.95,690,-3)', 'fly("#t2",1.95,804,-3)')
  if (legacyId === 'M86') {
    code = code.replace('300*930/w', '300*800/w').replace('lerp(170,0,up)', 'lerp(-80,0,up)')
      .replace('p:(c+r)%2', 'showsWord:r>=3&&r<=7&&c<COLS-1, p:(c+r)%2')
      .replace('o.w.style.visibility=st===2?', 'o.w.style.visibility=st===2&&o.showsWord?')
  }
  if (legacyId === 'M66') {
    markup = markup.replace('<div id="roll">', '<div id="roll-window"><div id="roll">')
      .replace('</div></div>\n<div class="fd t">', '</div></div></div>\n<div class="fd t">')
  }
  if (legacyId === 'M53') {
    markup = markup.replace('<div id="hdw">', '<div id="lyrics"><div id="hdw">')
      .replace('시작돼요</em></div></div>', '시작돼요</em></div></div></div>')
  }
  if (legacyId === 'M55') {
    markup = markup.replace('<div id="rg">', '<div id="player"><div id="rg">')
      .replace('귀에 꽂혀요</em></div>', '귀에 꽂혀요</em></div></div>')
  }
  const viewportCss = {
    M04: '.end{top:1345px}.node .s{max-width:320px}.chipx{padding:0 15px}',
    M05: '.top{font-size:76px;line-height:1.02}.ph{top:335px;transform-origin:50% 0}.heart{top:230px}.pill{top:1355px}',
    M06: '#grid{transform:scale(.9);transform-origin:50% 0}.foot{top:1430px;background:#EFE9DC}',
    M03: '#plot{top:815px;transform:scale(.9);transform-origin:0 0}.note{top:1483px}.num{white-space:nowrap}',
    M10: '#eq{top:965px;transform-origin:50% 100%;transform:scale(.82)}.bar{top:1395px}.tk{top:1381px}.end{top:1430px}',
    M12: '#rows{inset:0;overflow:hidden}',
    M53: '#lyrics{inset:0}#lyrics>*{position:absolute}',
    M60: '#card{scale:.75;transform-origin:50% 0}',
    M55: '#player{inset:0;transform-origin:60px 466px;transform:scale(.86)}#player>*{position:absolute}',
    M66: '#roll-window{inset:0;overflow:hidden}#roll{position:absolute}',
    M86: '.w{padding-right:120px}',
    M94: '.t2{top:650px}',
    M97: '#band{top:1250px}.sub{top:1440px}#ln{top:1540px}',
  }[legacyId] ?? ''
  const scene = { markup, defaults, overrides: replacements, seconds: sec }
  const module = generated + `import { createMotion } from '../../_kit/motion.mjs'\n\n` +
    `const scene = ${json(scene)}\n\nexport function create(root, ctx) {\n  return createMotion(root, ctx, scene, (M, stage) => {\n` +
    code.split('\n').map((line) => line.trim() ? '    ' + line.trimEnd() : '').join('\n') + `\n  }, ${JSON.stringify(name)})\n}\n`
  const directory = join(repository, 'packages/scenes/motion', name)
  // Reel effect aliases are authored in the application catalog.
  const previous = await readFile(join(directory, 'scene.json'), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  const presets = previous && JSON.parse(previous).presets
  if (presets) manifest.presets = presets
  await mkdir(directory, { recursive: true })
  await Promise.all([
    writeFile(join(directory, 'scene.json'), json(manifest) + '\n'),
    writeFile(join(directory, 'scene.js'), module),
    writeFile(join(directory, 'scene.css'), base + fontNames(paths(originalCss[1].trim())) + '\n' + (viewportCss && viewportCss + '\n')),
  ])
}
