import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { ENGLISH } from '../src/shared/english.ts'
import { heard, language, named, readLanguage, say, setLanguage } from '../src/shared/language.ts'

// P-19: whatever the app says, it says in both languages. This reads the source, so a sentence
// that is added without its English fails here and not in front of somebody.
const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const files = (folder, end) =>
  readdirSync(new URL(folder, root), { recursive: true })
    .map(file => folder + String(file).replace(/\\/g, '/'))
    .filter(file => end.test(file))
const CHINESE = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/
const inEnglish = work => {
  setLanguage('en')
  try {
    return work()
  } finally {
    setLanguage('zh')
  }
}

/** Chinese that the app reads or keeps, and does not say; by file. */
const NOT_SAID = {
  'src/shared/days.ts': [
    '一',
    '二',
    '三',
    '四',
    '五',
    '六',
    '日',
    '天',
    '周',
    '月',
    ' 月 {} 日',
    '{} 月 {} 日',
    '{} 日',
    '{} 年 {} 月',
    '{} 年 {}'
  ],
  'src/shared/pdf-check.ts': ['天'],
  'src/shared/calendar-files.ts': ['单', '双'],
  // The words of the timetables of Chinese schools, and the names made from them.
  'src/shared/pdf-timetable.ts': [
    '一二三四五六日',
    '天',
    '日',
    '节次',
    '课表',
    '校区',
    '场地',
    '教师',
    '；',
    '[:：]([^/]+)'
  ],
  // The joined list of sources is not shown.
  'src/shared/imports.ts': ['、', '：'],
  'src/renderer/src/ui/glyphs.tsx': ['：'],
  'src/renderer/src/ui/Month.tsx': ['{} 年'],
  'src/renderer/src/ui/Settings.tsx': ['中文'],
  // Chinese and English stand beside each other, for `language::pick`.
  'src-tauri/src/shell/win/tray.rs': ['退出'],
  'src-tauri/src/sources/chooser.rs': ['日历或 PDF 课表'],
  'src-tauri/src/sources/login.rs': [
    '登录好了。可以关掉这个页面，回到 Dayweave。',
    '没有登录成功，请回到 Dayweave 看原因。'
  ],
  // The name of a file that comes without one.
  'src-tauri/src/sources/download.rs': ['课表.pdf'],
  // What Google calls an event it does not show.
  'src-tauri/src/sources/google.rs': ['忙碌']
}
/** Every text with Chinese in the page's source: what it is, and whether `say` draws it. */
function textsOf(file) {
  const found = [],
    source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const visit = node => {
    let text
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)) text = node.text
    else if (ts.isTemplateExpression(node))
      text = [node.head.text, ...node.templateSpans.map(span => span.literal.text)].join('{}')
    if (text !== undefined && CHINESE.test(text)) {
      const tag = ts.isTaggedTemplateExpression(node.parent) ? node.parent.tag.getText() : ''
      found.push({
        text: text.trim() === '' ? text : ts.isJsxText(node) ? text.trim() : text,
        said: tag === 'say',
        jsx: ts.isJsxText(node)
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}
const page = ['src/shared/', 'src/renderer/src/', 'src/tauri/']
  .flatMap(folder => files(folder, /\.tsx?$/))
  .filter(file => !/english\.ts$|language\.ts$|made-up\.ts$|ui-preview\.ts$/.test(file))
/** What Rust says: the texts of the code, not of its tests and comments. */
const rust = files('src-tauri/src/', /\.rs$/)
  .filter(file => !file.endsWith('tests.rs'))
  .flatMap(file =>
    read(file)
      .split(/\n\s*#\[cfg\(test\)\]\s*\n\s*mod tests/)[0]
      .split('\n')
      .filter(line => !/^\s*\/\//.test(line))
      .flatMap(line => [...line.matchAll(/"((?:[^"\\]|\\.)*)"/g)])
      .map(([, text]) => ({ file, text: text.replace(/\{\w*\}/g, '{}') }))
      .filter(({ text }) => CHINESE.test(text))
  )

test('everything the page says has its English', () => {
  const missing = []
  for (const file of page)
    for (const { text, said, jsx } of textsOf(file)) {
      if (NOT_SAID[file]?.includes(text) && !said) continue
      const known =
        Object.hasOwn(ENGLISH, text) ||
        inEnglish(() => heard(text.replaceAll('{}', '7'))) !== text.replaceAll('{}', '7')
      if (jsx || !known || (said && !Object.hasOwn(ENGLISH, text))) missing.push(`${file}: ${text}`)
    }
  assert.deepEqual(missing, [])
})
test('what the page draws goes through say or heard: in its components no Chinese stands alone', () => {
  const messages = /^(App|useSources|ui\/(Sources|PdfCheck))\.tsx?$/
  const alone = page
    .filter(file => file.startsWith('src/renderer/') && !messages.test(file.slice('src/renderer/src/'.length)))
    .flatMap(file =>
      textsOf(file)
        .filter(({ text, said }) => !said && !NOT_SAID[file]?.includes(text))
        .map(({ text }) => `${file}: ${text}`)
    )
  assert.deepEqual(alone, [])
})
test('everything Rust says has its English', () => {
  assert.ok(rust.length > 60, 'the texts are found')
  const missing = rust
    .filter(({ file, text }) => !NOT_SAID[file]?.includes(text))
    .filter(({ text }) => CHINESE.test(inEnglish(() => heard(text.replaceAll('{}', '7')))))
  // A name and what went wrong there, tested below, and `while_last_shows`, which joins two: each of its
  // three has an entry as a whole.
  assert.deepEqual(missing.map(({ text }) => text).sort(), ['{}，先显示上次的内容', '{}：{}', '{}：{}'].sort())
  const first = /matches!\(words, ([^)]*)\)/.exec(read('src-tauri/src/sources/words.rs'))[1].match(/[^"| ]+/g)
  for (const words of first) assert.ok(Object.hasOwn(ENGLISH, words + '，先显示上次的内容'), words)
})
test('the English has as many values, no Chinese, and nothing that is not used', () => {
  const used = new Set([...page.flatMap(textsOf).map(({ text }) => text), ...rust.map(({ text }) => text)])
  for (const [key, entry] of Object.entries(ENGLISH)) {
    const count = key.split('{}').length - 1,
      values = Array.from({ length: count }, (_, index) => String(index + 2))
    const text = typeof entry === 'function' ? entry(...values) : entry
    assert.ok(!CHINESE.test(text), key)
    if (typeof entry === 'string') assert.equal(entry.split('{}').length - 1, count, key)
    else for (const value of values) if (!key.includes('（星期')) assert.ok(text.includes(value), key)
  }
  const unused = Object.keys(ENGLISH).filter(key => !used.has(key) && !key.endsWith('，先显示上次的内容'))
  assert.deepEqual(unused, [])
})
test('a sentence follows the language, a message also after it was made', () => {
  assert.equal(language(), 'zh')
  assert.equal(say`还有 ${3} 项`, '还有 3 项')
  const message = '最多选 20 个，先去掉一个'
  assert.equal(heard(message), message)
  inEnglish(() => {
    assert.equal(say`还有 ${3} 项`, '3 more')
    assert.equal(say`${1} 天前`, '1 day ago')
    assert.equal(say`${2} 天前`, '2 days ago')
    assert.equal(heard(message), 'At most 20. Take one away first')
    assert.equal(
      heard('线性代数（星期三，第1-6节）跨度较长，时间包含课间或午间间隔，请核对是否需要拆分。').slice(0, 24),
      '线性代数 (Wed, periods 1-6) '
    )
    assert.equal(heard('课程：秋：服务器没有回应'), '课程：秋: The server does not answer')
    assert.equal(
      heard('任务：待办太多：最多 20 个清单、5000 项'),
      '任务: Too many tasks: at most 20 lists and 5000 tasks'
    )
    assert.equal(heard(''), '')
    assert.equal(heard('toString'), 'toString')
  })
})
test('a name somebody wrote is never translated', () =>
  inEnglish(() => {
    assert.equal(named('未命名日程'), 'Untitled event')
    for (const name of ['取消', '日历', '完成', '还有 3 项']) assert.equal(named(name), name)
  }))
test('the language is the one that was picked, else that of Windows', () => {
  assert.equal(readLanguage('en', 'zh-CN'), 'en')
  assert.equal(readLanguage('zh', 'en-US'), 'zh')
  for (const kept of [null, 'de', 1, {}]) {
    assert.equal(readLanguage(kept, 'zh-CN'), 'zh')
    assert.equal(readLanguage(kept, 'zh-Hant-TW'), 'zh')
    assert.equal(readLanguage(kept, 'de-DE'), 'en')
  }
})
