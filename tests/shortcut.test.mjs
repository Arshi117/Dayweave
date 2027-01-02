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
    metaKey: held.includes('Win'),
    keyCode
  }
}
test('the keys that are pressed are written as Rust reads them', () => {
  for (const [text, key] of Object.entries(good)) assert.deepEqual(recorded(press(text, key)), { keys: text })
})
test('every key can be recorded, alone or with others, and each has a name of its own', () => {
  const names = new Set()
  for (let key = 8; key < 255; key++) {
    const read = recorded(press('', key))
    if ('wait' in read) continue
    assert.ok(!bad.includes(read.keys) && !names.has(read.keys), read.keys)
    names.add(read.keys)
  }
  assert.equal(names.size, 255 - 8 - 12)
})
test('Ctrl and its like alone wait for a key, and so does what is no key', () => {
  for (const key of [16, 17, 18, 91, 0, 229, 255])
    assert.deepEqual(recorded(press('Ctrl+Alt+Shift', key)), { wait: true })
  assert.deepEqual(heldKeys(press('Win+Shift+Ctrl', 17)), ['Ctrl', 'Shift', 'Win'])
})
