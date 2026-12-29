#!/usr/bin/env node
// Installs, starts, updates and removes Dayweave for real, on a Windows that may be thrown away
// afterwards (a runner of GitHub, a virtual machine). It refuses where Dayweave was used before.
// Usage: node scripts/check-installer.mjs --throwaway <new installer> [installer of 0.1.2] [folder for pictures]
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [sure, installer, oldInstaller, pictures] = process.argv.slice(2)
if (sure !== '--throwaway' || !installer) throw Error('See the usage at the head of this file.')
const { APPDATA, LOCALAPPDATA } = process.env
const DATA = [join(APPDATA, 'dayweave.windows'), join(LOCALAPPDATA, 'dayweave.windows')]
const OLD_DATA = join(APPDATA, 'dayweave-desktop')
const OLD_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\82620c79-d50e-5907-816d-d7406b18dcdf'
const NEW_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Dayweave'

const pause = ms => new Promise(done => setTimeout(done, ms))
const powershell = command =>
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8' }).trim()
function registry(key, name) {
  const { stdout } = spawnSync('reg.exe', ['query', key, '/v', name], { encoding: 'utf8' })
  return /REG_\w+\s+(.*)/
    .exec(stdout ?? '')?.[1]
    .trim()
    .replace(/^"|"$/g, '')
}
let bad = 0
function check(what, good, more = '') {
  if (!good) bad++
  console.log((good ? 'PASS ' : 'FAIL ') + what + (good || more === '' ? '' : ': ' + more))
}
const run = (file, args) => spawnSync(file, args, { timeout: 180_000, windowsVerbatimArguments: true }).status
const program = () => join(registry(NEW_KEY, 'InstallLocation') ?? 'nowhere', 'dayweave.exe')
const shortcuts = () =>
  JSON.parse(
    powershell(`$shell = New-Object -ComObject WScript.Shell
      $all = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) |
        ForEach-Object { Get-ChildItem $_ -Recurse -Filter 'Dayweave*.lnk' } |
        ForEach-Object { @{ file = $_.FullName; target = $shell.CreateShortcut($_.FullName).TargetPath } }
      ConvertTo-Json -Compress @($all)`)
  )
const running = path =>
  Number(powershell(`@(Get-Process | Where-Object { $_.Path -eq '${path.replace(/'/g, "''")}' }).Count`))
const stop = async path => {
  powershell(`Get-Process | Where-Object { $_.Path -eq '${path.replace(/'/g, "''")}' } | Stop-Process -Force`)
  await pause(3000)
}
function picture(name) {
  if (!pictures) return
  mkdirSync(pictures, { recursive: true })
  powershell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $all = [Windows.Forms.SystemInformation]::VirtualScreen
    $picture = New-Object Drawing.Bitmap $all.Width, $all.Height
    [Drawing.Graphics]::FromImage($picture).CopyFromScreen($all.Location, [Drawing.Point]::Empty, $all.Size)
    $picture.Save('${join(pictures, name + '.png').replace(/'/g, "''")}')`)
}
/** Runs code in a page of the app, through its engine's debugging port. */
async function inPage(port, start, code) {
  for (let tries = 0; tries < 100; tries++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = pages.find(({ type, url }) => type === 'page' && url.startsWith(start))
      if (page) {
        const socket = new WebSocket(page.webSocketDebuggerUrl)
        await new Promise((good, wrong) => ((socket.onopen = good), (socket.onerror = wrong)))
        const answer = new Promise(done => (socket.onmessage = ({ data }) => done(JSON.parse(data))))
        const params = { expression: code, awaitPromise: true, returnByValue: true }
        socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }))
        const { result } = await answer
        socket.close()
        if (!result.exceptionDetails && result.result.value !== undefined) return result.result.value
      }
    } catch {}
    await pause(300)
  }
  return null
}
/** Started as a user does, by the shortcut in the Start menu. */
async function start(what) {
  const link = shortcuts().find(({ file }) => file.includes('Start Menu'))
  check(what + ': the Start menu leads to it', link?.target.toLowerCase() === program().toLowerCase(), link?.target)
  if (!link) return
  spawn('cmd.exe', ['/c', 'start', '""', `"${link.file}"`], { windowsVerbatimArguments: true })
  const panel = await inPage(9333, 'http://tauri.localhost/', `document.querySelector('.panel')?.innerText`)
  check(what + ': it starts and draws the panel', panel, 'no panel')
  check(what + ': one copy runs', running(program()) >= 1)
}
const install = () => run(installer, ['/S'])
function installed(what) {
  const folder = dirname(program())
  check(
    what + ': the app and its notices are there',
    existsSync(program()) && existsSync(join(folder, 'THIRD_PARTY_NOTICES.md'))
  )
  console.log(
    '     ' +
      (existsSync(folder) ? readdirSync(folder).join(', ') : 'nothing') +
      ' · version ' +
      registry(NEW_KEY, 'DisplayVersion')
  )
}

const before = [...DATA, OLD_DATA].filter(existsSync)
if (before.length || registry(OLD_KEY, 'UninstallString') || registry(NEW_KEY, 'UninstallString'))
  throw Error('Dayweave was used here; this check would destroy it.')
console.log(powershell(`(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version`))

// Opens the page to this check. The engine does not take it from the environment of a program that
// runs as administrator, as everything does on GitHub's runners.
const POLICY = 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments'
const port = ['/v', 'dayweave.exe', '/t', 'REG_SZ', '/d', '--remote-debugging-port=9333', '/f']
execFileSync('reg.exe', ['add', POLICY, ...port], { stdio: 'ignore' })

// ---- a computer that never had it ----
check('new: the installer ends well', install() === 0)
installed('new')
await start('new')
await pause(4000)
picture('1-new')
check('new: the log says it started', readFileSync(join(DATA[0], 'logs/main.log'), 'utf8').includes('app.start'))
const EVENT = { id: 'check', title: '安装检查', date: '2026-12-28', startTime: '09:00', endTime: '10:00' }
const put = `localStorage.setItem('dayweave.entries.v1', ${JSON.stringify(JSON.stringify([EVENT]))}), 1`
const get = `localStorage.getItem('dayweave.entries.v1') ?? 'nothing'`
await inPage(9333, 'http://tauri.localhost/', put)
// 开机时启动, through the page's own message; the line must outlive an update and go with the app.
const RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const boot = value =>
  inPage(
    9333,
    'http://tauri.localhost/',
    `window.__TAURI__.core.invoke('page', { channel: 'shell:startup', value: ${value} }).then(JSON.stringify)`
  )
check('new: it does not start at sign-in by itself', !registry(RUN, 'Dayweave'))
const booted = await boot(true)
const { on, blocked } = JSON.parse(booted ?? '{}')
check('new: 开机时启动 goes on', on === true && blocked === false, booted)
const line = registry(RUN, 'Dayweave')
check('new: and Windows would start this one', line?.toLowerCase() === program().toLowerCase(), line)
await pause(7000)
check('again: installs over itself while it runs', install() === 0)
await stop(program())
await start('again')
const kept = await inPage(9333, 'http://tauri.localhost/', get)
check('again: what was added is still there', kept?.includes('安装检查'), kept)
check('again: it still starts at sign-in', registry(RUN, 'Dayweave') === line)
// As the app starts it for an update of its own (src-tauri/src/updates/).
check('update of its own: installs', run(installer, ['/S', '/UPDATE']) === 0)
check('update of its own: it still starts at sign-in', registry(RUN, 'Dayweave') === line)
installed('update of its own')
await stop(program())
const folder = dirname(program())
check('removed: the uninstaller ends well', run(join(folder, 'uninstall.exe'), ['/S']) === 0)
await pause(5000)
check('removed: the program is gone', !existsSync(join(folder, 'dayweave.exe')))
check('removed: nothing is left to start at sign-in', !registry(RUN, 'Dayweave'))
check('removed: so are its shortcuts', shortcuts().length === 0, JSON.stringify(shortcuts()))
check('removed: what the user made stays', existsSync(DATA[0]) && existsSync(DATA[1]))

// ---- a computer with 0.1.2 ----
if (oldInstaller) {
  for (const one of DATA) rmSync(one, { recursive: true, force: true })
  check('old: 0.1.2 installs', run(oldInstaller, ['/S']) === 0)
  const old = join(dirname(registry(OLD_KEY, 'UninstallString').split('" /')[0]), 'Dayweave.exe')
  const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env
  spawn(old, ['--remote-debugging-port=9334'], { env, detached: true, stdio: 'ignore' }).unref()
  check('old: an event is added in it', (await inPage(9334, 'file://', put)) === 1)
  await pause(10_000)
  picture('2-old')

  const strange = join(dirname(old), 'homework.txt')
  writeFileSync(strange, 'x')
  check('old: with a strange file in its folder the installer stops', install() === 2)
  check('old: and nothing was touched', existsSync(strange) && existsSync(old) && !registry(NEW_KEY, 'UninstallString'))
  rmSync(strange)

  check('update: installs while 0.1.2 runs', install() === 0)
  installed('update')
  check('update: 0.1.2 is gone', !existsSync(old) && !registry(OLD_KEY, 'UninstallString'))
  check('update: its data stays', existsSync(join(OLD_DATA, 'Local Storage')))
  await start('update')
  const carried = await inPage(9333, 'http://tauri.localhost/', get)
  check('update: the event came along', carried?.includes('安装检查'), carried)
  // Fixed words and numbers only (src-tauri/src/log.rs).
  console.log(readFileSync(join(DATA[0], 'logs/main.log'), 'utf8').trim())
  await pause(4000)
  picture('3-update')
  await stop(program())
}
console.log(bad ? bad + ' FAILED' : 'ALL PASS')
process.exit(bad ? 1 : 0)
