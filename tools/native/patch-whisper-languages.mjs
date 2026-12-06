import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const file = join(process.argv[2], 'src', 'whisper.cpp')
const source = await readFile(file, 'utf8')
const marker = 'shortcut_languages: ko=%f en=%f'
if (!source.includes(marker)) {
  const detectExit = '        if (params.detect_language) {\n            return 0;\n        }'
  if (source.split(detectExit).length !== 2) throw new Error('whisper.cpp 언어 감지 코드를 확인해 주세요.')
  const withPair = detectExit.replace('            return 0;',
    `            WHISPER_LOG_INFO("${marker}\\n", probs[whisper_lang_id("ko")], probs[whisper_lang_id("en")]);\n            return 0;`)
  await writeFile(file, source.replace(detectExit, withPair))
}
