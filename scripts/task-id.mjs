#!/usr/bin/env node
// Claims task IDs from docs/progress/task-index.md so two sessions never guess
// the same number. Usage:
//   node scripts/task-id.mjs next
//   node scripts/task-id.mjs claim --title "Short title" --slug short-slug [--branch name]
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const INDEX_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'progress', 'task-index.md')
const ROW = /^\|\s*DW-(\d{3,})\s*\|/

/** Task numbers listed in the index, in file order. */
export function listedIds(text) {
  return text
    .split(/\r?\n/)
    .map(line => ROW.exec(line))
    .filter(Boolean)
    .map(match => Number(match[1]))
}

export function formatId(number) {
  return 'DW-' + String(number).padStart(3, '0')
}

export function nextId(text) {
  const ids = listedIds(text)
  return formatId(ids.length ? Math.max(...ids) + 1 : 1)
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Returns the index text with one new row, and the paths the task should use. */
export function claim(text, { title, slug, date, branch }) {
  if (!title || /[|\r\n]/.test(title) || title.length > 100)
    throw new Error('title must be 1-100 characters without | or line breaks')
  if (!SLUG.test(slug || '') || slug.length > 60) throw new Error('slug must be lowercase words joined by -')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date must be YYYY-MM-DD')
  const id = nextId(text)
  const lower = id.toLowerCase()
  const record = `${date}-${lower}-${slug}.md`
  const taskBranch = branch || `${lower}-${slug}`
  const row = `| ${id} | ${date} | ${title} | ${taskBranch} | ${record} | open |`
  const next = text.replace(/\s*$/, '') + '\n' + row + '\n'
  return { id, record: `docs/progress/${record}`, branch: taskBranch, text: next }
}

function argument(args, name) {
  const at = args.indexOf('--' + name)
  return at >= 0 ? args[at + 1] : undefined
}

function main(args) {
  const text = readFileSync(INDEX_PATH, 'utf8')
  if (args[0] === 'next') {
    console.log(nextId(text))
    return
  }
  if (args[0] !== 'claim') throw new Error('usage: task-id.mjs next | claim --title "..." --slug ... [--branch ...]')
  const today = new Date().toLocaleDateString('sv-SE')
  const result = claim(text, {
    title: argument(args, 'title'),
    slug: argument(args, 'slug'),
    branch: argument(args, 'branch'),
    date: today
  })
  writeFileSync(INDEX_PATH + '.tmp', result.text)
  renameSync(INDEX_PATH + '.tmp', INDEX_PATH)
  console.log(`${result.id}\nbranch: ${result.branch}\nrecord: ${result.record}`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
