import { describe, expect, test } from 'bun:test'
import { clean, differing, dressed, moved, placeOf } from './address'

const at = (address: string, base = '/') => {
  const { pathname, search, hash } = new URL(address, 'http://x')
  return placeOf({ pathname, search, hash }, base)
}

describe('the address of a sample', () => {
  test('says which document stands there', () => {
    expect(at('/ui/Button')).toMatchObject({ kind: 'site' })
    expect(at('/app/starter')).toMatchObject({ kind: 'frame', id: 'starter', path: '/' })
    expect(at('/ui/app/starter/orders?tab=open&look=ledger&width=390#top', '/ui/')).toEqual({ kind: 'frame', id: 'starter', path: '/orders?tab=open#top', settings: { look: 'ledger', width: '390' } })
    expect(at('/app/starter/?bare=1&show=empty')).toEqual({ kind: 'sample', id: 'starter', path: '/', settings: { bare: '1', show: 'empty' } })
  })

  test('the keys of the bar never reach the application, and its own stay letter by letter', () => {
    expect(clean('/orders?status=paid,open&look=ledger&t=-7d&theme=dark#x')).toBe('/orders?status=paid,open&t=-7d#x')
    expect(clean('/?bare=1')).toBe('/')
    expect(dressed('/orders?tab=open#x', { look: 'soft', bare: '1' })).toBe('/orders?tab=open&look=soft&bare=1#x')
    expect(dressed('/orders?look=soft&bare=1', { look: 'paper' })).toBe('/orders?look=paper')
  })

  test('a value with a question mark of its own survives (the way back after signing in)', () => {
    expect(clean('/login?redirect=/orders?customerId=cus-006&bare=1')).toBe('/login?redirect=/orders?customerId=cus-006')
  })

  test('says only what differs from the choice of the sample', () => {
    expect(differing({ look: 'slate', theme: 'dark' }, { look: 'slate', theme: 'dark', density: 'comfortable' })).toEqual({})
    expect(differing({ look: 'slate', theme: 'dark' }, { look: 'soft', theme: 'light', density: 'compact' })).toEqual({ look: 'soft', theme: 'light', density: 'compact' })
    expect(differing({ look: 'neutral' }, { look: 'neutral', theme: 'auto', density: 'comfortable' })).toEqual({})
  })

  test('the old address of a look leads to the same page of the starter application', () => {
    const known = [[{ id: 'starter' }], ['neutral', 'ledger']] as const
    expect(moved(at('/app/ledger/customers?status=active'), ...known)).toBe('app/starter/customers?status=active&look=ledger')
    expect(moved(at('/app/ledger/?bare=1'), ...known)).toBe('app/starter/?look=ledger&bare=1')
    expect(moved(at('/app/starter/'), ...known)).toBeUndefined()
    expect(moved(at('/app/nothing/'), ...known)).toBeUndefined()
  })
})
