// Before anything of the app runs: a clock that starts on this week's Wednesday at 10:20, and a storage that is
// gone with the page. Nothing of a visitor is kept, and nothing an older trial kept is read.
const Real = Date
const now = new Real(),
  start = new Real(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + 2, 10, 20).getTime()
const ahead = start - Real.now()
window.Date = class extends Real {
  constructor(...args: [] | [number]) {
    if (args.length) super(...args)
    else super(Real.now() + ahead)
  }
  static now() {
    return Real.now() + ahead
  }
} as DateConstructor

const kept = new Map<string, string>([
  ['dayweave.words.v1', 'true'],
  ['dayweave.language.v1', JSON.stringify(location.search === '?en' ? 'en' : 'zh')]
])
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, String(value)),
    removeItem: (key: string) => void kept.delete(key),
    clear: () => kept.clear(),
    key: (index: number) => [...kept.keys()][index] ?? null,
    get length() {
      return kept.size
    }
  }
})
