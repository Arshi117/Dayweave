// The page of the Tauri app (ADR 0008): the bridge first, then the same page as in Electron.
// What `src/preload/index.ts` is there, this folder is here: the only place that calls Tauri.
import { carryOverOnce } from './carry-over'
import { shellControls } from './shell'
import { sourceControls } from './sources'

window.focusControls = { ...shellControls(), ...sourceControls() }
void carryOverOnce().then(() => import('../renderer/src/main'))
