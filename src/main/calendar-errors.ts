export type CalendarErrorCode =
  | 'invalid-url'
  | 'page-url'
  | 'http'
  | 'html'
  | 'format'
  | 'parse'
  | 'recurrence'
  | 'events'
  | 'size'
  | 'redirect'
  | 'storage'
  | 'network'
  | 'timeout'

export class CalendarImportError extends Error {
  readonly code: CalendarErrorCode
  readonly detail: string
  constructor(code: CalendarErrorCode, detail = '') {
    super(code)
    this.code = code
    this.detail = detail
  }
}

// Only controlled error codes may reach the UI. Network errors can contain a private feed address.
export function calendarErrorMessage(error: unknown, timedOut: boolean): string {
  if (timedOut) return '服务器没有回应'
  if (error instanceof CalendarImportError) {
    switch (error.code) {
      case 'invalid-url':
        return '链接不完整，请复制从 https:// 开始的整段'
      case 'page-url':
        return '这是网页，不是日历链接。Google 日历请直接登录'
      case 'http': {
        if (error.detail === '401' || error.detail === '403') return '没有权限读取，请检查账号，或下载文件再导入'
        if (error.detail === '404' || error.detail === '410') return '链接已经失效，请重新复制'
        if (error.detail === '429') return '读得太频繁，过一会儿再试'
        return '服务器没有回应'
      }
      case 'html':
        return '这是网页，不是日历链接'
      case 'format':
        return '链接里不是日历，也不是 PDF 课表'
      case 'parse':
        return '日历内容读不懂，请重新导出一次'
      case 'recurrence':
        return '日历里有每分钟重复的日程，读不了'
      case 'events':
        return '日程太多，最多 5000 项'
      case 'size':
        return '文件太大：日历 8 MB、PDF 20 MB 以内'
      case 'redirect':
        return '链接已经失效，请重新复制'
      case 'storage':
        return '没存上，请再试一次'
    }
  }
  const value = error as { message?: unknown; code?: unknown; cause?: { code?: unknown } } | null
  const raw = [value?.code, value?.cause?.code, value?.message].filter(item => typeof item === 'string').join(' ')
  if (/\b(?:ERR_NAME_NOT_RESOLVED|ENOTFOUND)\b/.test(raw)) return '找不到这个网站，请检查链接'
  if (/\b(?:ERR_CERT_[A-Z_]+|ERR_SSL_[A-Z_]+)\b/.test(raw)) return '这个网站不安全，请下载文件再导入'
  return connectionMessage(error)
}
/** For an error nobody named: the network, or something unexpected that must not be called the network. */
export function connectionMessage(error: unknown): string {
  const value = error as { message?: unknown; code?: unknown; reason?: unknown; cause?: { code?: unknown } } | null
  const raw = [value?.code, value?.cause?.code, value?.message].filter(item => typeof item === 'string').join(' ')
  return value?.reason === 'network' ||
    /\bERR_[A-Z_]+|\b(?:ENOTFOUND|EAI_AGAIN|ENETUNREACH|ETIMEDOUT|ECONN[A-Z]+)\b|fetch failed/.test(raw)
    ? '没有网络'
    : '没读出来'
}

/** Says as well that the last good content stays, where there is nothing for the user to do. */
export const whileLastShows = (message: string, hasLast: boolean) =>
  hasLast && /^(?:没有网络|服务器没有回应|没读出来)$/.test(message) ? message + '，先显示上次的内容' : message
