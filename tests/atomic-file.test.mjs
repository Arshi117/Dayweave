import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'

// Providers use parameter properties, which Node's type stripping rejects; transpile them,
// and stand in for Electron safeStorage with a reversible transform.
registerHooks({
  load(url, context, next) {
    if (url.endsWith('.ts'))
      return {
        format: 'module',
        source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
          compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
        }).outputText,
        shortCircuit: true
      }
    return next(url, context)
  },
  resolve(specifier, context, next) {
    if (specifier === 'electron')
      return {
        url:
          'data:text/javascript,' +
          encodeURIComponent(`
    export const safeStorage = { isEncryptionAvailable: () => true,
      encryptString: text => Buffer.from(text).map(byte => byte ^ 90),
      decryptString: data => Buffer.from(data).map(byte => byte ^ 90).toString('utf8') };
    export const net = { fetch: () => { throw new Error('no network in tests') } };
  `),
        shortCircuit: true
      }
    return next(specifier, context)
  }
})
const { writeFileAtomic, writeFileAtomicSync } = await import('../src/main/atomic-file.ts')
const { encryptText, decryptText } = await import('../src/main/secure-store.ts')
const { CalendarSubscription } = await import('../src/main/calendar-subscription.ts')
const { CalendarFileSource } = await import('../src/main/calendar-file.ts')

async function profile(run) {
  const directory = await mkdtemp(join(tmpdir(), 'dayweave-atomic-'))
  try {
    await run(directory)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

test('atomic writes replace the whole file and leave no temporary file behind', () =>
  profile(async directory => {
    const file = join(directory, 'state.json')
    await writeFileAtomic(file, '{"a":1}')
    writeFileAtomicSync(file, '{"b":2}')
    assert.equal(await readFile(file, 'utf8'), '{"b":2}')
    assert.deepEqual(await readdir(directory), ['state.json'])
  }))

test('a write that cannot reach its temporary file leaves the previous file intact', () =>
  profile(async directory => {
    const file = join(directory, 'state.json')
    await writeFile(file, 'previous')
    await mkdir(file + '.tmp') // Writing the temporary file now fails, like a full disk would.
    await assert.rejects(writeFileAtomic(file, 'next'))
    assert.throws(() => writeFileAtomicSync(file, 'next'))
    assert.equal(await readFile(file, 'utf8'), 'previous')
  }))

test('encrypted text round-trips through base64 without leaving plain text', () => {
  const stored = encryptText('https://calendar.example/private-secret/basic.ics')
  assert.ok(!stored.includes('private-secret'))
  assert.equal(decryptText(stored), 'https://calendar.example/private-secret/basic.ics')
})

// ADR 0002: clearing a source is a main-process write and must go through *.tmp + rename.
test('removing a subscription or an imported file clears storage through the atomic path', () =>
  profile(async directory => {
    const id = 'link-00000000-0000-4000-8000-000000000001'
    const feed = new CalendarSubscription(directory, () => {}, 'ical', id)
    const imported = new CalendarFileSource(directory, () => {}, 'link-00000000-0000-4000-8000-000000000002')
    for (const name of [id + '.json', id + '.json.source.json', 'link-00000000-0000-4000-8000-000000000002.json']) {
      await writeFile(join(directory, name), 'previous')
      await mkdir(join(directory, name + '.tmp'))
    }
    await assert.rejects(feed.remove())
    await assert.rejects(imported.remove())
    feed.stop()
    assert.equal(
      await readFile(join(directory, id + '.json'), 'utf8'),
      'previous',
      'a direct write would have replaced the file in place'
    )
    assert.equal(await readFile(join(directory, 'link-00000000-0000-4000-8000-000000000002.json'), 'utf8'), 'previous')
  }))
