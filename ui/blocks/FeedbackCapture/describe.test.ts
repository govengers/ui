import { describe, expect, test } from 'bun:test'
import { browserOf, lineOf, pathOf } from './describe'

describe('describe', () => {
  test('a user agent as a person says it, and as it is where nobody knows it', () => {
    const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'
    expect(browserOf(chrome)).toBe('Chrome 156, Windows')
    expect(browserOf(`${chrome} Edg/156.0.1`)).toBe('Edge 156, Windows')
    expect(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1')).toBe('Safari 19, iPhone')
    expect(browserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox 140, Linux')
    expect(browserOf('curl/8.1')).toBe('curl/8.1')
  })

  test('a page without its address, dots for what was masked', () => {
    expect(pathOf('https://app.example/customers?session=[redacted]&tab=[redacted]')).toBe('/customers?…')
    expect(pathOf('/api/missing?token=[redacted]')).toBe('/api/missing?…')
    expect(pathOf('/api/orders?page=2')).toBe('/api/orders?page=2')
  })

  test('one line for an entry, the rest behind it', () => {
    expect(lineOf({ kind: 'request', at: '', method: 'GET', url: 'https://app.example/api/orders', status: null, error: 'Failed to fetch', ms: 12 }, 'no answer')).toEqual({ line: 'GET /api/orders, no answer', more: 'https://app.example/api/orders\nFailed to fetch\n12 ms', failed: true })
    expect(lineOf({ kind: 'console', level: 'warn', at: '', text: 'slow' }, '')).toEqual({ line: 'slow', more: undefined, failed: false })
    expect(lineOf({ kind: 'console', level: 'uncaught', at: '', text: 'Error: boom\nat save' }, '')).toEqual({ line: 'Error: boom', more: 'Error: boom\nat save', failed: true })
  })
})
