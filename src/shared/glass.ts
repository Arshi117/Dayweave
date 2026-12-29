// The two sliders of 外观: 透明度 and 颜色浓淡 (P-14). Both go from 0 to 100; 50 is the look the
// app has without them. How much of the glass the page covers, and how dark the texts and marks on
// it become so that they stay readable, is in app.css (`.tuned`); the colours behind the glass are
// Rust's.

export const GLASS_KEY = 'dayweave.glass.v1'
export interface Glass {
  /** 透明度. */
  clear: number
  /** 颜色浓淡. */
  tone: number
}
export const AS_MADE: Glass = { clear: 50, tone: 50 }

const level = (value: unknown, or: number) =>
  typeof value === 'number' && value >= 0 && value <= 100 ? Math.round(value) : or
export function readGlass(value: unknown): Glass {
  const { clear, tone } = (value && typeof value === 'object' ? value : {}) as Partial<Glass>
  return { clear: level(clear, AS_MADE.clear), tone: level(tone, AS_MADE.tone) }
}
export const isTuned = ({ clear, tone }: Glass) => clear !== AS_MADE.clear || tone !== AS_MADE.tone

/** How strong the colours behind the glass are: grey at 0, 1.6 as made, 3 at the most. */
export const saturation = (tone: number) =>
  1.6 * Math.min(1, (2 * tone) / 100) + 1.4 * Math.max(0, (2 * tone) / 100 - 1)
