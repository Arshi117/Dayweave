import type { TaskbarPart } from '../shared/taskbar-text'

// A process of its own (ADR 0007 A-14): asks Windows where the taskbar's parts are, about
// three times a second, and posts the list. A look takes up to 50 ms, too long for the main
// process. Only the two properties below are asked for. The names hold window titles and are
// never read.
const UIA_BoundingRectangle = 30001
const UIA_ClassName = 30012
const EVERY_MS = 300

type Pointer = unknown

function open() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- this process exists only on Windows
  const koffi = require('koffi') as typeof import('koffi')
  const ole = koffi.load('ole32.dll'),
    user32 = koffi.load('user32.dll')
  koffi.struct('UiaRect', { left: 'long', top: 'long', right: 'long', bottom: 'long' })
  const initialize = ole.func('int __stdcall CoInitializeEx(void *, uint32_t)'),
    create = ole.func('int __stdcall CoCreateInstance(uint8_t *, void *, uint32_t, uint8_t *, _Out_ void **)'),
    find = user32.func('void * __stdcall FindWindowW(str16, str16)'),
    freeString = koffi.load('oleaut32.dll').func('void __stdcall SysFreeString(void *)')
  // The methods of the COM interfaces that are used, by their place in the table.
  const get = koffi.proto('int __stdcall UiaGet(void *, _Out_ void **)'),
    fromHandle = koffi.proto('int __stdcall UiaFromHandle(void *, void *, _Out_ void **)'),
    set = koffi.proto('int __stdcall UiaSet(void *, int)'),
    findAll = koffi.proto('int __stdcall UiaFindAll(void *, int, void *, void *, _Out_ void **)'),
    length = koffi.proto('int __stdcall UiaLength(void *, _Out_ int *)'),
    item = koffi.proto('int __stdcall UiaItem(void *, int, _Out_ void **)'),
    rectangle = koffi.proto('int __stdcall UiaRectangle(void *, _Out_ UiaRect *)'),
    release = koffi.proto('uint32_t __stdcall UiaRelease(void *)')
  const call = (object: Pointer, place: number, proto: Pointer, ...args: unknown[]): number =>
    koffi.call(
      koffi.decode(koffi.decode(object as never, 'void *'), place * 8, 'void *'),
      proto as never,
      object,
      ...args
    ) as number
  const must = (result: number, what: string) => {
    if (result < 0) throw new Error(`${what} 0x${(result >>> 0).toString(16)}`)
  }
  const free = (object: Pointer) => object && call(object, 2, release)
  const guid = (text: string) => {
    const b = Buffer.from(text.replaceAll('-', ''), 'hex')
    return Buffer.from([b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6], ...b.subarray(8)])
  }

  initialize(null, 0)
  const out: [Pointer] = [null]
  const cuiAutomation = guid('ff48dba4-60ef-4201-aa87-54103eef594e'),
    iuiAutomation = guid('30cbe57d-d9d0-452a-ab13-7ac5ac4825ee')
  must(create(cuiAutomation, null, 1, iuiAutomation, out) as number, 'create')
  const automation = out[0]
  must(call(automation, 20, get, out), 'cache request')
  const cache = out[0]
  must(call(cache, 3, set, UIA_BoundingRectangle), 'ask for the rectangle')
  must(call(cache, 3, set, UIA_ClassName), 'ask for the class name')
  // Answers only: no live links back into Explorer.
  must(call(cache, 11, set, 0), 'element mode')
  must(call(automation, 21, get, out), 'condition')
  const all = out[0]

  return (): TaskbarPart[] | null => {
    const taskbar = find('Shell_TrayWnd', null)
    if (!taskbar) return null
    const found: [Pointer] = [null]
    must(call(automation, 6, fromHandle, taskbar, found), 'from handle')
    const root = found[0]
    let list: Pointer = null
    try {
      must(call(root, 8, findAll, 4, all, cache, found), 'find all')
      list = found[0]
      const count: [number] = [0]
      must(call(list, 3, length, count), 'length')
      const parts: TaskbarPart[] = []
      for (let index = 0; index < count[0]; index++) {
        must(call(list, 4, item, index, found), 'item')
        const element = found[0],
          box = { left: 0, top: 0, right: 0, bottom: 0 },
          text: [Pointer] = [null]
        call(element, 75, rectangle, box)
        call(element, 62, get, text)
        const kind = text[0] ? (koffi.decode(text[0] as never, 'char16_t', -1) as string) : ''
        if (text[0]) freeString(text[0])
        free(element)
        if (/Button/.test(kind) && box.right > box.left)
          parts.push({ kind, x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top })
      }
      return parts
    } finally {
      free(list)
      free(root)
    }
  }
}

const read = open()
const look = () => {
  let parts: TaskbarPart[] | null = null
  try {
    parts = read()
  } catch {
    // Explorer is busy or gone: say so with null.
  }
  process.parentPort.postMessage(parts)
  setTimeout(look, EVERY_MS)
}
look()
