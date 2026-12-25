import test from 'node:test'
import assert from 'node:assert/strict'
import { identifyImportLink, importLinkInputError } from '../src/shared/import-links.ts'
import { CalendarImportError, calendarErrorMessage } from '../src/main/calendar-errors.ts'

test('address validation distinguishes typos, incomplete links and unsupported schemes without echoing input', () => {
  for (const value of [
    'https://school.example/calendar',
    'webcal://school.example/feed.ics',
    ' https://school.example/export?type=pdf '
  ]) {
    assert.equal(importLinkInputError(value), '')
    assert.ok(identifyImportLink(value))
  }
  for (const [value, reason] of [
    ['', /先粘贴/],
    ['不是链接', /不完整/],
    ['https://', /不完整/],
    ['https:school.example', /不完整/],
    ['school.example/calendar.ics', /链接不完整/],
    ['https://school.example/a https://school.example/b', /有空格/],
    ['http://school.example/', /只支持 https/],
    ['ftp://school.example/calendar.ics', /只支持 https/],
    ['file:///private/calendar.ics', /只支持 https/],
    ['https://user:secret@school.example/', /带着密码/],
    ['https://school.example/' + 'a'.repeat(8192), /太长/]
  ]) {
    const error = importLinkInputError(value)
    assert.match(error, reason)
    assert.equal(identifyImportLink(value), null)
    assert.ok(!error.includes('secret'))
  }
})
test('valid account links remain separate from feed content detection', () => {
  assert.equal(identifyImportLink('https://calendar.google.com/calendar/u/0/r').mode, 'account')
  assert.equal(identifyImportLink('https://calendar.google.com/calendar/ical/a/basic.ics').mode, 'feed')
  assert.equal(identifyImportLink('https://to-do.microsoft.com/tasks').provider, 'microsoft')
  assert.equal(identifyImportLink('https://calendar.google.com.lookalike.example/calendar').provider, 'calendar')
  assert.equal(identifyImportLink('https://school.example/opaque-download').mode, 'feed')
})
test('feedback separates unsupported content, missing links, permissions and network failures', () => {
  const feedback = (code, detail) => calendarErrorMessage(new CalendarImportError(code, detail), false)
  assert.match(feedback('html'), /这是网页/)
  assert.match(feedback('format'), /不是日历/)
  assert.match(feedback('http', '404'), /已经失效/)
  assert.match(feedback('http', '403'), /没有权限/)
  assert.match(calendarErrorMessage({ code: 'ENOTFOUND' }, false), /找不到这个网站/)
  assert.match(calendarErrorMessage({ code: 'ERR_CERT_DATE_INVALID' }, false), /不安全/)
  assert.match(calendarErrorMessage(new Error('https://school.example/private-token'), false), /^没读出来$/)
  assert.equal(calendarErrorMessage(new Error('net::ERR_INTERNET_DISCONNECTED'), false), '没有网络')
  assert.ok(!calendarErrorMessage(new Error('https://school.example/private-token'), false).includes('private-token'))
  assert.match(calendarErrorMessage(new Error(), true), /没有回应/)
})
