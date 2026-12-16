import { safeStorage } from 'electron'

// The only path for secrets at rest (ADR 0002). Callers check `canEncrypt()`
// first and fail with their own storage error; there is no plain-text fallback.
export const canEncrypt = (): boolean => safeStorage.isEncryptionAvailable()

export function encryptText(text: string): string {
  return safeStorage.encryptString(text).toString('base64')
}

/** Throws when the stored value is missing, damaged or from another OS account. */
export function decryptText(stored: unknown): string {
  if (typeof stored !== 'string') throw new TypeError('Encrypted value is missing.')
  return safeStorage.decryptString(Buffer.from(stored, 'base64'))
}
