#!/usr/bin/env node
// Shows an update for real without publishing anything (docs/validation.md): builds "Dayweave Trial" twice,
// an older and a newer one, signs the newer with a test key and offers it on this computer only.
// It never touches the installed Dayweave: another name, another identifier, another folder.
//   node scripts/trial.mjs build <older> <newer>   writes both installers and the list into release/
//   node scripts/trial.mjs serve [folder]          offers what is there until it is stopped
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TRIAL } from './trial-config.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const release = join(root, 'release')
const [what, ...rest] = process.argv.slice(2)
function run(file, args) {
  const { status } = spawnSync(process.execPath, [join(root, file), ...args], { cwd: root, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}
const signer = args => run('node_modules/@tauri-apps/cli/tauri.js', ['signer', ...args])

if (what === 'build') {
  const [older, newer] = rest
  if (!older || !newer) throw Error('Name both versions, the older one first.')
  // A key for this alone: git-ignored, with a password that is no secret. Never the key of a release.
  if (!existsSync(TRIAL.key)) {
    mkdirSync(join(TRIAL.key, '..'), { recursive: true })
    signer(['generate', '--ci', '-p', TRIAL.password, '-w', TRIAL.key])
  }
  for (const version of [older, newer]) run('scripts/dist.mjs', ['--trial', version])
  const file = `Dayweave-Trial-Setup-${newer}-x64.exe`
  signer(['sign', '-f', TRIAL.key, '-p', TRIAL.password, '--app-version', newer, join(release, file)])
  const signature = readFileSync(join(release, file + '.sig'), 'utf8')
  const platforms = { 'windows-x86_64': { url: `${TRIAL.place}/${file}`, signature } }
  writeFileSync(join(release, 'trial-latest.json'), JSON.stringify({ version: newer, platforms }, null, 2))
} else if (what === 'serve') {
  const folder = resolve(rest[0] ?? release)
  createServer(({ url }, answer) => {
    const name = url === '/latest.json' ? 'trial-latest.json' : basename(url)
    const file = join(folder, name)
    const known =
      (name === 'trial-latest.json' || /^Dayweave-Trial-Setup-[\w.-]+-x64\.exe$/.test(name)) && existsSync(file)
    console.log(new Date().toTimeString().slice(0, 8), known ? 200 : 404, url)
    if (!known) return answer.writeHead(404).end()
    const body = readFileSync(file)
    answer.writeHead(200, { 'Content-Length': body.length })
    // Slowly, so that 正在下载 can be seen.
    const step = Math.ceil(body.length / 40)
    let at = 0
    const next = () =>
      at >= body.length ? answer.end() : (answer.write(body.subarray(at, (at += step))), setTimeout(next, 75))
    next()
  }).listen(Number(new URL(TRIAL.place).port), '127.0.0.1', () => console.log('Offers updates at ' + TRIAL.place))
} else throw Error('See the usage at the head of this file.')
