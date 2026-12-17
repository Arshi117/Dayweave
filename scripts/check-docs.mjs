#!/usr/bin/env node
// Documentation gate, run by `npm run check`. Keeps the agent contract small,
// the task index consistent with the records, and relative links resolvable.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listedIds } from './task-id.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const LIMITS = { agents: 90, profile: 60, claude: 5 }

/** Relative link targets in Markdown text, without anchors; external links are skipped. */
export function relativeLinks(text) {
  const links = []
  const pattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  const withoutCode = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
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
