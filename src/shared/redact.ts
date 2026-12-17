// Diagnostics must never carry private feed addresses, OAuth material or the
// user's identity. Every log record passes through these helpers.

const SENSITIVE_KEY =
  /^(url|href|address|link|token|access_?token|refresh_?token|id_?token|secret|client_?secret|password|authorization|cookie|text|content|body)$/i

export function redactText(value: string): string {
  return value
    .replace(
      /\b(https?|webcals?|wss?):\/\/([^\s/"'<>?#]+)[^\s"'<>]*/gi,
      (_match, scheme: string, host: string) =>
        scheme.toLowerCase() + '://' + host.replace(/^[^@]*@/, '') + '/<redacted>'
    )
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer <redacted>')
    .replace(
      /\b(access_token|refresh_token|id_token|client_secret|token|password)(["']?\s*[:=]\s*["']?)[^\s"'&,}]+/gi,
      '$1$2<redacted>'
    )
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\s"']+/gi, '$1<user>')
    .replace(/(\/(?:Users|home)\/)[^/\s"']+/g, '$1<user>')
}

export interface RedactedError {
  name: string
  message: string
  code?: string
  stack?: string
}

export function redactError(error: unknown): RedactedError | string {
  if (!(error instanceof Error)) return redactText(typeof error === 'string' ? error : safeString(error))
  const code = (error as { code?: unknown }).code
  return {
    name: error.name,
    message: redactText(error.message),
    ...(typeof code === 'string' || typeof code === 'number' ? { code: String(code) } : {}),
    ...(error.stack ? { stack: redactText(error.stack.split('\n').slice(0, 8).join('\n')) } : {})
  }
}

// Produce a JSON-safe, size-bounded copy with secrets removed.
export function redactFields(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value
  if (typeof value === 'string') return redactText(value.length > 2000 ? value.slice(0, 2000) + '…' : value)
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Error) return redactError(value)
  if (depth >= 4) return '<nested>'
  if (Array.isArray(value)) return value.slice(0, 50).map(item => redactFields(item, depth + 1))
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>).slice(0, 50)) {
      result[key] =
        SENSITIVE_KEY.test(key) && item !== undefined && item !== null ? '<redacted>' : redactFields(item, depth + 1)
    }
    return result
  }
  return undefined
}

function safeString(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}
