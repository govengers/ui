import { describe, expect, test } from 'bun:test'
import { parseChangelog } from '../../changelog'
import { dayOfLine, linesOf, linesSince, readSeen, resetWhatsNew, writeSeen } from './whatsNew'

function memory() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

describe('whatsNew memory', () => {
  test('stores and forgets the line', () => {
    const storage = memory()
    expect(readSeen('notes', storage)).toBeUndefined()
    writeSeen('2.4', 'notes', storage)
    expect(readSeen('notes', storage)).toBe('2.4')
    // Closed last in a tab from before the update.
    writeSeen('2.3', 'notes', storage)
    expect(readSeen('notes', storage)).toBe('2.4')
    resetWhatsNew('notes', storage)
    expect(readSeen('notes', storage)).toBeUndefined()
  })

  test('a blocked storage reads as nothing stored and never throws', () => {
    const blocked = { ...memory(), getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('full') } }
    expect(readSeen('notes', blocked)).toBeUndefined()
    expect(() => writeSeen('2.4', 'notes', blocked)).not.toThrow()
  })
})

test('linesSince: every version after the last visit, also one that only put something right, up to the running one', () => {
  const line = (version: string, group: string) => parseChangelog(`${version}.md`, `# ${version} - Title ${version}

## ${version}.1 - 2026-03-09

### Fixes
- Two

## ${version}.0 - 2026-03-01

### ${group}
- One
`)
  const lines = [line('2.5', 'Features'), line('2.4', 'Features'), line('2.3', 'Fixes'), line('2.2', 'Features'), line('2.1', 'Features')]
  expect(linesSince(lines, '2.4', '2.1').map((each) => each.line)).toEqual(['2.4', '2.3', '2.2'])
  // What the running build does not have yet is not said.
  const [now] = linesOf(lines, '2.4.0')
  expect([now!.line, now!.releases.map(({ version }) => version)]).toEqual(['2.4', ['2.4.0']])
  expect(linesOf(lines, 'development')).toHaveLength(5)
  expect(dayOfLine(lines[0]!)).toBe('2026-03-01T12:00:00')
})
