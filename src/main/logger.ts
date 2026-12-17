import { appendFileSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { redactFields } from '../shared/redact'

// Structured JSON-lines log for the main process. Records are redacted before
// they reach the console or disk; see docs/architecture/0003-diagnostics-logging.md.

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export interface LogRecord {
  time: string
  level: LogLevel
  event: string
  [field: string]: unknown
}

export const LOG_FILE_NAME = 'main.log'
const MAX_BYTES = 1_000_000

let file: string | null = null
let writes = 0

/** Start writing to `<directory>/logs/main.log`, keeping one rotated backup. */
export function initLogging(directory: string): string {
  const folder = join(directory, 'logs')
  mkdirSync(folder, { recursive: true })
  file = join(folder, LOG_FILE_NAME)
  return folder
}

export function formatRecord(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
  now = new Date()
): LogRecord {
  const { time: _time, level: _level, event: _event, ...safe } = redactFields(fields) as Record<string, unknown>
  // Reserved keys always describe the record itself, never a caller's field.
  return { time: now.toISOString(), level, event, ...safe }
}

function rotate(target: string) {
  // Checking every write would cost a stat per line; logging volume is low.
  if (++writes % 50 !== 1) return
  try {
    if (statSync(target).size < MAX_BYTES) return
    rmSync(target + '.1', { force: true })
    renameSync(target, target + '.1')
  } catch {
    /* A missing file needs no rotation. */
  }
}

function write(level: LogLevel, event: string, fields?: Record<string, unknown>) {
  let line: string
  try {
    line = JSON.stringify(formatRecord(level, event, fields))
  } catch {
    line = JSON.stringify({ time: new Date().toISOString(), level, event, note: 'fields could not be serialized' })
  }
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  // The Node test runner sets NODE_TEST_CONTEXT; expected failures there stay out of test output.
  if (!process.env.NODE_TEST_CONTEXT && (level !== 'debug' || process.env.DAYWEAVE_DEV === '1')) sink(line)
  if (!file) return
  try {
    rotate(file)
    appendFileSync(file, line + '\n', 'utf8')
  } catch {
    /* Diagnostics must never break the application. */
  }
}

export const log = {
  debug: (event: string, fields?: Record<string, unknown>) => write('debug', event, fields),
  info: (event: string, fields?: Record<string, unknown>) => write('info', event, fields),
  warn: (event: string, fields?: Record<string, unknown>) => write('warn', event, fields),
  error: (event: string, fields?: Record<string, unknown>) => write('error', event, fields)
}
