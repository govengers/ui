// What LoginForm and its caller agree on, and the words for what govengers/auth refuses.
import type { IconName } from '../../Icon/icons'
import { errorText, type Translate } from '../../submit'

export interface LoginCredentials {
  identifier: string
  password: string
  /** The second step: the TOTP code, or a backup code when `backupCode` is true. */
  code?: string
  backupCode?: boolean
}

/** What a login answers: the second step govengers/auth asks for, if any (`totp`: a code; `totp_setup`: enrol first). */
export interface LoginAnswer {
  challenge?: 'totp' | 'totp_setup' | undefined
  /** How long the code of an app is: 6 by default. Where the server's `TOTP.Digits` is 8 the app says so here: the answer does not. */
  digits?: 6 | 8 | undefined
}

/** A login that leaves the page; `href` already carries the sanitised return path. */
export interface LoginProvider {
  name: string
  label: string
  href: string
  /** Before the label; a company's own mark goes into the slot `provider-icon`. */
  icon?: IconName | undefined
}

/** A code from an app as people copy it, "123 456" or "123-456": the digits. */
export const digitsOf = (text: string): string => text.replace(/[\s-]/g, '')
export const codePattern = (digits: number): string => `[0-9]{${digits}}`
export const isCode = (text: string, digits: number): boolean => new RegExp(`^${codePattern(digits)}$`).test(text)

/** How many characters came at once: 1 for a key, all of them for a paste, also one over a selected text. */
export function putIn(before: string, after: string): number {
  let start = 0
  while (start < before.length && before[start] === after[start]) start++
  let end = 0
  while (end < Math.min(before.length, after.length) - start && before.at(-1 - end) === after.at(-1 - end)) end++
  return after.length - start - end
}

/** A sentence for beside the button: `errorText` quotes what has a status and reads like one. */
export const sentence = (text: string): Error => Object.assign(new Error(text), { status: 400 })
const at = (field: string, text: string): Error => Object.assign(new Error(text), { status: 400, fields: { [field]: text } })

/**
 * A refused login as `useSubmit` shows it: wrong credentials and a wrong code at their field, the rest beside
 * the button. The server's own reason never shows: it could say which half was right.
 */
export function refusalOf(failure: unknown, t: Translate, backup = false): unknown {
  const { code, status } = (typeof failure === 'object' && failure !== null ? failure : {}) as { code?: unknown; status?: unknown }
  switch (code) {
    case 'invalid_credentials': return at('password', t('ui.wrongCredentials'))
    case 'invalid_totp_code': return at('code', t(backup ? 'ui.wrongBackupCode' : 'ui.wrongCode'))
    case 'no_pending_login': return sentence(t('ui.loginExpired'))
    case 'account_locked': return sentence(t('ui.loginLocked'))
    default: return status === 401 || status === 403 ? sentence(t('ui.loginRefused')) : sentence(errorText(failure, t))
  }
}

/** Whether it says something about the one account that was sent: not a server that is away, or too many tries. */
export function isAboutAccount(failure: unknown): boolean {
  const { code, status } = (failure ?? {}) as { code?: unknown; status?: unknown }
  return code === 'invalid_credentials' || code === 'account_locked' || status === 401 || status === 403
}

const key = 'ui.login-last'
/** The provider that was chosen in this browser last; whether it let anybody in is not known here. A browser that keeps nothing (private, blocked) says nothing. */
export function lastProvider(): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
export function rememberProvider(name: string | null): void {
  try {
    if (name === null) localStorage.removeItem(key)
    else localStorage.setItem(key, name)
  } catch { /* it is a convenience */ }
}
