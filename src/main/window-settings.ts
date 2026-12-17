import { readFileSync } from 'node:fs'
import { writeFileAtomicSync } from './atomic-file'
import { log } from './logger'
import {
  defaultFocusWindowSettings,
  readFocusWindowSettings,
  serializeFocusWindowSettings,
  type FocusWindowSettings
} from '../shared/focus-window-settings'
import type { FocusAnchor } from '../shared/focus-window-layout'

export function loadWindowSettings(file: string): FocusWindowSettings {
  try {
    return readFocusWindowSettings(JSON.parse(readFileSync(file, 'utf8')), process.platform)
  } catch (error) {
    // A missing file is first use; anything else is a damaged file we replace on next save.
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') log.warn('focus-window.settings-unreadable', { error })
    return defaultFocusWindowSettings(process.platform)
  }
}

export function saveWindowSettings(file: string, anchor: FocusAnchor, settings: Omit<FocusWindowSettings, 'position'>) {
  try {
    writeFileAtomicSync(file, serializeFocusWindowSettings(anchor, settings))
  } catch (error) {
    log.warn('focus-window.settings-save-failed', { error }) /* Movement and resizing remain usable for this session. */
  }
}
