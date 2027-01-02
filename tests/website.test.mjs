import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { pages, RELEASE } from '../marketing/pages.mjs'

const site = new URL('../marketing/site/', import.meta.url)
const html = Object.fromEntries(pages)
const links = text => [...text.matchAll(/(?:href|src|srcset)="([^"]+)"/g)].map(([, link]) => link)

test('every link inside the website leads somewhere', () => {
  for (const [file, text] of pages)
    for (const link of links(text).filter(link => !link.startsWith('https://'))) {
      const [path, part] = link.split('#'),
        to = path ? posix.join(posix.dirname(file), path, path.endsWith('/') ? 'index.html' : '') : file
      assert.ok(to in html || existsSync(new URL(to, site)), `${file}: ${link}`)
      if (part) assert.ok(html[to].includes(`id="${part}"`), `${file}: ${link}`)
    }
})

test('the website loads nothing from elsewhere and offers one version', () => {
  assert.ok(RELEASE.file.includes(`/v${RELEASE.version}/Dayweave-Setup-${RELEASE.version}-`))
  assert.ok(RELEASE.notes.endsWith('/v' + RELEASE.version))
  for (const [file, text] of pages) {
    assert.match(text, /default-src 'none'/, file)
    assert.doesNotMatch(text, /(?:src|srcset)="https?:/, file)
    for (const [version] of text.matchAll(/\b0\.\d+\.\d+\b/g)) assert.equal(version, RELEASE.version, file)
  }
  for (const name of ['site.css', 'desk.js']) assert.doesNotMatch(readFileSync(new URL(name, site), 'utf8'), /https?:/)
})

test('the English pages are in English', () => {
  for (const [file, text] of pages.filter(([file]) => file.startsWith('en/')))
    assert.deepEqual(text.replace('>中文<', '').match(/\p{Script=Han}+/gu), null, file)
})
