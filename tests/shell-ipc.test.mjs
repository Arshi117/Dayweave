import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { ESLint } from 'eslint'
import { IpcEvent, IpcInvoke } from '../src/shared/ipc.ts'
import { ShellAsk, ShellEvent } from '../src/shared/shell-ipc.ts'

// The Tauri app's messages are declared once, in src/shared/shell-ipc.ts; Rust's names are made
// from that file. This keeps both sides on it, and the page away from Tauri (ADR 0008 A-21).
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const constant = name => name.replace(/[A-Z]/g, letter => '_' + letter).toUpperCase()
const page = ['rust', 'shell', 'carry-over'].map(file => read(`src/tauri/${file}.ts`)).join(''),
  asked = read('src-tauri/src/ipc.rs'),
  rust = ['ipc.rs', 'shell/mod.rs', 'shell/win/taskbar.rs'].map(file => read('src-tauri/src/' + file)).join('\n')

test('message names are unique and written nowhere else', () => {
  const names = [...Object.values(ShellAsk), ...Object.values(ShellEvent)]
  assert.equal(new Set(names).size, names.length)
  for (const name of names) assert.match(name, /^shell:[a-z-]+$/)
  for (const text of [page, rust]) assert.deepEqual(text.match(/['"]shell:[a-z-]+['"]/g) ?? [], [])
})
test('every message has one place in Rust and one kind of caller in the page', () => {
  for (const name of Object.keys(ShellAsk)) {
    assert.equal(asked.split(`ask::${constant(name)} =>`).length - 1, 1, 'Rust answers ' + name)
    assert.match(page, new RegExp(`ask\\('${name}'`), 'the page asks ' + name)
  }
  for (const name of Object.keys(ShellEvent)) {
    assert.ok(rust.includes('event::' + constant(name)), 'Rust sends ' + name)
    assert.ok(page.includes(`hear('${name}'`), 'the page hears ' + name)
  }
})
test('the sources keep the names of src/shared/ipc.ts, each asked, answered, told and heard once', () => {
  const routes = read('src-tauri/src/sources/routes.rs'),
    told = read('src-tauri/src/sources/mod.rs'),
    controls = read('src/tauri/sources.ts')
  for (const text of [routes, told, controls]) assert.deepEqual(text.match(/['"]focus:[a-z-]+['"]/g) ?? [], [])
  const { surroundings: _, ...invoke } = IpcInvoke
  for (const name of Object.keys(invoke)) {
    assert.equal(routes.split(`invoke::${constant(name)} =>`).length - 1, 1, 'Rust answers ' + name)
    assert.match(controls, new RegExp(`ask(<\\w+>)?\\('${name}'`), 'the page asks ' + name)
  }
  const { surroundings: __, press: ___, ...event } = IpcEvent
  for (const name of Object.keys(event)) {
    assert.equal(told.split('event::' + constant(name)).length - 1, 1, 'Rust tells ' + name)
    assert.equal(controls.split(`heard(IpcEvent.${name})`).length - 1, 1, 'the page hears ' + name)
  }
})
test('Rust has two commands, which check their sender first, and only the panel may call them', () => {
  const sources = readdirSync(new URL('../src-tauri/src/', import.meta.url), { recursive: true })
  const all = sources
    .filter(file => file.endsWith('.rs'))
    .map(file => read('src-tauri/src/' + file.replace(/\\/g, '/')))
  assert.equal(all.join('').match(/#\[tauri::command/g).length, 2)
  for (const command of ['page', 'sources'])
    assert.match(
      asked,
      new RegExp(
        String.raw`#\[tauri::command\]\s*pub (async )?fn ${command}\([^)]*\)[^{]*\{\s*` +
          String.raw`if !window\.url\(\)\.is_ok_and\(\|url\| trusted\(window\.label\(\), &url\)\)`
      )
    )
  const { windows, permissions } = JSON.parse(read('src-tauri/capabilities/page.json'))
  assert.deepEqual(windows, ['main'])
  assert.deepEqual(permissions, ['allow-page', 'allow-sources', 'core:event:allow-listen', 'core:event:allow-unlisten'])
})

test('the lint rule stops Tauri in the page and in the rules, and only there', async () => {
  const eslint = new ESLint({ cwd: new URL('..', import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, '') })
  const faults = async (filePath, code) =>
    (await eslint.lintText(code, { filePath }))[0].messages.filter(({ ruleId }) => ruleId.startsWith('no-restricted'))
      .length
  const ways = [
    "import { invoke } from '@tauri-apps/api/core'\ninvoke('page')\n",
    "void import('@tauri-apps/api/core')\n",
    "import { ask } from '../../tauri/rust'\nvoid ask('rest', null)\n",
    "void window.__TAURI__.core.invoke('page')\n",
    "void globalThis['__TAURI_INTERNALS__']\n"
  ]
  for (const file of ['src/renderer/src/App.tsx', 'src/renderer/src/ui/Week.tsx', 'src/shared/now.ts'])
    for (const code of ways) assert.equal(await faults(file, code), 1, file + ': ' + code)
  for (const code of ways) assert.equal(await faults('src/tauri/shell.ts', code), 0, code)
  assert.equal(
    await faults('src/renderer/src/App.tsx', "import { nowText } from '../../shared/now'\nnowText(null!, 0)\n"),
    0
  )
})
