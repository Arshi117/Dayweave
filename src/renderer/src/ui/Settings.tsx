import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { version } from '../../../../package.json'
import { LANGUAGES, say, type Language } from '../../../shared/language'
import { AS_MADE, isTuned, type Glass } from '../../../shared/glass'
import { SETTINGS_PAGES, type SettingsPage } from '../../../shared/screen'
import { heldKeys, recorded, type ShortcutChange, type ShortcutPress, type Shortcuts } from '../../../shared/shortcut'
import type { Startup, UpdatePress, Updates, WindowsPage } from '../../../shared/view'

const NAMES: Record<SettingsPage, () => string> = {
  calendars: () => say`日历`,
  look: () => say`外观`,
  general: () => say`通用`
}

/** Two or three choices side by side; the arrow keys go from one to the next. */
function Choice<T extends string>({
  name,
  items,
  chosen,
  tabs = false,
  dot,
  onChoose
}: {
  name: string
  items: readonly (readonly [T, string])[]
  chosen: T
  /** They open pages instead of setting something. */
  tabs?: boolean
  /** The one with the red dot: a calendar needs something. */
  dot?: T
  onChoose: (value: T) => void
}) {
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    // Not for the panel, which the arrows with Ctrl move.
    event.stopPropagation()
    const buttons = [...event.currentTarget.querySelectorAll('button')],
      at = buttons.indexOf(event.target as HTMLButtonElement),
      next = (at + step + items.length) % items.length
    buttons[next].focus()
    onChoose(items[next][0])
  }
  return (
    <div className="seg" role={tabs ? 'tablist' : 'group'} aria-label={name} onKeyDown={keys}>
      {items.map(([value, text]) => (
        <button
          type="button"
          key={value}
          role={tabs ? 'tab' : undefined}
          aria-selected={tabs ? value === chosen : undefined}
          aria-pressed={tabs ? undefined : value === chosen}
          aria-label={value === dot ? say`${text}，有日历没更新` : undefined}
          data-dot={value === dot ? '' : undefined}
          onClick={() => onChoose(value)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
const Switch = ({ name, on, onSet }: { name: string; on: boolean; onSet: (on: boolean) => void }) => (
  <div className="srow">
    <span>{name}</span>
    <button type="button" className="sw" role="switch" aria-checked={on} aria-label={name} onClick={() => onSet(!on)}>
      <i />
    </button>
  </div>
)

/** 0 to 100, with a mark in the middle, where it is as made. */
const Slider = ({
  name,
  value,
  off,
  onSet
}: {
  name: string
  value: number
  off: boolean
  onSet: (value: number) => void
}) => (
  <div className={'srow' + (off ? ' gone' : '')}>
    <span>{name}</span>
    <output>{value}%</output>
    <span className="mid">
      <input
        type="range"
        min={0}
        max={100}
        step={2}
        aria-label={name}
        aria-valuetext={value + '%'}
        disabled={off}
        value={off ? 0 : value}
        style={{ '--v': off ? 0 : value / 100 } as CSSProperties}
        onChange={event => onSet(Number(event.target.value))}
      />
    </span>
  </div>
)
/** Something only Windows can change: what it is, where, and the way there. */
const Help = ({ title, children, onOpen }: { title: string; children: ReactNode; onOpen: () => void }) => (
  <div className="help" role="status">
    <p>
      <b>{title}</b>
      <span>{children}</span>
    </p>
    <button type="button" className="pill" onClick={onOpen}>
      {say`去打开`}
    </button>
  </div>
)

/** 设置: three pages on one another, so the sheet is as high as the highest and does not jump. */
export function Settings({
  page,
  problem,
  most,
  sync,
  pages,
  onPage
}: {
  page: SettingsPage
  /** A calendar needs something: said at 日历 while another page is open. */
  problem: boolean
  /** The largest this sheet can be here. */
  most: { width: number; height: number }
  /** Reads all calendars again; only 日历 has it. */
  sync: ReactNode
  pages: Record<SettingsPage, ReactNode>
  onPage: (page: SettingsPage) => void
}) {
  return (
    <section
      className="week conn"
      aria-label={say`设置`}
      tabIndex={-1}
      style={{ maxWidth: most.width, maxHeight: most.height }}
    >
      <div className="whead">
        <h4>{say`设置`}</h4>
        <span className="end">
          {page === 'calendars' && sync}
          <Choice
            name={say`设置的三页`}
            tabs
            items={SETTINGS_PAGES.map(name => [name, NAMES[name]()] as const)}
            chosen={page}
            dot={problem && page !== 'calendars' ? 'calendars' : undefined}
            onChoose={onPage}
          />
        </span>
      </div>
      <div className="pages">
        {SETTINGS_PAGES.map(name => (
          <div key={name} role="tabpanel" aria-label={NAMES[name]()} inert={name !== page}>
            {pages[name]}
          </div>
        ))}
      </div>
    </section>
  )
}

/** 外观. */
export function LookPage({
  words,
  dark,
  glass,
  off,
  transparency,
  onWords,
  onDark,
  onGlass,
  onWindows
}: {
  words: boolean
  dark: boolean
  glass: Glass
  /** There is no glass here, so its sliders do nothing. */
  off: boolean
  /** Windows' own switch for it. */
  transparency: boolean
  /** `false`: it could not be stored. */
  onWords: (on: boolean) => boolean
  onDark: (dark: boolean) => void
  onGlass: (glass: Glass) => boolean
  onWindows: (page: WindowsPage) => void
}) {
  const [failed, setFailed] = useState(false)
  const sliders = useRef<HTMLDivElement>(null)
  const set = (next: Glass) => setFailed(!onGlass(next))
  return (
    <>
      <Switch name={say`在任务栏显示文字`} on={words} onSet={on => setFailed(!onWords(on))} />
      <div className="srow">
        <span>{say`主题`}</span>
        <Choice
          name={say`主题`}
          items={[
            ['light', say`浅色`],
            ['dark', say`深色`]
          ]}
          chosen={dark ? 'dark' : 'light'}
          onChoose={look => onDark(look === 'dark')}
        />
      </div>
      <div ref={sliders}>
        <Slider name={say`透明度`} value={glass.clear} off={off} onSet={clear => set({ ...glass, clear })} />
        {/* Behind a sheet that lets nothing through there is no colour to change. */}
        <Slider
          name={say`颜色浓淡`}
          value={glass.tone}
          off={off || !glass.clear}
          onSet={tone => set({ ...glass, tone })}
        />
      </div>
      {failed && (
        <p className="err" role="alert">
          {say`没存上，请再试一次`}
        </p>
      )}
      {!off ? (
        <div className="undo">
          <button
            type="button"
            className="pill"
            hidden={!isTuned(glass)}
            onClick={() => {
              set(AS_MADE)
              // The button goes away under the focus.
              sliders.current?.querySelector('input')?.focus()
            }}
          >
            {say`恢复默认`}
          </button>
        </div>
      ) : (
        !transparency && (
          <Help title={say`Windows 关掉了透明效果`} onOpen={() => onWindows('transparency')}>
            {say`在 Windows 的“设置 › 个性化 › 颜色”里，打开“透明效果”`}
          </Help>
        )
      )}
    </>
  )
}

const NEWS: Record<
  Updates['now'],
  (updates: Updates) => readonly [says: string, button?: string, press?: UpdatePress]
> = {
  unasked: () => ['', say`检查更新`, 'look'],
  newest: () => [say`已经是最新`, say`检查更新`, 'look'],
  asking: () => [say`正在检查`],
  found: ({ version = '' }) => [say`有新版本 ${version}`, say`更新`, 'install'],
  loading: ({ percent = 0 }) => [say`正在下载 ${percent}%`],
  failed: () => [say`没连上，稍后再试`, say`重试`, 'look'],
  refused: () => [say`新版本有问题，没有安装`, say`重试`, 'look']
}
/** Each in its own language, so that whoever cannot read the other finds it. */
const LANGUAGE_NAMES: Record<Language, string> = { zh: '中文', en: 'English' }

const REFUSED: Record<NonNullable<Shortcuts['refused']>, () => string> = {
  taken: () => say`Windows 或别的程序占着它，换一个`,
  same: () => say`另一个热键已经用了它，换一个`,
  unsaved: () => say`没存上，请再试一次`
}
const spaced = (keys: string) => keys.replace(/\+(?=.)/g, ' + ')
/** The two shortcuts. A press on one records: the next keys are it. Esc or a press elsewhere leaves it as it was. */
function ShortcutRows({
  shown,
  shortcuts
}: {
  shown: boolean
  shortcuts: (change?: ShortcutChange) => Promise<Shortcuts>
}) {
  const [now, setNow] = useState<Shortcuts | null>(null)
  const [recording, setRecording] = useState<ShortcutPress | null>(null)
  const [held, setHeld] = useState('')
  const [wrong, setWrong] = useState<{ press: ShortcutPress; why: keyof typeof REFUSED } | null>(null)
  const tell = (change?: ShortcutChange) => shortcuts(change).then(setNow, () => {})
  // At once, for the sheet is as high as its highest page; and again each time: a program that had one may be gone.
  useEffect(() => {
    void tell()
    if (!shown) setWrong(null)
  }, [shown])
  useEffect(() => {
    if (!recording) return
    /** Asked for when the keys come up: one that is still down would set off what it just became. */
    let keys = ''
    void tell({ paused: true })
    const stop = () => setRecording(null)
    const down = (event: globalThis.KeyboardEvent) => {
      // Whatever is pressed now is for this, and nothing else hears it.
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat || keys) return
      if (event.key === 'Escape' && !heldKeys(event).length) return stop()
      const read = recorded(event)
      keys = 'keys' in read ? read.keys : ''
      setHeld(keys ? spaced(keys) : heldKeys(event).join(' + '))
    }
    const up = (event: globalThis.KeyboardEvent) => {
      // Of this key Windows tells only that it came up.
      if (event.key === 'PrintScreen') down(event)
      event.preventDefault()
      event.stopImmediatePropagation()
      if (keys) stop()
      else setHeld(heldKeys(event).join(' + '))
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', stop)
      setHeld('')
      if (!keys) return void tell({ paused: false })
      shortcuts(recording === 'toggle' ? { toggle: keys } : { 'toggle-week': keys }).then(
        next => {
          setNow(next)
          if (next.refused) setWrong({ press: recording, why: next.refused })
        },
        () => {
          setWrong({ press: recording, why: 'unsaved' })
          void tell({ paused: false })
        }
      )
    }
  }, [recording])
  useEffect(() => {
    if (!shown) setRecording(null)
  }, [shown])
  if (!now) return null
  const row = (press: ShortcutPress, name: string) => {
    const { keys, taken } = now[press],
      on = recording === press,
      text = spaced(keys)
    const why =
      wrong?.press === press ? REFUSED[wrong.why]() : taken && !on ? say`${text} 被别的程序占着，现在按了没用` : ''
    return (
      <div>
        <div className="srow">
          <span>{name}</span>
          <button
            type="button"
            className={'keys' + (on ? ' on' : '')}
            aria-pressed={on}
            aria-label={on ? say`按下新的热键` : say`${name}：${text}，点一下重新录`}
            onClick={() => {
              setWrong(null)
              setRecording(on ? null : press)
            }}
            onBlur={() => on && setRecording(null)}
          >
            {on ? held || say`按下新的热键` : text}
          </button>
        </div>
        {why && (
          <p className="err" role="alert">
            {why}
          </p>
        )}
      </div>
    )
  }
  return (
    <>
      {row('toggle', say`打开面板的热键`)}
      {row('toggle-week', say`打开周历的热键`)}
    </>
  )
}
/** 通用. */
export function GeneralPage({
  shown,
  updates,
  onUpdate,
  startup,
  language,
  onLanguage,
  shortcuts,
  onWindows
}: {
  shown: boolean
  /** `null`: this copy cannot update itself, so it does not speak of it. */
  updates: Updates | null
  onUpdate: (press: UpdatePress) => void
  startup: (on?: boolean) => Promise<Startup>
  language: Language
  /** `false`: it could not be stored. */
  onLanguage: (language: Language) => boolean
  shortcuts: (change?: ShortcutChange) => Promise<Shortcuts>
  onWindows: (page: WindowsPage) => void
}) {
  const [now, setNow] = useState<Startup>({ on: false, blocked: false })
  const [failed, setFailed] = useState(false)
  // Windows has a switch for it too, so it is asked again whenever someone comes back from there.
  useEffect(() => {
    if (!shown) return
    let here = true
    const look = () =>
      startup().then(
        next => here && setNow(next),
        () => {}
      )
    void look()
    window.addEventListener('focus', look)
    return () => {
      here = false
      window.removeEventListener('focus', look)
    }
  }, [shown, startup])
  const set = (on: boolean) =>
    startup(on).then(
      next => {
        setNow(next)
        setFailed(false)
      },
      () => setFailed(true)
    )
  const [says, button, press] = updates ? NEWS[updates.now](updates) : []
  return (
    <>
      <div className="srow">
        <span>{say`语言`}</span>
        <Choice
          name={say`语言`}
          items={LANGUAGES.map(one => [one, LANGUAGE_NAMES[one]] as const)}
          chosen={language}
          onChoose={one => setFailed(!onLanguage(one))}
        />
      </div>
      <ShortcutRows shown={shown} shortcuts={shortcuts} />
      <Switch name={say`开机时启动`} on={now.on && !now.blocked} onSet={on => void set(on)} />
      {now.blocked && (
        <Help title={say`Windows 不让它开机启动`} onOpen={() => onWindows('startup')}>
          {say`在 Windows 的“设置 › 应用 › 启动”里，打开 Dayweave`}
        </Help>
      )}
      {updates && <Switch name={say`自动更新`} on={updates.auto} onSet={on => onUpdate(on ? 'on' : 'off')} />}
      <div className="srow">
        <span>{say`版本 ${version}`}</span>
        {says && (
          <span className={'news' + (updates?.now === 'failed' || updates?.now === 'refused' ? ' late' : '')}>
            {says}
          </span>
        )}
        {button && (
          <button
            type="button"
            className={updates?.now === 'found' ? 'main' : 'pill'}
            onClick={() => press && onUpdate(press)}
          >
            {button}
          </button>
        )}
      </div>
      {failed && (
        <p className="err" role="alert">
          {say`没存上，请再试一次`}
        </p>
      )}
    </>
  )
}
