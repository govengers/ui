import { expect, test } from 'bun:test'
import { digitsOf, isCode, putIn, refusalOf } from './login'

const t = (key: string): string => `${key} said.`
const refused = (code: string, status = 401): Error => Object.assign(new Error('the reason of the server'), { code, status })

test('a code counts as people copy it', () => {
  expect(digitsOf('123 456')).toBe('123456')
  expect(digitsOf('1234-5678')).toBe('12345678')
  expect([isCode('123456', 6), isCode('12345678', 8), isCode('12345678', 6), isCode('1234567', 6), isCode('12345a', 6)]).toEqual([true, true, false, false, false])
})

test('a paste is told from a key, also over a selected text', () => {
  expect(putIn('', '123456')).toBe(6)
  expect(putIn('111111', '123456')).toBe(5)
  expect(putIn('12345', '123456')).toBe(1)
  expect(putIn('12456', '123456')).toBe(1)
  expect(putIn('123456', '12345')).toBe(0)
})

test('wrong credentials and a wrong code stand at their field, the rest beside the button', () => {
  expect((refusalOf(refused('invalid_credentials'), t) as { fields: unknown }).fields).toEqual({ password: 'ui.wrongCredentials said.' })
  expect((refusalOf(refused('invalid_totp_code'), t) as { fields: unknown }).fields).toEqual({ code: 'ui.wrongCode said.' })
  expect((refusalOf(refused('invalid_totp_code'), t, true) as { fields: unknown }).fields).toEqual({ code: 'ui.wrongBackupCode said.' })
  for (const [failure, said] of [
    [refused('account_locked'), 'ui.loginLocked said.'],
    [refused('no_pending_login'), 'ui.loginExpired said.'],
    [refused('login_denied', 403), 'ui.loginRefused said.'],
    [refused('rate_limited', 429), 'ui.errorTooMany said.'],
    [new TypeError('Failed to fetch'), 'ui.errorNoAnswer said.'],
  ] as const) {
    expect(refusalOf(failure, t)).toMatchObject({ message: said })
    expect(refusalOf(failure, t)).not.toHaveProperty('fields')
  }
})
