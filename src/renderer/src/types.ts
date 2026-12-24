import type { FocusControls } from '../../shared/bridge'

declare global {
  interface Window {
    /** From the preload script; missing in a plain browser and in the windows the page opens. */
    focusControls?: FocusControls
  }
}
