import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerURL from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { timetableCalendar, type Term, type TimetableUnscheduledCourse } from '../../../shared/calendar-files'
import {
  CHECK_FIELDS,
  coursesOf,
  emptyRow,
  firstMondayIsWrong,
  MAX_ROWS,
  readDay,
  rowOf,
  weeksWithClasses,
  whyNot,
  wrongFields,
  type CheckField,
  type CheckRow
} from '../../../shared/pdf-check'
import { heard, say } from '../../../shared/language'
import { pdfResourceOptions, readPdfTimetable } from '../pdf-timetable-reader'
import { Ctl, G, Mark } from './glyphs'

GlobalWorkerOptions.workerSrc = workerURL
const NAMES: Record<CheckField, () => string> = {
  title: () => say`课程`,
  day: () => say`星期`,
  weeks: () => say`周次`,
  start: () => say`开始`,
  end: () => say`结束`,
  place: () => say`教室`
}
const newRow = () => emptyRow(crypto.randomUUID())

/** The original on the left, the table it was read into on the right. The PDF itself is not kept. */
export default function PdfCheck({
  file,
  most,
  onPreview,
  onCancel
}: {
  file: File
  most: { width: number; height: number }
  /** Answers with a reason when the calendar was refused. */
  onPreview: (name: string, text: string, term: Term) => Promise<string>
  onCancel: () => void
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [reading, setReading] = useState(true)
  const [readPage, setReadPage] = useState(1)
  const [recognised, setRecognised] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [problem, setProblem] = useState('')
  const [first, setFirst] = useState('')
  const [name, setName] = useState(file.name.replace(/\.pdf$/i, ''))
  const [rows, setRows] = useState<CheckRow[]>([])
  const [untimed, setUntimed] = useState<(TimetableUnscheduledCourse & { on: boolean })[]>([])
  const [busy, setBusy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let gone = false
    let task: ReturnType<typeof getDocument> | undefined
    void (async () => {
      let opened: PDFDocumentProxy
      try {
        // A copy of this window's own kind: PDF.js refuses a buffer that belongs to the sheet's window.
        const data = new Uint8Array(await file.arrayBuffer())
        if (gone) return
        task = getDocument({ data, ...pdfResourceOptions() })
        opened = await task.promise
        if (gone) return
        if (opened.numPages > 30) throw new Error('too many pages')
      } catch {
        if (gone) return
        setProblem('PDF 打不开，可能加了密码或超过 30 页')
        setReading(false)
        return
      }
      setPdf(opened)
      try {
        const result = await readPdfTimetable(opened, number => gone || setReadPage(number))
        if (gone) return
        setRows(result.courses.length ? result.courses.map(rowOf) : [newRow()])
        setRecognised(result.courses.length > 0)
        setNotes(result.courses.length ? result.warnings : [])
        setUntimed(result.unscheduled.map(item => ({ ...item, on: true })))
        if (result.name) setName(result.name)
      } catch {
        if (!gone) setRows([newRow()])
      } finally {
        if (!gone) setReading(false)
      }
    })()
    return () => {
      gone = true
      void task?.destroy()
    }
  }, [file])
  useEffect(() => {
    if (!pdf) return
    let gone = false
    let render: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined
    void pdf
      .getPage(page)
      .then(sheet => {
        const target = canvas.current
        if (gone || !target) return
        const viewport = sheet.getViewport({ scale: Math.min(2, 1600 / sheet.getViewport({ scale: 1 }).width) })
        // Drawn in this window, where PDF.js loads the fonts of the file, then copied to the sheet's.
        const drawn = document.createElement('canvas')
        drawn.width = target.width = Math.floor(viewport.width)
        drawn.height = target.height = Math.floor(viewport.height)
        render = sheet.render({ canvas: drawn, viewport })
        return render.promise.then(() => {
          if (!gone) target.getContext('2d')?.drawImage(drawn, 0, 0)
        })
      })
      .catch(() => {
        if (!gone) setProblem('这一页显示不出来')
      })
    return () => {
      gone = true
      render?.cancel()
    }
  }, [pdf, page])

  const chosen = untimed.filter(item => item.on),
    why = reading ? '正在读' : pdf ? whyNot(rows, first, chosen.length) : 'PDF 打不开'
  const change = (id: string, field: CheckField, value: string) =>
    setRows(all => all.map(row => (row.id === id ? { ...row, [field]: value } : row)))
  async function look() {
    if (why || busy) return
    setBusy(true)
    setProblem('')
    try {
      const firstMonday = readDay(first)!,
        text = timetableCalendar(name || file.name, firstMonday, coursesOf(rows), chosen)
      setProblem(await onPreview(name || file.name, text, { weeks: weeksWithClasses(rows), firstMonday }))
    } catch (failure) {
      setProblem(failure instanceof Error ? failure.message : '没有完成，请再试一次')
    } finally {
      setBusy(false)
    }
  }
  const plainNote = reading
    ? pdf
      ? say`正在读第 ${readPage} 页，共 ${pdf.numPages} 页`
      : say`正在打开`
    : pdf && !recognised
      ? say`这份课表认不出来，对着左边填就行`
      : ''
  return (
    <section
      className="week pdf"
      aria-label={say`核对课表`}
      tabIndex={-1}
      style={{ maxWidth: most.width, maxHeight: most.height }}
    >
      <div className="whead">
        <h4>{say`核对课表`}</h4>
        <span className="end">
          <label className={'fld' + ((recognised || first) && firstMondayIsWrong(first) ? ' bad' : '')}>
            <small>{say`第 1 周的周一`}</small>
            <input
              value={first}
              placeholder={say`看校历`}
              aria-label={say`第 1 周的周一`}
              style={{ width: 108 }}
              onChange={event => setFirst(event.target.value)}
            />
          </label>
          <Ctl name={say`取消`} onClick={onCancel}>
            {G.x}
          </Ctl>
          {/* Not `disabled`: a disabled button could not say what is missing. */}
          <button
            type="button"
            className="main"
            aria-disabled={why !== '' || busy}
            data-tip={heard(why) || undefined}
            onClick={() => void look()}
          >
            {say`看学期安排`}
          </button>
        </span>
      </div>
      <div className="pdfs">
        <div>
          <div className="paper" role="img" aria-label={say`课表原件`}>
            <canvas ref={canvas} />
          </div>
          {pdf && pdf.numPages > 1 && (
            <div className="pgs">
              <Ctl name={say`上一页`} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {G.l}
              </Ctl>
              <span>
                {page} / {pdf.numPages}
              </span>
              <Ctl name={say`下一页`} disabled={page >= pdf.numPages} onClick={() => setPage(page + 1)}>
                {G.r}
              </Ctl>
            </div>
          )}
        </div>
        <div>
          {plainNote && (
            <p className={'pnote' + (reading ? '' : ' late')} role="status">
              {plainNote}
            </p>
          )}
          {problem && (
            <p className="pnote late" role="alert">
              {heard(problem)}
            </p>
          )}
          {notes.map(note => (
            <p className="pnote" key={note}>
              {heard(note)}
            </p>
          ))}
          {rows.length > 0 && (
            <div className="grid6">
              {CHECK_FIELDS.map(field => (
                <small key={field}>{NAMES[field]()}</small>
              ))}
              {rows.map(row => {
                const wrong = wrongFields(row)
                return (
                  <div className="cells" key={row.id}>
                    {CHECK_FIELDS.map(field => {
                      const bad = wrong.includes(field)
                      return (
                        <input
                          key={field}
                          className={bad ? 'bad' : ''}
                          value={row[field]}
                          maxLength={field === 'place' ? 500 : 300}
                          aria-label={NAMES[field]() + (row.title ? say`，` + row.title : '')}
                          aria-invalid={bad || undefined}
                          placeholder={bad ? say`补上` : recognised ? '' : NAMES[field]()}
                          title={row[field].length > 8 ? row[field] : undefined}
                          onChange={event => change(row.id, field, event.target.value)}
                        />
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
          {!reading && pdf && rows.length < MAX_ROWS && (
            <button type="button" className="row add" onClick={() => setRows(all => [...all, newRow()])}>
              <Mark colour="">{G.plus}</Mark>
              <b>{say`加一节课`}</b>
            </button>
          )}
          {untimed.length > 0 && (
            <div className="unt">
              <p>{say`没有固定时间的课，可以当待办导入`}</p>
              {untimed.map(item => (
                <button
                  type="button"
                  className="line sw"
                  role="switch"
                  aria-checked={item.on}
                  key={item.id}
                  title={item.description}
                  onClick={() =>
                    setUntimed(all => all.map(other => (other.id === item.id ? { ...other, on: !other.on } : other)))
                  }
                >
                  <span>{item.title}</span>
                  <i />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
