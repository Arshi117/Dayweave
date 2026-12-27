#!/usr/bin/env node
// Writes THIRD_PARTY_NOTICES.md anew: everything that is inside the installed app, with its licences,
// from the packages themselves. Run it when a dependency of the app changes. Needs Rust.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rust } from './cargo.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const parts = []
/** What the page is bundled from; the rest of node_modules only builds and checks. */
for (const name of ['react', 'react-dom', 'scheduler', 'pdfjs-dist']) {
  const folder = join(root, 'node_modules', name),
    { version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
  parts.push({ name, version, license, folder })
}
const { cargo, env } = rust()
const ask = args =>
  execFileSync(cargo, args, { cwd: join(root, 'src-tauri'), env, encoding: 'utf8', maxBuffer: 1 << 28 })
const target = /^host: (.*)$/m.exec(ask(['-vV']))[1].trim()
const linked = new Set(
  ask(['tree', '--locked', '--edges', 'normal', '--target', target, '--prefix', 'none', '--format', '{p}'])
    .split(/\r?\n/)
    .map(line => line.replace(/ \((proc-macro|\*)\)/g, '').trim())
    .filter(Boolean)
)
const { packages } = JSON.parse(ask(['metadata', '--locked', '--format-version', '1', '--filter-platform', target]))
for (const { name, version, license, license_file, manifest_path } of packages) {
  if (name === 'dayweave' || !linked.has(`${name} v${version}`)) continue
  parts.push({ name, version, license: license ?? license_file, folder: join(manifest_path, '..') })
}

// PDF.js carries tables, fonts and decoders of others, each folder with its licences.
for (const name of ['cmaps', 'standard_fonts', 'wasm'])
  parts.push({
    name: `pdfjs-dist/${name}`,
    version: '',
    license: 'see its texts',
    folder: join(root, 'node_modules/pdfjs-dist', name)
  })

const texts = new Map()
const lists = parts
  .sort((a, b) => a.name.localeCompare(b.name, 'en') || a.version.localeCompare(b.version, 'en'))
  .map(({ name, version, license, folder }) => {
    const own = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : []
    const files = own.filter(file => file.isFile() && /^(licen[cs]e|copying|notice|unlicense)/i.test(file.name))
    const numbers = files.map(file => {
      const text = readFileSync(join(folder, file.name), 'utf8').replace(/\r\n/g, '\n').trim()
      if (!texts.has(text)) texts.set(text, texts.size + 1)
      return texts.get(text)
    })
    const where = [...new Set(numbers)].map(number => `[${number}]`).join(' ')
    return `- ${(name + ' ' + version).trim()}: ${license ?? 'see its text'}${where ? ' ' + where : ''}`
  })
writeFileSync(
  join(root, 'THIRD_PARTY_NOTICES.md'),
  [
    '# Third-party software in Dayweave',
    '',
    'Written by `scripts/notices.mjs` from the packages themselves. A number in brackets is a text below; where there',
    'is none, the package comes without one and the named licence applies. The installer is made with NSIS',
    '(zlib/libpng licence).',
    '',
    ...lists,
    '',
    ...[...texts].flatMap(([text, number]) => [
      `## [${number}]`,
      '',
      '```text',
      text.replaceAll('```', "'''"),
      '```',
      ''
    ])
  ].join('\n')
)
console.log(lists.length + ' packages, ' + texts.size + ' texts')
