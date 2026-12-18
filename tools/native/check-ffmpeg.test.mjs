import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkFFmpeg } from './check-ffmpeg.mjs'

const conf = '--disable-gpl --disable-nonfree --enable-libdav1d'
const decoders = ' V..... libdav1d             dav1d AV1 decoder by VideoLAN (codec av1)\n'

test('LGPL와 dav1d가 모두 들어 있는 빌드만 통과한다', () => {
  checkFFmpeg(conf, decoders)
  for (const flag of ['gpl', 'nonfree', 'libx264', 'libx265']) {
    assert.throws(() => checkFFmpeg(`${conf} --enable-${flag}`, decoders), /GPL/u)
    assert.throws(() => checkFFmpeg(`${conf} --enable-${flag}=yes`, decoders), /GPL/u)
  }
  assert.throws(() => checkFFmpeg(conf.replace('--disable-gpl', ''), decoders), /disable-gpl/u)
  assert.throws(() => checkFFmpeg(conf.replace('--enable-libdav1d', ''), decoders), /enable-libdav1d/u)
  assert.throws(() => checkFFmpeg(conf, ' V..... av1 AV1'), /해독기/u)
})
