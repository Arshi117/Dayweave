#!/usr/bin/env node
// Shows an update for real without publishing anything (docs/validation.md): builds some versions of
// "Dayweave Trial", signs them with a test key and offers one of them on this computer only.
// It never touches the installed Dayweave: another name, another identifier, another folder.
//   node scripts/trial.mjs build <version> ...   writes the installers into release/
//   node scripts/trial.mjs serve <version>       offers that one until it is stopped
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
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

const installer = version => `Dayweave-Trial-Setup-${version}-x64.exe`

if (what === 'build') {
  if (!rest.length) throw Error('Name the versions.')
  // A key for this alone: git-ignored, with a password that is no secret. Never the key of a release.
  if (!existsSync(TRIAL.key)) {
    mkdirSync(join(TRIAL.key, '..'), { recursive: true })
    signer(['generate', '--ci', '-p', TRIAL.password, '-w', TRIAL.key])
  }
  for (const version of rest) {
    run('scripts/dist.mjs', ['--trial', version])
    const file = join(release, installer(version))
    signer(['sign', '-f', TRIAL.key, '-p', TRIAL.password, '--app-version', version, file])
  }
} else if (what === 'serve') {
  const [version] = rest
  const file = installer(version)
  const signature = readFileSync(join(release, file + '.sig'), 'utf8')
  const platforms = { 'windows-x86_64': { url: `${TRIAL.place}/${file}`, signature } }
  const list = Buffer.from(JSON.stringify({ version, platforms }))
  createServer(({ url }, answer) => {
    const body = url === '/latest.json' ? list : url === '/' + file ? readFileSync(join(release, file)) : null
    console.log(new Date().toTimeString().slice(0, 8), body ? 200 : 404, url)
    if (!body) return answer.writeHead(404).end()
    answer.writeHead(200, { 'Content-Length': body.length })
    // Slowly, so that 正在下载 can be seen.
    const step = Math.ceil(body.length / 40)
    let at = 0
    const next = () =>
      at >= body.length ? answer.end() : (answer.write(body.subarray(at, (at += step))), setTimeout(next, 75))
    next()
  }).listen(Number(new URL(TRIAL.place).port), '127.0.0.1', () => console.log('Offers updates at ' + TRIAL.place))
} else throw Error('See the usage at the head of this file.')
