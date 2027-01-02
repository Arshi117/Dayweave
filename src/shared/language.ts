import { ENGLISH } from './english'

// The words of the app (P-19). Chinese is written where it is used and is also the name of a
// sentence; src/shared/english.ts has the English for it. tests/language.test.mjs finds what is missing.
//
// Two ways, by who writes the sentence:
// - say`还有 ${n} 项` for what is drawn here and now;
// - heard(text) for a message that was made earlier or elsewhere: what went wrong, what Rust says.
//   It stays Chinese where it is kept and is translated where it is shown, so a change of the
//   language also changes what is on the screen already.

export const LANGUAGES = ['zh', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
export const LANGUAGE_KEY = 'dayweave.language.v1'
/** What was picked, else the language of Windows: Chinese, or English where it is not Chinese. */
export const readLanguage = (kept: unknown, system: string): Language =>
  LANGUAGES.find(language => language === kept) ?? (/^zh\b/i.test(system) ? 'zh' : 'en')

let now: Language = 'zh'
export const language = () => now
/** Before anything is drawn in it: `App` does this. */
export const setLanguage = (language: Language) => void (now = language)

const fill = (entry: (typeof ENGLISH)[string], values: string[]) => {
  if (typeof entry === 'function') return entry(...values)
  let at = 0
  return entry.replace(/\{\}/g, () => values[at++])
}
export function say(words: TemplateStringsArray, ...values: (string | number)[]): string {
  const entry = now === 'en' ? ENGLISH[words.join('{}')] : undefined,
    texts = values.map(String)
  return entry === undefined ? String.raw({ raw: words }, ...texts) : fill(entry, texts)
}

/** Sentences with something in them, those with the most words of their own first. */
const patterns = Object.entries(ENGLISH)
  .filter(([key]) => key.includes('{}'))
  .sort(([a], [b]) => b.length - a.length)
  .map(([key, entry]) => {
    const parts = key.split('{}').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return { form: new RegExp('^' + parts.join('(.+)') + '$'), entry }
  })
/** A message of the app's own, never something a person or a calendar wrote. */
export function heard(text: string): string {
  if (now === 'zh' || !text) return text
  const entry = Object.hasOwn(ENGLISH, text) ? ENGLISH[text] : undefined
  if (entry !== undefined) return fill(entry, [])
  for (const { form, entry } of patterns) {
    const match = form.exec(text)
    if (match) return fill(entry, match.slice(1))
  }
  // One calendar or list of an account: `<its name>：<what went wrong>`. A name can have a colon too.
  for (let at = text.lastIndexOf('：'); at > 0; at = text.lastIndexOf('：', at - 1)) {
    const why = heard(text.slice(at + 1))
    if (why !== text.slice(at + 1)) return named(text.slice(0, at)) + ': ' + why
  }
  return text
}

const NAMELESS = ['未命名日程', '未命名任务', '未命名日历', '未命名清单', '忙碌（名称未提供）']
/** A name from a calendar. Only the ones Rust gives to what has none are the app's own words. */
export const named = (name: string): string => (NAMELESS.includes(name) ? heard(name) : name)
