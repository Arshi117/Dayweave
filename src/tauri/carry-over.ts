import { CARRIED_KEY, carryOver } from '../shared/carry-over'
import { fromStripSettings, readPanelSettings, writePanelSettings } from '../shared/panel-place'
import { ask } from './rust'

/** Once, before the page starts: what the user made in the Electron app. The page starts anyway. */
export async function carryOverOnce() {
  try {
    if (localStorage.getItem(CARRIED_KEY) !== null) return
    const old = await ask('old', null)
    // No mark without an old app: it may only be out of reach today.
    if (!old) return
    const { values, panel, strip } = old
    if ((panel || strip) && !(await ask('start', null)).kept) {
      const settings = panel ? readPanelSettings(panel) : fromStripSettings(strip)
      // A place no screen can have is refused; the panel then stands in its own.
      await ask('keep', JSON.parse(writePanelSettings(settings))).catch(report)
    }
    for (const [key, text] of carryOver(values, key => localStorage.getItem(key))) localStorage.setItem(key, text)
    // Last: if any of it failed, it is tried again at the next start.
    localStorage.setItem(CARRIED_KEY, JSON.stringify(Date.now()))
  } catch (error) {
    report(error)
  }
}
const report = (error: unknown) => console.error('carry-over', String(error))
