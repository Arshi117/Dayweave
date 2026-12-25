// The page of the Tauri app (ADR 0008): the bridge first, then the same page as in Electron.
// What `src/preload/index.ts` is there, this folder is here: the only place that calls Tauri.
import { madeUpSources } from '../renderer/src/made-up'
import { shellControls } from './shell'

window.focusControls = { ...shellControls(), ...madeUpSources() }
void import('../renderer/src/main')
