import type { SubscriptionSnapshot } from './focus'

export interface ImportLink {
  provider: 'google' | 'ticktick' | 'microsoft' | 'calendar'
  mode: 'feed' | 'account'
  label: string
}
export interface CalendarLinkSource {
  id: string
  provider: 'ical' | 'ticktick'
  kind?: 'feed' | 'file'
  snapshot: SubscriptionSnapshot
}
export interface CalendarLinksState {
  sources: CalendarLinkSource[]
  error: string
}
export interface CalendarLinkResult extends CalendarLinksState {
  addedId?: string
  pdf?: { name: string; base64: string }
}

// Validate only the address here. Whether a valid URL returns a supported
// calendar/PDF is checked after reading it, not guessed from the hostname.
export function importLinkInputError(value: string): string {
  const address = value.trim()
  if (!address) return '先粘贴一个链接'
  if (address.length > 8192) return '链接太长，请重新复制'
  if (/\s/.test(address)) return '链接里有空格，请只粘贴一个链接'
  if (!/^[a-z][a-z0-9+.-]*:/i.test(address))
    return /^(?:www\.|[^/]+\.[a-z]{2,}(?:[/?#]|$))/i.test(address)
      ? '链接不完整，请复制从 https:// 开始的整段'
      : '链接不完整，请复制从 https:// 开始的整段'
  let url: URL
  try {
    url = new URL(address.replace(/^webcal:/i, 'https:'))
  } catch {
    return '链接不完整，请复制从 https:// 开始的整段'
  }
  if (url.protocol === 'http:') return '只支持 https 链接，也可以下载文件再导入'
  if (url.protocol !== 'https:') return '只支持 https 链接，也可以下载文件再导入'
  if (!/^(?:https|webcal):\/\//i.test(address)) return '链接不完整，请复制从 https:// 开始的整段'
  if (url.username || url.password) return '链接里带着密码，请换一个不带密码的'
  return ''
}

// Host boundaries prevent lookalike domains from being treated as account links.
export function identifyImportLink(value: string): ImportLink | null {
  if (importLinkInputError(value)) return null
  try {
    const url = new URL(value.trim().replace(/^webcal:/i, 'https:'))
    if (url.protocol !== 'https:' || url.username || url.password || value.length > 8192) return null
    const host = url.hostname.toLowerCase(),
      path = url.pathname.toLowerCase()
    if (host === 'calendar.google.com' || (host === 'www.google.com' && path.startsWith('/calendar'))) {
      return { provider: 'google', mode: path.startsWith('/calendar/ical/') ? 'feed' : 'account', label: 'Google 日历' }
    }
    if (
      host === 'ticktick.com' ||
      host.endsWith('.ticktick.com') ||
      host === 'dida365.com' ||
      host.endsWith('.dida365.com')
    ) {
      // An ordinary app/share page is not an outgoing calendar feed.
      const feed = path.includes('/calendar/') || path.includes('/ical/') || path.endsWith('.ics')
      return { provider: 'ticktick', mode: feed ? 'feed' : 'account', label: 'TickTick' }
    }
    if (['to-do.office.com', 'to-do.live.com', 'todo.microsoft.com', 'to-do.microsoft.com'].includes(host))
      return { provider: 'microsoft', mode: 'account', label: 'Microsoft To Do' }
    return { provider: 'calendar', mode: 'feed', label: '日历订阅' }
  } catch {
    return null
  }
}
