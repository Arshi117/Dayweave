#!/usr/bin/env node
// Signs the finished installer, for the owner alone (docs/RELEASING.md): asks for the password of the key
// without showing it, checks the result against the public key in the app, and writes release/latest.json.
// Usage: npm run sign:win
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { list, sign } from './signature.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
const { version } = read('package.json')
const { pubkey: publicKey } = read('src-tauri/tauri.conf.json').plugins.updater
const key = join(homedir(), '.tauri', 'dayweave.key')
const name = `Dayweave-Setup-${version}-x64.exe`
const file = join(root, 'release', name)

function stop(why) {
  console.error(why)
  process.exit(1)
}
/** Typed, and not shown. */
function ask(question) {
  const { stdin, stdout } = process
  if (!stdin.isTTY) stop('Run it in a terminal: it asks for the password.')
  stdout.write(question)
  stdin.setRawMode(true).setEncoding('utf8').resume()
  return new Promise(done => {
    let typed = ''
    stdin.on('data', text => {
      for (const letter of text) {
        if (letter === '\u0003') stop('')
        else if (letter === '\r' || letter === '\n') {
          stdin.setRawMode(false).pause()
          stdout.write('\n')
          return done(typed)
        } else typed = letter === '\b' || letter === '\u007f' ? typed.slice(0, -1) : typed + letter
      }
    })
  })
}

if (!publicKey) stop('There is no public key in src-tauri/tauri.conf.json yet.')
if (!existsSync(file)) stop(`There is no release/${name}. Build it first: npm run dist:win`)
if (!existsSync(key)) stop('There is no key at ' + key)
rmSync(join(root, 'release/latest.json'), { force: true })
try {
  const signature = sign({ key, password: await ask('Password of the key: '), publicKey, file, version })
  const url = `https://github.com/Arshi117/Dayweave/releases/download/v${version}/${name}`
  writeFileSync(join(root, 'release/latest.json'), JSON.stringify(list({ version, url, signature }), null, 2) + '\n')
  console.log(`Signed and checked: release/${name}, release/latest.json`)
} catch (error) {
  stop(error.message)
}
