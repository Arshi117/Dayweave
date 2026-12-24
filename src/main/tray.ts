import { app, Menu, nativeImage, nativeTheme, screen, Tray } from 'electron'
import { toBgra, trayPixels } from '../shared/tray-icon'
import type { Press, Status } from '../shared/view'

const mac = process.platform === 'darwin'
const NAME = process.env.DAYWEAVE_DEV === '1' ? 'Dayweave 开发版' : 'Dayweave'

/** The small clock by the system's clock. A press opens the panel; a right click has 退出 and nothing else (P-05). */
export class TrayIcon {
  private readonly tray: Tray
  private status: Status = { progress: null, planned: false, problem: false, tip: '', line: '', text: false }
  private drawn = ''
  constructor(press: (press: Press) => void) {
    this.tray = new Tray(this.image())
    this.tray.on('click', () => press('icon'))
    if (mac) this.tray.setIgnoreDoubleClickEvents(true)
    else this.tray.on('double-click', () => press('icon-twice'))
    this.tray.on('right-click', () => this.menu())
    this.show(this.status)
  }
  private image() {
    const { progress, planned, problem } = this.status
    // Windows draws 16 px icons at the display's scale; the Mac menu bar 18 px ones twice as fine.
    const scaleFactor = mac ? 2 : screen.getPrimaryDisplay().scaleFactor,
      size = mac ? 36 : Math.round(16 * scaleFactor)
    const pixels = trayPixels(
      { progress, planned, problem },
      size,
      nativeTheme.shouldUseDarkColorsForSystemIntegratedUI,
      mac
    )
    const image = nativeImage.createFromBitmap(Buffer.from(toBgra(pixels)), { width: size, height: size, scaleFactor })
    if (mac) image.setTemplateImage(true)
    return image
  }
  show(status: Status) {
    this.status = status
    this.draw()
    this.tray.setToolTip(status.tip && status.tip !== 'Dayweave' ? status.tip : NAME)
    if (mac) this.tray.setTitle(status.line ? ' ' + status.line : '', { fontType: 'monospacedDigit' })
  }
  /** Draws again only when something about the picture changed. */
  draw() {
    const { progress, planned, problem } = this.status
    const next = JSON.stringify([
      progress === null ? null : Math.round(progress),
      planned,
      problem,
      nativeTheme.shouldUseDarkColorsForSystemIntegratedUI,
      screen.getPrimaryDisplay().scaleFactor
    ])
    if (next === this.drawn) return
    this.drawn = next
    this.tray.setImage(this.image())
  }
  /** The system's own menu, at the icon or at a point of the screen. */
  menu(at?: { x: number; y: number }) {
    this.tray.popUpContextMenu(Menu.buildFromTemplate([{ label: '退出', click: () => app.quit() }]), at)
  }
  bounds() {
    return this.tray.getBounds()
  }
  destroy() {
    this.tray.destroy()
  }
}
