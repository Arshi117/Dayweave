// Freeze the DW-013 sketch into self-contained static HTML for html_to_figma.
// Usage: npx electron scripts/snapshot-sketch-for-figma.cjs <out.html> <theme> <url>
// (url last: see capture-ui-preview.cjs). Output is static HTML with inlined icons
// and images, posted to Figma via the MCP html_to_figma tool (DW-013).
const { app, BrowserWindow } = require('electron')
const { writeFileSync, mkdtempSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const [out, theme, url] = process.argv.slice(2)
app.commandLine.appendSwitch('user-data-dir', mkdtempSync(join(tmpdir(), 'dw-snap-')))
app.on('window-all-closed', () => {})
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      width: 1360,
      height: 1000,
      show: true,
      opacity: 0,
      focusable: false,
      skipTaskbar: true
    })
    await win.loadURL(url + '?demo=' + theme)
    await new Promise(r => setTimeout(r, 1500))
    const html = await win.webContents.executeJavaScript(
      `(async () => {
    // Close the popover's transition and other motion so the frozen state is final.
    document.querySelectorAll('*').forEach(el => { el.style.transition = 'none'; el.style.animation = 'none' })
    // Flip card: show front and back side by side, flat (Figma has no 3D flip).
    const flip = document.getElementById('flip')
    const front = flip.cloneNode(true); front.classList.remove('is-open'); front.removeAttribute('id')
    flip.parentNode.insertBefore(front, flip)
    const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;gap:28px;justify-content:center;align-items:flex-start'
    flip.parentNode.insertBefore(wrap, front); wrap.append(front, flip)
    const card = flip.querySelector('.card'); card.style.transform = 'none'
    flip.querySelector('.front').style.display = 'none'
    flip.querySelector('.back').style.transform = 'none'
    front.querySelector('.back').style.display = 'none'
    const fr = front.querySelector('.ring'); fr.remove() // re-measure ring for the closed card
    const ring = flip.querySelector('.ring').cloneNode(true)
    ring.querySelectorAll('rect').forEach(r => { r.setAttribute('height', 56) })
    front.prepend(ring)
    // Inline <use> references; converters rarely resolve sprite symbols.
    document.querySelectorAll('use').forEach(use => {
      const id = (use.getAttribute('href') || '').slice(1), symbol = document.getElementById(id), svg = use.closest('svg')
      if (!symbol || !svg) return
      svg.setAttribute('viewBox', symbol.getAttribute('viewBox')); svg.innerHTML = symbol.innerHTML
    })
    document.querySelector('svg[width="0"]')?.remove()
    // Bake computed SVG stroke/fill so they survive outside the stylesheet.
    document.querySelectorAll('svg.i, svg.i *').forEach(el => { const cs = getComputedStyle(el); el.setAttribute('stroke', cs.stroke); el.setAttribute('fill', cs.fill); el.setAttribute('stroke-width', cs.strokeWidth) })
    document.querySelectorAll('.ring rect').forEach(el => { const cs = getComputedStyle(el); el.setAttribute('stroke', cs.stroke); el.setAttribute('stroke-width', cs.strokeWidth); el.setAttribute('fill', 'none'); el.setAttribute('stroke-dasharray', cs.strokeDasharray); el.setAttribute('stroke-dashoffset', cs.strokeDashoffset); el.setAttribute('opacity', cs.opacity) })
    // Inline images.
    for (const img of document.images) {
      const blob = await (await fetch(img.src)).blob()
      img.src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob) })
    }
    document.querySelectorAll('script').forEach(s => s.remove())
    document.querySelector('.top')?.remove()
    document.querySelectorAll('.controls').forEach(c => c.remove())
    return '<!doctype html>\\n' + document.documentElement.outerHTML
  })()`,
      true
    )
    writeFileSync(out, html)
    console.log('written', out, html.length)
    app.exit(0)
  })
  .catch(e => {
    console.error(e)
    app.exit(1)
  })
