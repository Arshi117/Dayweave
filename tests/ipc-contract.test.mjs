import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { IpcEvent, IpcInvoke, IpcSend } from '../src/shared/ipc.ts'

// Main and preload are rebuilt separately; a channel used on one side only
// fails silently at runtime. This gate keeps both sides on the shared contract.
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const main = read('src/main/focus-window.ts')
const preload = read('src/preload/index.ts')

test('channel names are unique within each direction', () => {
  for (const group of [IpcSend, IpcInvoke, IpcEvent]) {
    const values = Object.values(group)
    assert.equal(new Set(values).size, values.length)
    for (const value of values) assert.match(value, /^focus:[a-z-]+$/)
  }
})

test('main and preload use contract constants instead of raw channel strings', () => {
  for (const [name, source] of [['focus-window.ts', main], ['preload/index.ts', preload]]) {
    assert.deepEqual(source.match(/['"`]focus:[a-z-]+['"`]/g) ?? [], [], name + ' must reference src/shared/ipc.ts')
  }
})

test('every renderer request has exactly one main-process registration and a preload caller', () => {
  for (const key of Object.keys(IpcInvoke)) {
    assert.equal(main.split('handle(IpcInvoke.' + key + ',').length - 1, 1, 'main handles IpcInvoke.' + key)
    assert.ok(preload.includes('ipcRenderer.invoke(IpcInvoke.' + key), 'preload invokes IpcInvoke.' + key)
  }
  for (const key of Object.keys(IpcSend)) {
    assert.equal(main.split('listen(IpcSend.' + key + ',').length - 1, 1, 'main listens to IpcSend.' + key)
    assert.ok(preload.includes('ipcRenderer.send(IpcSend.' + key), 'preload sends IpcSend.' + key)
  }
})

test('every push event is emitted by main and subscribed by preload', () => {
  for (const key of Object.keys(IpcEvent)) {
    assert.ok(main.includes('webContents.send(IpcEvent.' + key), 'main emits IpcEvent.' + key)
    assert.ok(preload.includes('subscribe(IpcEvent.' + key), 'preload subscribes IpcEvent.' + key)
  }
})

test('main never registers raw ipcMain listeners outside the guarded helpers', () => {
  assert.equal(main.match(/ipcMain\.(handle|on)\(/g)?.length, 2, 'only handle() and listen() call ipcMain directly')
})
