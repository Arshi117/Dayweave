#!/usr/bin/env node
// Documentation gate, run by `npm run check`. Keeps the agent contract small,
// the task index consistent with the records, and relative links resolvable.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listedIds } from './task-id.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const LIMITS = { agents: 90, profile: 60, claude: 5 }

// A fenced block opens and closes with ``` at the start of a line, so inline
// backticks inside prose never start one.
export const FENCE = /^```[\s\S]*?^```[^\n]*$/gm

/** Relative link targets in Markdown text, without anchors; external links are skipped. */
export function relativeLinks(text) {
  const links = []
  const pattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  const withoutCode = text.replace(FENCE, '').replace(/`[^`\n]*`/g, '')
  for (const match of withoutCode.matchAll(pattern)) {
    const target = match[1]
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue
    links.push(decodeURIComponent(target.split('#')[0]))
  }
  return links
}

export const RECORD = /^(\d{4}-\d{2}-\d{2})-dw-(\d{3,})-[a-z0-9-]+\.md$/

/** Problems between record file names and the task index text. */
export function indexProblems(indexText, recordNames) {
  const problems = []
  const ids = listedIds(indexText)
  const seen = new Set()
  for (const id of ids) {
    if (seen.has(id)) problems.push(`task-index lists DW-${String(id).padStart(3, '0')} twice`)
    seen.add(id)
  }
  for (const name of recordNames) {
    const match = RECORD.exec(name)
    if (!match) {
      problems.push(`progress record name ${name} is not YYYY-MM-DD-dw-NNN-<slug>.md`)
      continue
    }
    if (!seen.has(Number(match[2]))) problems.push(`progress record ${name} has no row in task-index.md`)
    if (!indexText.includes(name)) problems.push(`task-index.md does not link ${name}`)
  }
  return problems
}

// Check 7 of the init-project document-authority check, ported from Python.
// Folder under docs/ -> types allowed there; subfolders included, the longest match wins.
export const FRONTMATTER_FOLDERS = {
  intent: ['intent'],
  product: ['product', 'product-spec'],
  architecture: ['architecture'],
  'architecture/prototype': ['experiment'],
  progress: ['progress']
}
export const FRONTMATTER_STATUSES = {
  intent: ['proposed', 'confirmed', 'compiled', 'superseded'],
  product: ['proposed', 'approved', 'superseded'],
  'product-spec': ['proposed', 'approved', 'superseded'],
  architecture: ['proposed', 'accepted', 'superseded'],
  experiment: ['supports', 'refutes', 'inconclusive', 'not tested'],
  progress: ['in progress', 'done']
}
export const FRONTMATTER_REQUIRED = ['type', 'status', 'date', 'task', 'scope', 'topics']
export const FRONTMATTER_SKIP_NAMES = new Set(['README.md', 'current-status.md', 'task-index.md'])
// Repo-relative paths of documents written before this check existed. Only ever remove entries.
export const FRONTMATTER_BASELINE = new Set([
  'docs/architecture/0001-process-boundaries-and-ipc.md',
  'docs/architecture/0002-local-data-and-secrets.md',
  'docs/architecture/0003-diagnostics-logging.md',
  'docs/architecture/0004-module-boundaries.md',
  'docs/architecture/0005-renderer-content-security-policy.md',
  'docs/product/2026-12-05-instructor-review.md',
  'docs/product/2026-12-17-product-v1.md',
  'docs/progress/2026-12-05-dw-001-engineering-baseline.md',
  'docs/progress/2026-12-05-dw-012-renderer-csp.md',
  'docs/progress/2026-12-05-dw-013-s0-baseline-and-sketches.md',
  'docs/progress/2026-12-06-dw-004-s1-strip-card.md',
  'docs/progress/2026-12-06-dw-005-s2-detail-panel.md',
  'docs/progress/2026-12-06-dw-006-s3-connections-list.md',
  'docs/progress/2026-12-06-dw-007-s4-calendar-week.md',
  'docs/progress/2026-12-06-dw-008-s5-resize-edges.md',
  'docs/progress/2026-12-06-dw-009-s6-logo-and-website.md',
  'docs/progress/2026-12-06-dw-010-flip-back-on-blank-click.md',
  'docs/progress/2026-12-07-dw-011-task-tray-without-filters.md',
  'docs/progress/2026-12-16-dw-002-module-boundaries.md',
  'docs/progress/2026-12-17-dw-003-root-tidy.md',
  'docs/progress/2026-12-17-dw-014-merge-design-branch.md',
  'docs/progress/2026-12-17-dw-015-engineering-skeleton.md',
  'docs/progress/2026-12-17-dw-016-format-and-lint.md',
  'docs/progress/2026-12-17-dw-017-split-large-files.md',
  'docs/progress/2026-12-17-dw-018-product-decisions.md',
  'docs/progress/2026-12-18-dw-019-readme-card.md'
])
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const TASK_INDEX = 'docs/progress/task-index.md'

function unquote(value) {
  value = value.trim()
  if (value.length >= 2 && value[0] === value[value.length - 1] && `'"`.includes(value[0])) return value.slice(1, -1)
  return value
}

/** Returns { fields, body } of a leading --- block; throws if absent or unreadable. */
export function parseFrontmatter(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (!lines.length || lines[0].trim() !== '---')
    throw new Error('missing frontmatter: the file must start with a --- block')
  const fields = {}
  let key = null
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '---') return { fields, body: lines.slice(i + 1) }
    if (!line.trim()) continue
    const item = /^\s*-\s+(.*)$/.exec(line)
    if (item && key && Array.isArray(fields[key])) {
      fields[key].push(unquote(item[1]))
      continue
    }
    const pair = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
    if (!pair) throw new Error(`unreadable frontmatter line ${i + 1}: ${line.trim()}`)
    key = pair[1]
    const value = pair[2].trim()
    if (value.startsWith('[') && value.endsWith(']'))
      fields[key] = value
        .slice(1, -1)
        .split(',')
        .filter(v => v.trim())
        .map(unquote)
    else if (value === '') fields[key] = []
    else fields[key] = unquote(value)
  }
  throw new Error('frontmatter is not closed by a --- line')
}

/** Task IDs in the first column of the task index table. */
export function taskIds(indexText) {
  const ids = new Set()
  for (const line of indexText.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue
    const first = line
      .replace(/^\|+|\|+$/g, '')
      .split('|')[0]
      .trim()
    if (first && first !== 'ID' && !/^[-: ]+$/.test(first)) ids.add(first)
  }
  return ids
}

const present = value => (Array.isArray(value) ? value.length > 0 : Boolean(value))

/**
 * Problems in one document's frontmatter. `folder` is its FRONTMATTER_FOLDERS key,
 * `exists(target)` resolves a supersedes path from the document's folder.
 */
export function frontmatterProblems(text, { name, folder, knownTasks, exists }) {
  let parsed
  try {
    parsed = parseFrontmatter(text)
  } catch (error) {
    return [error.message]
  }
  const { fields, body } = parsed
  const problems = FRONTMATTER_REQUIRED.filter(k => !present(fields[k])).map(k => `missing key ${k}`)
  const { type: kind, status, date, task } = fields
  const allowedTypes = FRONTMATTER_FOLDERS[folder]
  if (present(kind) && !allowedTypes.includes(kind))
    problems.push(`type ${kind} not allowed in docs/${folder}/ (use ${[...allowedTypes].sort().join(', ')})`)
  const allowed = FRONTMATTER_STATUSES[kind]
  if (present(status) && allowed && !allowed.includes(status))
    problems.push(`status ${status} not allowed for ${kind} (use ${[...allowed].sort().join(', ')})`)
  if (present(date) && !(typeof date === 'string' && ISO_DATE.test(date)))
    problems.push(`date ${date} is not YYYY-MM-DD`)
  const named = /^(\d{4}-\d{2}-\d{2})-/.exec(name)
  if (named && typeof date === 'string' && ISO_DATE.test(date) && named[1] !== date)
    problems.push(`date ${date} differs from the file name's ${named[1]}`)
  if (present(task) && knownTasks && !knownTasks.has(task)) problems.push(`task ${task} is not in ${TASK_INDEX}`)
  if (present(fields.topics) && !Array.isArray(fields.topics)) problems.push('topics must be a list, e.g. [setup]')
  if (status === 'superseded' && !present(fields.superseded_by)) problems.push('status superseded needs superseded_by')
  for (const link of ['supersedes', 'superseded_by']) {
    const target = fields[link]
    if (typeof target === 'string' && target && !exists(target)) problems.push(`${link} ${target} does not exist`)
  }
  if (kind === 'progress' && present(task)) {
    const heading = body.find(line => line.startsWith('# ')) || ''
    if (!heading.startsWith(`# ${task}`)) problems.push(`first heading must start with '# ${task}'`)
  }
  return problems
}

/** Frontmatter problems of every decision document and progress record under docs/. */
export function frontmatterFailures(root = ROOT) {
  const docs = join(root, 'docs')
  const indexPath = join(root, TASK_INDEX)
  const knownTasks = existsSync(indexPath) ? taskIds(readFileSync(indexPath, 'utf8')) : null
  const folders = Object.keys(FRONTMATTER_FOLDERS).sort((a, b) => b.length - a.length)
  const failures = []
  for (const path of markdownFiles(docs, []).sort()) {
    const rel = relative(root, path).split(sep).join('/')
    const under = relative(docs, path).split(sep).join('/')
    const folder = folders.find(f => under.startsWith(f + '/'))
    const name = basename(path)
    if (!folder || FRONTMATTER_SKIP_NAMES.has(name) || FRONTMATTER_BASELINE.has(rel)) continue
    const problems = frontmatterProblems(readFileSync(path, 'utf8'), {
      name,
      folder,
      knownTasks,
      exists: target => existsSync(resolve(dirname(path), target))
    })
    failures.push(...problems.map(p => `${rel}: ${p}`))
  }
  return failures
}

function lineCount(path) {
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .filter((line, index, all) => index < all.length - 1 || line).length
}

function markdownFiles(directory, skip) {
  const out = []
  for (const name of readdirSync(directory)) {
    const path = join(directory, name)
    if (skip.some(part => path.includes(part))) continue
    if (statSync(path).isDirectory()) out.push(...markdownFiles(path, skip))
    else if (name.endsWith('.md')) out.push(path)
  }
  return out
}

export function checkRepository(root = ROOT) {
  const problems = []
  const at = path => join(root, path)
  if (lineCount(at('AGENTS.md')) > LIMITS.agents) problems.push(`AGENTS.md is over ${LIMITS.agents} lines`)
  const claude = readFileSync(at('CLAUDE.md'), 'utf8')
  if (lineCount(at('CLAUDE.md')) > LIMITS.claude || !claude.includes('@AGENTS.md'))
    problems.push('CLAUDE.md must stay a thin pointer to @AGENTS.md')
  const profile = at('docs/agents/project-profile.md')
  if (lineCount(profile) > LIMITS.profile) problems.push(`project-profile.md is over ${LIMITS.profile} lines`)
  if (!/^verified: [0-9a-f]{7,} \(\d{4}-\d{2}-\d{2}\)$/m.test(readFileSync(profile, 'utf8')))
    problems.push('project-profile.md needs a "verified: <commit> (YYYY-MM-DD)" line')

  const records = readdirSync(at('docs/progress')).filter(name => /^\d{4}-/.test(name))
  problems.push(...indexProblems(readFileSync(at('docs/progress/task-index.md'), 'utf8'), records))

  const adrs = readdirSync(at('docs/architecture')).filter(name => /^\d{4}-.*\.md$/.test(name))
  const adrIndex = readFileSync(at('docs/architecture/README.md'), 'utf8')
  const numbers = new Set()
  for (const name of adrs) {
    const number = name.slice(0, 4)
    if (numbers.has(number)) problems.push(`ADR number ${number} is used twice`)
    numbers.add(number)
    if (!adrIndex.includes(name)) problems.push(`docs/architecture/README.md does not list ${name}`)
  }

  const files = [
    ...['AGENTS.md', 'README.md', 'CHANGELOG.md'].map(at),
    ...markdownFiles(at('docs'), [join('docs', 'evidence')])
  ]
  for (const file of files) {
    for (const link of relativeLinks(readFileSync(file, 'utf8'))) {
      if (!link) continue
      if (!existsSync(resolve(dirname(file), link))) problems.push(`${relative(root, file)} links to missing ${link}`)
    }
  }
  problems.push(...frontmatterFailures(root))
  return problems
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const problems = checkRepository()
  if (problems.length) {
    console.error('docs check failed:\n- ' + problems.join('\n- '))
    process.exit(1)
  }
  console.log('docs check passed')
}
