import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const root = new URL('../', import.meta.url)
const { nsis } = JSON.parse(readFileSync(new URL('src-tauri/tauri.conf.json', root), 'utf8')).bundle.windows
/** The texts of one language, by name. */
const texts = (file, language) =>
  Object.fromEntries(
    [...file.matchAll(new RegExp(`LangString (\\w+) \\$\\{LANG_${language.toUpperCase()}\\} "(.*)"`, 'g'))].map(
      ([, name, text]) => [name, text]
    )
  )
// Tauri has its own inside its program, and a file of ours replaces all of them: one that is missing
// would be an empty button or message.
const tauri = readFileSync(createRequire(import.meta.url).resolve('@tauri-apps/cli-win32-x64-msvc')).toString('utf8')

for (const language of nsis.languages)
  test(`the installer has every text in ${language}, and says what the box deletes`, () => {
    const file = readFileSync(new URL('src-tauri/' + nsis.customLanguageFiles[language], root), 'utf8')
    const { deleteAppData, ...others } = texts(file, language)
    const { deleteAppData: theirs, ...expected } = texts(tauri, language)
    assert.ok(theirs && Object.keys(expected).length > 20, 'the texts of Tauri were found')
    assert.deepEqual(others, expected)
    assert.match(
      deleteAppData,
      language === 'English' ? /events.*sign-ins.*settings.*undone/ : /日程.*登录.*设置.*找不回来/
    )
  })
