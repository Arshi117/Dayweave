import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction
} from 'react'
import { fileOf, fileRows, type CalendarFilePreview, type FileRow, type Term } from '../../../shared/calendar-files'
import { connectionRows, exchangeNote, removalNote, type ConnectionRow } from '../../../shared/connection-rows'
import { dayKey, daysBetween, minuteOf } from '../../../shared/days'
import { identifyImportLink, importLinkInputError } from '../../../shared/import-links'
import { heard, named, say } from '../../../shared/language'
import { SOURCE_NAME_LIMIT } from '../../../shared/source-names'
import {
  FOLDED_KEY,
  foldedAfter,
  inOrder,
  orderAfter,
  SOURCE_ORDER_KEY,
  sourceOrderFromStorage
} from '../../../shared/source-order'
import { readStored, writeStored } from '../storage'
import type { Planner } from '../usePlanner'
import type { useSources } from '../useSources'
import { MAX_SOURCES, type Dropped } from './Drop'
import { bold, Ctl, Fold, G, Hands, Mark, Words } from './glyphs'

const PdfCheck = lazy(() => import('./PdfCheck'))
const LIMIT = 20
/** More sources than this scroll in a list of their own. */
const MANY = 5
const READABLE = ['reader', 'writer', 'writerWithoutPrivateAccess', 'owner']
const FAILED = '没有完成，请再试一次'

type Way = 'file' | 'google' | 'microsoft'
/** What the right side is doing. Only one thing at a time. */
type Doing =
  | { kind: 'idle' }
  | { kind: 'link' }
  | { kind: 'way'; way: Way }
  | { kind: 'look'; preview: CalendarFilePreview; replaceId?: string; term: Term | null; all: boolean }
type Sources = ReturnType<typeof useSources>

export function age(stamp: number | null, now: number): string {
  if (!stamp) return say`还没读到`
  const minutes = Math.max(0, Math.floor((now - stamp) / 60_000))
  if (minutes < 1) return say`刚刚`
  if (minutes < 60) return say`${minutes} 分钟前`
  return minutes < 1440 ? say`${Math.floor(minutes / 60)} 小时前` : say`${Math.floor(minutes / 1440)} 天前`
}
const Say = ({ children, action, late = false }: { children: ReactNode; action?: ReactNode; late?: boolean }) => (
  <div className={'conm' + (late ? ' late' : '')} role="status">
    <span>{children}</span>
    {action}
  </div>
)

const FileLine = (row: FileRow, index: number) =>
  row.kind === 'heading' ? (
    <h6 key={index}>{row.title}</h6>
  ) : (
    <div className="row" key={index}>
      <Mark colour={row.kind === 'task' ? 'todo' : 'school'}>
        {row.kind === 'task' ? G.check : <Hands minute={minuteOf(row.start)} />}
      </Mark>
      <b>
        {named(row.title)}
        <small className="under">{row.kind === 'task' ? say`待办` : row.when}</small>
      </b>
    </div>
  )

export function SourcesSheet({
  sources,
  planner,
  now,
  trouble,
  most,
  dropped,
  onRead,
  onBusy,
  frame
}: {
  sources: Sources
  planner: Pick<Planner, 'names' | 'hidden' | 'rename' | 'show'>
  now: number
  /** Something that went wrong with no source to put it under. */
  trouble: string
  /** The largest this sheet can be here. */
  most: { width: number; height: number }
  /** What was let go over the window and is not read yet. */
  dropped: Dropped | null
  onRead: () => void
  /** While a timetable is filled in no file is taken: it would throw that away. */
  onBusy: (busy: boolean) => void
  /** 设置 around this page of it. The timetable stands there alone. */
  frame: (calendars: ReactNode, sync: ReactNode) => ReactNode
}) {
  const { google, microsoft, feed, ticktick, links } = sources
  const [address, setAddress] = useState('')
  const [bad, setBad] = useState('')
  const [wrong, setWrong] = useState<{ way: Way; text: string } | null>(null)
  const [doing, setDoing] = useState<Doing>({ kind: 'idle' })
  // Stays while its calendar is looked at, so going back finds everything as typed.
  const [pdf, setPdf] = useState<{ file: File; replaceId?: string } | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [removing, setRemoving] = useState('')
  const [failed, setFailed] = useState<{ id: string; text: string } | null>(null)
  const [busy, setBusy] = useState('')
  /** Sources that were asked together and have not answered yet. */
  const [syncing, setSyncing] = useState<string[]>([])
  const [lit, setLit] = useState('')
  const [order, setOrder] = useState(() => sourceOrderFromStorage(readStored<unknown>(SOURCE_ORDER_KEY, [])))
  /** A link that was just added stays on top, where it was read, as long as this sheet is open. */
  const [newest, setNewest] = useState('')
  const [folded, setFolded] = useState(() => sourceOrderFromStorage(readStored<unknown>(FOLDED_KEY, [])))
  /** The list is at its end: nothing fades out below. */
  const [atEnd, setAtEnd] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useState<{ file: File; replaceId?: string } | null>(null)
  const replacing = useRef<string | undefined>(undefined)
  const request = useRef(0)
  const rows = inOrder(
    connectionRows({ google, feed, ticktick, microsoft, links: links.sources }, planner.names),
    order,
    newest
  )
  const ids = rows.map(row => row.id).join('\n')
  useEffect(() => {
    // Nothing read may also mean that reading failed.
    if (!sources.loaded || !ids) return
    const next = orderAfter(order, ids.split('\n'))
    if (next.join('\n') === order.join('\n')) return
    setOrder(next)
    writeStored(SOURCE_ORDER_KEY, next)
  }, [sources.loaded, ids, order])
  const wide = pdf !== null && doing.kind !== 'look'
  useEffect(
    () => () => {
      ++request.current
      void window.focusControls?.cancelCalendarFile().catch(() => {})
    },
    []
  )
  useEffect(() => {
    if (!lit) return
    list.current?.querySelector(`[data-source="${lit}"]`)?.scrollIntoView({ block: 'nearest' })
    const timer = setTimeout(() => setLit(''), 1600)
    return () => clearTimeout(timer)
  }, [lit])

  const api = window.focusControls
  const authorizing: Way | null = google.authorizing ? 'google' : microsoft.authorizing ? 'microsoft' : null
  const waiting: Way | null = doing.kind === 'way' ? doing.way : authorizing
  const adding = doing.kind === 'link' || waiting !== null
  const clear = () => {
    setBad('')
    setWrong(null)
    setFailed(null)
  }

  async function signIn(way: 'google' | 'microsoft') {
    if (!api || adding) return
    clear()
    const account = way === 'google' ? google : microsoft
    // One account of each kind: it is in the list already.
    if (account.connected && !account.reconnectRequired) return setLit(way)
    if (!account.configured) {
      setWrong({
        way,
        text: `这个版本连不了 ${way === 'google' ? 'Google' : 'Microsoft'}，请更新应用，或粘贴日历链接`
      })
      return
    }
    setDoing({ kind: 'way', way })
    try {
      const state =
        way === 'google'
          ? await api.connectGoogle().then(value => (sources.setGoogle(value), value))
          : await api.connectMicrosoft().then(value => (sources.setMicrosoft(value), value))
      if (state.error) setWrong({ way, text: state.error })
      else if (state.connected) setLit(way)
    } catch {
      setWrong({ way, text: FAILED })
    } finally {
      setDoing({ kind: 'idle' })
    }
  }
  function stopWaiting() {
    if (waiting === 'file') {
      ++request.current
      setDoing({ kind: 'idle' })
      void api?.cancelCalendarFile()
    } else void (waiting === 'google' ? api?.cancelGoogle() : api?.cancelMicrosoft())
  }

  async function addLink() {
    if (!api || adding) return
    clear()
    const wrongInput = importLinkInputError(address),
      link = identifyImportLink(address)
    if (wrongInput || !link) return setBad(wrongInput || '这是网页，不是日历链接')
    if (link.mode === 'account') {
      if (link.provider === 'google' || link.provider === 'microsoft') {
        setAddress('')
        return signIn(link.provider)
      }
      return setBad('这是网页链接。请在 TickTick 里复制“订阅到其他日历”的链接')
    }
    setDoing({ kind: 'link' })
    try {
      const result = await api.addCalendarLink(address)
      sources.setLinks({ sources: result.sources, error: '' })
      if (result.error) setBad(result.error)
      else {
        setAddress('')
        if (result.pdf) {
          setPdf({ file: fileOf(result.pdf) })
        } else if (result.addedId) {
          setNewest(result.addedId)
          setLit(result.addedId)
        }
      }
    } catch {
      setBad(FAILED)
    } finally {
      setDoing({ kind: 'idle' })
    }
  }

  const fileFailed = (text: string, replaceId?: string) => {
    setDoing({ kind: 'idle' })
    if (replaceId) setFailed({ id: replaceId, text })
    else setWrong({ way: 'file', text })
  }
  async function preview(name: string, text: string, replaceId?: string, term: Term | null = null) {
    if (!api) return ''
    const current = ++request.current
    try {
      const result = await api.previewCalendarFile(name, text, replaceId)
      if (current !== request.current) return ''
      if (!result || result.error) return result?.error || FAILED
      setDoing({ kind: 'look', preview: result, replaceId, term, all: false })
      return ''
    } catch {
      return current === request.current ? FAILED : ''
    }
  }
  async function readFile(file: File | undefined) {
    const replaceId = replacing.current
    replacing.current = undefined
    if (!file || adding) return
    clear()
    const isPdf = /\.pdf$/i.test(file.name)
    if (!/\.(ics|ical|pdf)$/i.test(file.name)) return fileFailed('这不是日历文件。请选 .ics 或 PDF 课表', replaceId)
    if (file.size > (isPdf ? 20 : 8) * 1024 * 1024) return fileFailed('文件太大：日历 8 MB、PDF 20 MB 以内', replaceId)
    if (isPdf) return setPdf({ file, replaceId })
    setDoing({ kind: 'way', way: 'file' })
    const current = ++request.current
    let text: string
    try {
      const data = await file.arrayBuffer()
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(data)
      } catch {
        text = new TextDecoder('gb18030', { fatal: true }).decode(data)
      }
    } catch {
      return fileFailed('这份文件读不出来，请重新导出', replaceId)
    }
    if (current !== request.current) return
    const problem = await preview(file.name, text, replaceId)
    if (problem) fileFailed(problem, replaceId)
  }
  // A file that was let go over the window is read like a chosen one.
  useEffect(() => {
    if (!dropped) return
    onRead()
    replacing.current = undefined
    setRemoving('')
    if (adding) return setWrong({ way: 'file', text: '上一个还没加好，等一下再放' })
    if (doing.kind === 'look') leaveFile()
    clear()
    if (dropped.files.length > 1) setWrong({ way: 'file', text: '一次放一个文件' })
    else void readFile(dropped.files[0])
    // Once for each time something is let go.
  }, [dropped])
  useEffect(() => {
    onBusy(pdf !== null)
    return () => onBusy(false)
  }, [pdf])
  // The file window can stay open for long: what was chosen meets the page as it is by then.
  useEffect(() => {
    if (!chosen || pdf) return
    if (doing.kind === 'look') leaveFile()
    replacing.current = chosen.replaceId
    void readFile(chosen.file)
  }, [chosen])
  useEffect(() => () => void window.focusControls?.chooseCalendarFile(false), [])
  /** While the file window is open, the next press closes it. */
  async function chooseFile(replaceId?: string) {
    if (!api || adding) return
    try {
      const file = await api.chooseCalendarFile(true)
      if (file) setChosen({ file, replaceId })
    } catch {
      fileFailed('这份文件读不出来，请重新导出', replaceId)
    }
  }
  async function takeFile() {
    if (doing.kind !== 'look' || !api || busy) return
    setBusy('file')
    try {
      const result = await api.commitCalendarFile(doing.preview.token)
      if (!result || result.error || !result.addedId)
        return fileFailed(result?.error || '没存上，请再试一次', doing.replaceId)
      sources.setLinks({ sources: result.sources, error: '' })
      setPdf(null)
      setDoing({ kind: 'idle' })
      setLit(result.addedId)
    } catch {
      fileFailed('没存上，请再试一次', doing.replaceId)
    } finally {
      setBusy('')
    }
  }
  function leaveFile() {
    ++request.current
    void api?.cancelCalendarFile()
    setPdf(null)
    setDoing({ kind: 'idle' })
  }

  /** One source at a time: read it again, sign in again, choose calendars, or remove it. */
  async function act(id: string, run: () => Promise<{ error: string }>) {
    if (busy) return false
    setBusy(id)
    clear()
    try {
      const { error } = await run()
      if (error) setFailed({ id, text: error })
      return !error
    } catch {
      setFailed({ id, text: FAILED })
      return false
    } finally {
      setBusy('')
    }
  }
  const keep =
    <T extends { error: string }>(set: Dispatch<SetStateAction<T>>) =>
    (value: T) => {
      set(value)
      return value
    }
  async function remove(row: ConnectionRow) {
    if (!api) return
    const done = await act(row.id, () =>
      row.id === 'google'
        ? api.disconnectGoogle().then(keep(sources.setGoogle))
        : row.id === 'microsoft'
          ? api.disconnectMicrosoft().then(keep(sources.setMicrosoft))
          : row.id === 'legacy'
            ? api.removeSubscription().then(keep(sources.setFeed))
            : row.id === 'ticktick'
              ? api.removeTickTick().then(keep(sources.setTickTick))
              : api.removeCalendarLink(row.id).then(keep(sources.setLinks))
    )
    if (!done) return
    setRemoving('')
    planner.show(row.id, true)
    // Connected again, its calendars are there to choose from.
    fold(row.id, false)
  }
  function fold(id: string, away: boolean) {
    const next = foldedAfter(folded, id, away)
    // Not stored, it still folds here; the next start shows it unfolded.
    setFolded(next)
    writeStored(FOLDED_KEY, next)
  }
  const refresh = ({ id }: ConnectionRow): Promise<{ error: string }> =>
    id === 'google'
      ? api!.refreshGoogle().then(keep(sources.setGoogle))
      : id === 'microsoft'
        ? api!.refreshMicrosoft().then(keep(sources.setMicrosoft))
        : id === 'legacy'
          ? api!.refreshSubscription().then(keep(sources.setFeed))
          : id === 'ticktick'
            ? api!.refreshTickTick().then(keep(sources.setTickTick))
            : api!.refreshCalendarLink(id).then(keep(sources.setLinks))
  const again = (row: ConnectionRow) => api && act(row.id, () => refresh(row))
  async function allAgain() {
    if (!api || busy) return
    const asked = rows.filter(row => row.kind !== 'file')
    setBusy('all')
    setSyncing(asked.map(row => row.id))
    clear()
    // Each says when it is done, and what fails says so at its own place.
    await Promise.all(
      asked.map(row =>
        refresh(row)
          .catch(() => setFailed({ id: row.id, text: FAILED }))
          .finally(() => setSyncing(left => left.filter(id => id !== row.id)))
      )
    )
    setBusy('')
  }
  function toggleCalendar(id: 'google' | 'microsoft', item: string) {
    const all: { id: string; selected: boolean }[] = id === 'google' ? google.calendars : microsoft.lists
    const chosen = all.filter(entry => entry.selected).map(entry => entry.id),
      next = chosen.includes(item) ? chosen.filter(entry => entry !== item) : [...chosen, item]
    if (next.length > LIMIT) return setFailed({ id, text: `最多选 ${LIMIT} 个，先去掉一个` })
    void act(id, () =>
      id === 'google'
        ? api!.selectGoogleCalendars(next).then(keep(sources.setGoogle))
        : api!.selectMicrosoftLists(next).then(keep(sources.setMicrosoft))
    )
  }
  function countOf(id: string) {
    const state =
      id === 'google'
        ? google
        : id === 'legacy'
          ? feed
          : id === 'ticktick'
            ? ticktick
            : id === 'microsoft'
              ? null
              : links.sources.find(item => item.id === id)?.snapshot
    return {
      events: state?.events.length ?? 0,
      tasks:
        id === 'microsoft'
          ? microsoft.tasks.length
          : ((state as { tasks?: unknown[] } | null | undefined)?.tasks?.length ?? 0)
    }
  }

  function saveName() {
    if (!renaming) return
    if (planner.rename(renaming.id, renaming.name)) {
      setRenaming(null)
      setFailed(null)
    } else setFailed({ id: renaming.id, text: renaming.name.trim() ? '没存上，请再试一次' : '写个名称' })
  }

  const offline = rows.length > 0 && !navigator.onLine
  const Row = (row: ConnectionRow) => {
    const { id, kind, name } = row
    const off = planner.hidden.includes(id),
      // Without a network one note at the top says it for all of them.
      problem = failed?.id === id ? failed.text : offline ? '' : row.error,
      looking = doing.kind === 'look' && doing.replaceId === id ? doing.preview : null
    const choices =
      id === 'google'
        ? google.calendars.map(item => ({ ...item, off: !READABLE.includes(item.accessRole) }))
        : id === 'microsoft'
          ? microsoft.lists.map(item => ({ ...item, off: false }))
          : null
    const reading = busy === id || syncing.includes(id) || row.refreshing,
      unread = choices !== null && !choices.length && !reading && !row.reconnect && !problem,
      late = Boolean(row.error) || Boolean(row.reconnect) || unread
    const shown = choices !== null && choices.length > 0 && !off && !row.reconnect && (offline || !row.error)
    const open = !folded.includes(id)
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'F2' && !renaming) {
        event.preventDefault()
        setRenaming({ id, name })
      }
    }
    return (
      <div className={'con' + (lit === id ? ' lit fresh' : '')} key={id} data-source={id} onKeyDown={keys}>
        <div className="conh">
          <Mark colour={off ? '' : kind === 'microsoft' ? 'todo' : 'school'}>
            {row.google && kind !== 'file' ? G.web : kind === 'microsoft' ? G.check : kind === 'file' ? G.file : G.cal}
          </Mark>
          {renaming?.id === id ? (
            <>
              <input
                autoFocus
                value={renaming.name}
                maxLength={SOURCE_NAME_LIMIT}
                aria-label={say`来源名称`}
                onFocus={event => event.target.select()}
                onChange={event => setRenaming({ id, name: event.target.value })}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) saveName()
                  if (event.key !== 'Escape') return
                  event.stopPropagation()
                  setRenaming(null)
                  setFailed(null)
                }}
              />
              <Ctl name={say`保存`} data-save="" onClick={saveName}>
                {G.check}
              </Ctl>
            </>
          ) : (
            <>
              <b className={'ell' + (off ? ' dim' : '')} title={name} onDoubleClick={() => setRenaming({ id, name })}>
                {name}
              </b>
              {shown && (
                <button
                  type="button"
                  className="fold5"
                  aria-expanded={open}
                  aria-label={open ? say`收起 ${name}` : say`展开 ${name}`}
                  data-tip={open ? say`收起` : say`展开`}
                  onClick={() => fold(id, open)}
                >
                  <Fold />
                </button>
              )}
              <span className={'t soft' + (late ? ' late' : '')}>
                {row.reconnect
                  ? say`要重新登录`
                  : reading
                    ? say`正在读取`
                    : kind === 'file'
                      ? say`文件`
                      : unread
                        ? say`没读到`
                        : age(row.lastSynced, now)}
              </span>
              <span className="acts5">
                {kind === 'file' && (
                  <Ctl name={say`换成新文件 ${name}`} tip={say`换成新文件`} onClick={() => chooseFile(id)}>
                    {G.again}
                  </Ctl>
                )}
                <Ctl name={say`改名 ${name}`} tip={say`改名`} onClick={() => setRenaming({ id, name })}>
                  {G.pen}
                </Ctl>
                <Ctl name={say`移除 ${name}`} tip={say`移除`} onClick={() => setRemoving(id)}>
                  {G.bin}
                </Ctl>
              </span>
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={!off}
                aria-label={say`在周历上显示 ${name}`}
                data-tip={off ? say`显示` : say`不显示`}
                onClick={() => {
                  if (!planner.show(id, off)) setFailed({ id, text: '没存上，请再试一次' })
                }}
              >
                <i />
              </button>
            </>
          )}
        </div>
        {shown && open && (
          <div className="cals">
            {choices.map(item => (
              <button
                type="button"
                key={item.id}
                className="cal5"
                aria-pressed={item.selected}
                disabled={item.off}
                aria-disabled={Boolean(busy) || undefined}
                onClick={() => toggleCalendar(id as 'google' | 'microsoft', item.id)}
              >
                {item.off ? say`${named(item.name)}（只有忙闲）` : named(item.name)}
              </button>
            ))}
          </div>
        )}
        {removing === id ? (
          <Say
            action={
              <>
                <button type="button" className="pill" autoFocus onClick={() => setRemoving('')}>
                  {say`留着`}
                </button>
                <button type="button" className="main danger" disabled={Boolean(busy)} onClick={() => void remove(row)}>
                  {say`移除`}
                </button>
              </>
            }
          >
            {removalNote(countOf(id))}
          </Say>
        ) : looking ? (
          <Say
            action={
              <>
                <Ctl name={say`取消`} onClick={leaveFile}>
                  {G.x}
                </Ctl>
                <button type="button" className="main" disabled={Boolean(busy)} onClick={() => void takeFile()}>
                  {say`换掉`}
                </button>
              </>
            }
          >
            {exchangeNote({ events: looking.eventCount, tasks: looking.taskCount }, countOf(id))}
          </Say>
        ) : row.reconnect ? (
          <Say
            late
            action={
              <button
                type="button"
                className="main"
                disabled={adding}
                onClick={() => void signIn(id as 'google' | 'microsoft')}
              >
                {say`重新登录`}
              </button>
            }
          >
            {!row.lastSynced
              ? say`还没读到安排`
              : daysBetween(dayKey(row.lastSynced), dayKey(now)) === 1
                ? say`先显示昨天读到的安排`
                : say`先显示上次读到的安排`}
          </Say>
        ) : problem ? (
          <Say
            late
            action={
              row.error && kind !== 'file' ? (
                <button type="button" className="main" disabled={Boolean(busy)} onClick={() => void again(row)}>
                  {say`重试`}
                </button>
              ) : undefined
            }
          >
            {heard(problem)}
          </Say>
        ) : unread ? (
          <Say
            late
            action={
              <Ctl name={say`重试`} onClick={() => void again(row)}>
                {G.again}
              </Ctl>
            }
          >
            {id === 'google' ? say`没读到日历列表` : say`没读到清单列表`}
          </Say>
        ) : (
          (row.warnings ?? []).map(warning => <Say key={warning}>{heard(warning)}</Say>)
        )}
      </div>
    )
  }

  const check = pdf && (
    <div hidden={!wide}>
      <Suspense fallback={<section className="week pdf" aria-label={say`核对课表`} />}>
        <PdfCheck
          file={pdf.file}
          most={most}
          onCancel={leaveFile}
          onPreview={(name, text, term) => preview(name, text, pdf.replaceId, term.weeks ? term : null)}
        />
      </Suspense>
    </div>
  )

  const wayRow = (way: 'google' | 'microsoft', glyph: ReactNode, name: string, tip: string, start: () => void) => (
    <div key={way}>
      {waiting === way ? (
        <div className="row" role="status">
          <Mark colour="">{glyph}</Mark>
          <b>{say`请在浏览器里登录`}</b>
          <Ctl name={say`取消`} onClick={stopWaiting}>
            {G.x}
          </Ctl>
        </div>
      ) : (
        <button type="button" className="row" data-tip={tip} disabled={adding} onClick={start}>
          <Mark colour="">{glyph}</Mark>
          <b>{name}</b>
        </button>
      )}
      {wrong?.way === way && (
        <p className="err" role="alert">
          {heard(wrong.text)}
        </p>
      )}
    </div>
  )
  const look = doing.kind === 'look' && !doing.replaceId ? doing : null
  const held = look && fileRows(look.preview, look.term)
  const right = (
    <>
      {look ? (
        <>
          <h5>{look.preview.name}</h5>
          <p>
            <Words>
              {look.term
                ? say`${bold(look.term.weeks)} 周，${bold(look.preview.eventCount)} 节课，${bold(look.preview.taskCount)} 条待办`
                : say`${bold(look.preview.eventCount)} 项日程，${bold(look.preview.taskCount)} 条待办`}
            </Words>
          </p>
          <div className="list">
            {look.all ? (
              <div className="full" tabIndex={0} role="group" aria-label={say`全部`}>
                {held!.all.map(FileLine)}
              </div>
            ) : (
              <div className="few">{held!.few.map(FileLine)}</div>
            )}
          </div>
          {held!.rest && (
            <button
              type="button"
              className="rest6"
              aria-expanded={look.all}
              onClick={() => setDoing({ ...look, all: !look.all })}
            >
              <span>{look.all ? say`收起` : held!.rest}</span>
              <Fold />
            </button>
          )}
          {look.preview.warnings.map(warning => (
            <p key={warning}>{heard(warning)}</p>
          ))}
          <div className="acts4">
            {pdf && (
              <button
                type="button"
                className="pill"
                onClick={() => {
                  void api?.cancelCalendarFile()
                  setDoing({ kind: 'idle' })
                }}
              >
                {say`回去改`}
              </button>
            )}
            <span />
            <Ctl name={say`取消`} onClick={leaveFile}>
              {G.x}
            </Ctl>
            <button type="button" className="main" disabled={Boolean(busy)} onClick={() => void takeFile()}>
              {say`导入`}
            </button>
          </div>
        </>
      ) : rows.length >= MAX_SOURCES ? (
        <>
          <h5>{say`添加`}</h5>
          <p>{say`最多 ${MAX_SOURCES} 个，先移除不用的`}</p>
        </>
      ) : (
        <>
          <h5>{say`添加`}</h5>
          <form
            className={'paste' + (bad ? ' bad' : '')}
            onSubmit={event => {
              event.preventDefault()
              void addLink()
            }}
          >
            {/* Shown as dots: the link opens the calendar to anyone who has it. */}
            <input
              type={address ? 'password' : 'text'}
              value={address}
              placeholder={say`粘贴日历链接`}
              aria-label={say`日历链接`}
              aria-invalid={bad !== '' || undefined}
              autoComplete="off"
              spellCheck={false}
              disabled={doing.kind === 'link'}
              onChange={event => {
                setAddress(event.target.value)
                setBad('')
              }}
            />
            {doing.kind !== 'link' && (
              <Ctl name={say`添加`} type="submit" disabled={waiting !== null}>
                {G.plus}
              </Ctl>
            )}
          </form>
          {(bad || links.error) && (
            <p className="err" role="alert">
              {heard(bad || links.error)}
            </p>
          )}
          {waiting === 'file' ? (
            <div className="box6 busy" role="status">
              <Mark colour="">{G.file}</Mark>
              <b>{say`正在读取`}</b>
              <Ctl name={say`取消`} onClick={stopWaiting}>
                {G.x}
              </Ctl>
            </div>
          ) : (
            <button
              type="button"
              className="box6"
              data-tip={say`.ics 或 PDF 课表`}
              disabled={adding}
              onClick={() => chooseFile()}
            >
              <Mark colour="">{G.file}</Mark>
              <b>{say`导入文件`}</b>
            </button>
          )}
          {wrong?.way === 'file' && (
            <p className="err" role="alert">
              {heard(wrong.text)}
            </p>
          )}
          <div className="list ways">
            {wayRow('google', G.web, say`Google 日历`, say`用浏览器登录`, () => void signIn('google'))}
            {wayRow('microsoft', G.check, 'Microsoft To Do', say`用浏览器登录`, () => void signIn('microsoft'))}
          </div>
        </>
      )}
    </>
  )
  const many = rows.length > MANY
  const syncs = busy === 'all' || rows.some(row => row.refreshing)
  // Nothing to ask where there are only files.
  const sync = rows.some(row => row.kind !== 'file') && (
    <Ctl
      name={syncs ? say`正在同步` : say`全部同步`}
      data-busy={syncs ? '' : undefined}
      aria-disabled={Boolean(busy) || undefined}
      onClick={() => void allAgain()}
    >
      {G.again}
    </Ctl>
  )
  const calendars = (
    <>
      {rows.length > 0 || doing.kind === 'link' ? (
        <div className="conns">
          <div
            ref={list}
            className={'conl' + (many ? ' many' : '') + (many && atEnd ? ' end' : '')}
            tabIndex={many ? 0 : undefined}
            onScroll={event => {
              const { scrollTop, clientHeight, scrollHeight } = event.currentTarget
              setAtEnd(scrollTop + clientHeight > scrollHeight - 2)
            }}
          >
            {trouble && <Say late>{heard(trouble)}</Say>}
            {offline && (
              <Say
                late
                action={
                  <Ctl name={say`重试`} onClick={() => void allAgain()}>
                    {G.again}
                  </Ctl>
                }
              >
                {say`没有网络，先显示上次的内容`}
              </Say>
            )}
            {doing.kind === 'link' && (
              <div className="con">
                <div className="conh">
                  <Mark colour="">{G.cal}</Mark>
                  <b>{say`新的日历`}</b>
                  <span className="t soft">{say`正在读取`}</span>
                </div>
              </div>
            )}
            {rows.map(Row)}
          </div>
          <div className="conr">{right}</div>
        </div>
      ) : (
        <div className={look ? 'look6' : 'alone6'}>{right}</div>
      )}
    </>
  )
  return (
    <>
      {check}
      {!wide && frame(calendars, sync)}
    </>
  )
}
