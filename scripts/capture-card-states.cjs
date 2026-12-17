// Capture the strip card states for DW-004 (S1) evidence: card face with the
// edge light, flip to the back face, back face, completion check, in three appearances.
// Usage: start `npm run preview:ui` (port 5174), then
//   npx electron scripts/capture-card-states.cjs <output-folder>
// It seeds a local session that is running now into the preview origin's storage.
const { app, BrowserWindow } = require('electron')
const { mkdirSync, mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const out = resolve(process.argv[2])
app.commandLine.appendSwitch('user-data-dir', mkdtempSync(join(tmpdir(), 'dw-card-')))
app.on('window-all-closed', () => {})
const pause = ms => new Promise(r => setTimeout(r, ms))
app
  .whenReady()
  .then(async () => {
    mkdirSync(out, { recursive: true })
    for (const look of ['paper', 'graphite', 'silver']) {
      const win = new BrowserWindow({
        width: 900,
        height: 700,
        show: true,
        opacity: 0,
        focusable: false,
        skipTaskbar: true,
        webPreferences: { backgroundThrottling: false }
      })
      win.setIgnoreMouseEvents(true)
      const base = 'http://127.0.0.1:5174/?preview=1'
      await win.loadURL(base)
      const run = c => win.webContents.executeJavaScript(c, true)
      await run(`(() => {
      const pad = n => String(n).padStart(2, '0'), d = new Date(), t = m => { const x = new Date(Date.now() + m * 60000); return pad(x.getHours()) + ':' + pad(x.getMinutes()) }
      const date = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
      localStorage.setItem('dayweave.entries.v1', JSON.stringify([{ id: 'demo', title: '课程复习', kind: 'block', date, startTime: t(-40), endTime: t(20) }, { id: 'demo2', title: '小组讨论', kind: 'block', date, startTime: t(30), endTime: t(60) }]))
      localStorage.removeItem('dayweave.focus.completed.v1'); localStorage.removeItem('dayweave.focus.session.v1')
      localStorage.setItem('dayweave.appearance.v1', JSON.stringify(${JSON.stringify(look)}))
      localStorage.setItem('dayweave.hints.seen.v1', JSON.stringify({ move: true, pull: true, completion: true, split: true }))
    })()`)
      await win.loadURL(base)
      await pause(1500)
      const shot = async (name, sel) => {
        const r = await run(
          `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.max(0, Math.floor(r.x) - 14), y: Math.max(0, Math.floor(r.y) - 14), width: Math.ceil(r.width) + 28, height: Math.ceil(r.height) + 28 } })()`
        )
        writeFileSync(join(out, look + '-' + name + '.png'), (await win.webContents.capturePage(r)).toPNG())
        console.log('saved', look, name)
      }
      if (await run(`Boolean(document.querySelector('.focus-details'))`)) {
        await run(`document.querySelector('[aria-label="收起面板"]').click()`)
        await pause(900)
      }
      await shot('1-card-progress', '.focus-strip')
      await run(`document.querySelector('.focus-pill').click()`)
      await pause(120)
      await shot('2-flipping', '.focus-sidebar')
      await pause(700)
      await shot('3-back', '.focus-sidebar')
      await run(
        `Array.from(document.querySelectorAll('.focus-actions button')).find(b => b.textContent.includes('完成')).click()`
      )
      await pause(520)
      await shot('4-done-flash', '.focus-strip')
      win.destroy()
    }
    app.exit(0)
  })
  .catch(e => {
    console.error(e)
    app.exit(1)
  })
