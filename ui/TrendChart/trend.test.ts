import { describe, expect, test } from 'bun:test'
import { linePath, monthly, scaleTop } from './trend'

describe('trend', () => {
  test('the scale starts at 0 and never divides by 0', () => {
    expect(scaleTop([])).toBe(1)
    expect(scaleTop([0, 0])).toBe(1)
    expect(scaleTop([50, 100])).toBeCloseTo(108)
  })
  test('the path runs edge to edge; one value is a flat line; a negative value stops at the baseline', () => {
    expect(linePath([0, 50, 100], 100)).toBe('M0.00 100.00 L50.00 50.00 L100.00 0.00')
    expect(linePath([50], 100)).toBe('M0.00 50.00 L100.00 50.00')
    expect(linePath([-5, 0], 100)).toBe('M0.00 100.00 L100.00 100.00')
  })
  test('monthly sums whole months, keeps empty ones and drops the running month', () => {
    const rows = [
      { at: '2026-01-15T12:00:00Z', n: 1 }, { at: '2026-01-20T12:00:00Z', n: 2 },
      { at: '2026-03-10T12:00:00Z', n: 4 }, { at: '2026-04-10T12:00:00Z', n: 8 }, { at: '2025-06-10T12:00:00Z', n: 16 },
    ]
    const out = monthly(rows, row => row.at, row => row.n, new Date(2026, 3, 20), 4)
    expect(out.map(bucket => bucket.value)).toEqual([0, 3, 0, 4])
    expect(out.map(bucket => bucket.start.getMonth())).toEqual([11, 0, 1, 2])
  })
  test('a truncated page drops the months it does not cover whole', () => {
    const rows = [{ at: '2026-01-15T12:00:00Z' }, { at: '2026-03-10T12:00:00Z' }]
    const out = monthly(rows, row => row.at, () => 1, new Date(2026, 3, 20), 4, true)
    expect(out.map(bucket => [bucket.start.getMonth(), bucket.value])).toEqual([[1, 0], [2, 1]])
  })
})
