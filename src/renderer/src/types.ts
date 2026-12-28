import type { FocusControls } from '../../shared/bridge'

declare global {
  interface Window {
    /** From src/tauri/main.ts; missing in a plain browser and in the window the page opens. */
    focusControls?: FocusControls
  }
}
