// The page of the app (ADR 0008): the bridge first, then the page itself. This folder is the only
// place that calls Tauri.
import { carryOverOnce } from './carry-over'
import { shellControls } from './shell'
import { sourceControls } from './sources'

window.focusControls = { ...shellControls(), ...sourceControls() }
void carryOverOnce().then(() => import('../renderer/src/main'))
