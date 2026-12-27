import { readFileSync, writeFileSync } from 'node:fs'

// Calendars the page writes and Rust reads. Each side tests its half against the same file; after an
// intended change, `DAYWEAVE_WRITE_GOLDEN=1 npm test` writes it anew, and the Rust tests judge it.
const file = new URL('../src-tauri/tests/golden/timetable.json', import.meta.url)
export function golden(name, text) {
  if (process.env.DAYWEAVE_WRITE_GOLDEN) {
    let all = {}
    try {
      all = JSON.parse(readFileSync(file, 'utf8'))
    } catch {}
    writeFileSync(file, JSON.stringify({ ...all, [name]: text }, null, 1) + '\n')
  }
  return JSON.parse(readFileSync(file, 'utf8'))[name]
}
