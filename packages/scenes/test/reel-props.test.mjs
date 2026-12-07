import assert from 'node:assert/strict'
import { test } from 'node:test'
import catalog from '../dist/catalog.json' with { type: 'json' }
import cues from '../_sfx/cues.json' with { type: 'json' }
import { reelycutCues } from '../_sfx/reelycut-cues.mjs'
import { matchesSceneNumber } from '../../mcp-adapter/src/scene-lookup.mjs'

const numbers = 'R01 R02 R04 R11 R12 R13 R17 R22 R26 R28 R29 R31 R34 R36 R38 R44 R48 R51 R77 R78 R79 R80 R81 R82 R83 R84 R85 R86 R87 R88 R89 R90 R92 R93 R94 R95 R96 R97 R98 R114 R115'.split(' ')
const photos = new Set(['R01', 'R04', 'R26', 'R28', 'R31', 'R38', 'R51'])
const broll = new Set(['R77', 'R78', 'R82', 'R83', 'R114', 'R115'])
const faces = new Set(['R13', 'R98'])
const byNumber = new Map(cues.presets.map(({ legacyId, effect }) => [legacyId, effect]))

test('UI와 소품 41편을 번호로 한 번씩 찾고 사진과 릴리컷 효과음을 연결한다', () => {
  const originals = catalog.scenes.flatMap((scene) => [
    { legacyId: scene.legacyId, scene },
    ...(scene.presets ?? []).map((preset) => ({ legacyId: preset.legacyId, scene, preset })),
  ])
  for (const id of numbers) {
    const matches = originals.filter(({ legacyId }) => matchesSceneNumber(legacyId, id.toLowerCase()))
    assert.equal(matches.length, 1, id)
    const { scene, preset } = matches[0]
    const stills = preset?.stills ?? scene.stills
    const params = preset?.options ?? scene.sample.items.find(({ sceneId }) => sceneId === scene.id).params
    if (photos.has(id)) assert.ok(stills.some(({ count }) => count === 10), id)
    if (broll.has(id)) assert.equal(scene.stillFallback, 'broll', id)
    if (faces.has(id)) assert.ok(stills.some(({ crop }) => crop === 'face'), id)
    if (scene.companions?.some(({ sceneId }) => sceneId === scene.id)) {
      assert.ok(scene.companions.some(({ layer, params }) => layer === 'front' && params.part === 'front'), id)
    }
    const sfx = preset?.sfx ?? scene.sfx
    const expected = reelycutCues(id, params, 3)
    if (expected.length) {
      assert.equal(sfx?.reelycut, byNumber.get(id), id)
      assert.deepEqual(reelycutCues(sfx.reelycut, params, 3), expected, id)
    }
  }
})
