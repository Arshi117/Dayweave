import { renameSync, writeFileSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'

// Main-process files are written to `<file>.tmp` and renamed into place, so a
// crash or a failed write never leaves a truncated file (ADR 0002).
export async function writeFileAtomic(file: string, body: string): Promise<void> {
  await writeFile(file + '.tmp', body, 'utf8')
  await rename(file + '.tmp', file)
}

export function writeFileAtomicSync(file: string, body: string): void {
  writeFileSync(file + '.tmp', body, 'utf8')
  renameSync(file + '.tmp', file)
}
