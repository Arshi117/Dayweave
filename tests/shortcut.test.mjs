import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { heldKeys, recorded } from '../src/shared/shortcut.ts'

// Rust reads the same file (src-tauri/src/shell/shortcut.rs), so both take the same shortcuts.
const { good, bad } = JSON.parse(readFileSync(new URL('../src-tauri/tests/golden/shortcuts.json', import.meta.url)))
const press = (text, keyCode) => {
  const held = text.split('+')
  return {
    ctrlKey: held.includes('Ctrl'),
    altKey: held.includes('Alt'),
    shiftKey: held.includes('Shift'),
    metaKey: false,
    keyCode
  }
}
test('the keys that are pressed are written as Rust reads them', () => {
  for (const [text, key] of Object.entries(good)) assert.deepEqual(recorded(press(text, key)), { keys: text })
})
test('whatever is recorded is in the form of the good ones', () => {
  for (let key = 0; key < 256; key++) {
    const read = recorded(press('Ctrl+Alt', key))
    if ('keys' in read) assert.ok(!bad.includes(read.keys), read.keys)
  }
})
test('Ctrl and its like alone wait for a key', () => {
  for (const key of [16, 17, 18]) assert.deepEqual(recorded(press('Ctrl+Alt+Shift', key)), { wait: true })
  assert.deepEqual(heldKeys(press('Shift+Ctrl', 17)), ['Ctrl', 'Shift'])
})
test('one is enough, but not what typing or every program needs', () => {
  for (const [text, key, wrong] of [
    ['Shift', 65, 'bare'],
    ['', 70, 'bare'],
    ['', 32, 'bare'],
    ['Ctrl', 67, 'everyday'],
    ['Alt', 115, 'everyday']
  ])
    assert.deepEqual(recorded(press(text, key)), { wrong })
})
test('keys that belong to Windows or to nobody are refused', () => {
  // F12, Delete, Tab, Enter, Backspace, a key that types Chinese.
  for (const key of [123, 46, 9, 13, 8, 229]) assert.deepEqual(recorded(press('Ctrl+Alt', key)), { wrong: 'key' })
  assert.deepEqual(recorded({ ...press('Ctrl+Alt', 70), metaKey: true }), { wrong: 'key' })
})
