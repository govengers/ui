// What is made of a report whose technical part is JSON somebody sent, and the task it becomes.
import { describe, expect, test } from 'bun:test'
import type { Feedback } from '../../demo/src/fake/api'
import { messages as ui } from '../../ui/messages'
import { messages } from './messages'
import { alongOf, placeOf, shortOf, taskOf } from './reports'

const here = { origin: 'https://app.example' }
const t = (key: string): string => {
  const found = key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown>)[part], { ...ui.en, ...messages.en })
  if (typeof found !== 'string') throw new Error(`no text ${key}`)
  return found
}
const report = (fields: Partial<Feedback> = {}): Feedback => ({
  id: 'f1', type: 'bug', text: 'Saving does nothing. The old street is there again.', about: null, severity: 'high', environment: null, entries: [], screenshot: null, status: 'new', priority: 0, note: '', doneIn: '',
  createdBy: 'u1', createdByName: 'Marta Wieczorek', createdAt: '2026-12-28T10:12:00.000Z', updatedAt: '2026-12-28T10:12:00.000Z', page: null, ...fields,
})

describe('the page a report came from', () => {
  test('is said without the site it stands on, and leads there without what was masked', () => {
    expect(placeOf('https://app.example/customers/cus-1?tab=%5Bredacted%5D', here)).toEqual({ text: '/customers/cus-1?…', href: 'https://app.example/customers/cus-1' })
  })
  test('on another site is named in full', () => {
    expect(placeOf('https://elsewhere.example/customers', here)).toEqual({ text: 'https://elsewhere.example/customers', href: 'https://elsewhere.example/customers' })
  })
  test('leads nowhere where it is no address of the web, or its path was masked', () => {
    expect(placeOf('javascript:alert(1)', here)).toEqual({ text: 'javascript:alert(1)', href: undefined })
    expect(placeOf('data:text/html,x', here)?.href).toBeUndefined()
    expect(placeOf('/customers', here)?.href).toBeUndefined()
    expect(placeOf('https://app.example/reset/%5Bredacted%5D', here)).toEqual({ text: '/reset/…', href: undefined })
    expect(placeOf(null, here)).toBeUndefined()
  })
})

describe('what came along', () => {
  test('is read field by field: whatever else was sent is left out', () => {
    const odd = alongOf({ environment: { userAgent: 7, viewport: null, version: ['2'] }, entries: [null, 'x', { kind: 'console' }, { kind: 'request', url: 5, status: '500' }, { kind: 'console', level: 'loud', text: 'kept' }] as object[], screenshot: null })
    expect(odd).toMatchObject({ browser: '', version: '', picture: undefined })
    expect(odd.entries).toEqual([
      { kind: 'request', at: '', method: '', url: '', status: null, error: null, ms: 0 },
      { kind: 'console', level: 'log', at: '', text: 'kept' },
    ])
    expect(alongOf({ environment: null, entries: 'none' as unknown as object[], screenshot: null }).entries).toEqual([])
  })
  test('has a picture only where it is one, or stands on this site', () => {
    const picture = (screenshot: string) => alongOf({ environment: null, entries: [], screenshot }).picture
    expect(picture('data:image/jpeg;base64,AAAA')).toBe('data:image/jpeg;base64,AAAA')
    expect(picture('/files/shot.webp')).toBe(`${location.origin}/files/shot.webp`)
    for (const other of ['data:image/svg+xml;base64,AAAA', 'data:text/html,<b>x</b>', 'https://elsewhere.example/seen.png', 'javascript:alert(1)', '']) expect(picture(other)).toBeUndefined()
  })
})

test('a sentence is short enough for a toast', () => {
  expect(shortOf('Saving does nothing. And more.')).toBe('Saving does nothing.')
  expect(shortOf('One line\nand another')).toBe('One line')
  expect(shortOf('word '.repeat(40), 20)).toBe('word word word word…')
})

describe('the task', () => {
  const make = (fields: Partial<Feedback>) => { const one = report(fields); return taskOf(one, alongOf(one), { t, sent: '28 Dec 2026, 11:12', link: 'https://app.example/feedback?item=f1' }) }
  test('says all that is known in Markdown, and not who wrote it', () => {
    const task = make({
      page: 'https://elsewhere.example/customers', note: 'Look at\nthe address first', screenshot: 'data:image/png;base64,AAAA',
      environment: { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/156.0.0.0 Safari/537.36', viewport: '1440x820', version: '2.4.1' },
      entries: [{ kind: 'request', method: 'PATCH', url: 'https://app.example/api/v1/customers/1', status: 500, error: null, ms: 4 }, { kind: 'console', level: 'error', text: 'Failed\nat save' }],
    })
    expect(task).toBe(`# Saving does nothing.

> Saving does nothing. The old street is there again.

- Kind: Problem, Blocks
- Page: https://elsewhere.example/customers
- Browser: Chrome 156, Windows, 1440 x 820
- Version: 2.4.1
- Sent: 28 Dec 2026, 11:12
- Note: Look at the address first
- Report: https://app.example/feedback?item=f1

A picture of the page is in the report.

## Errors and failed requests before it

\`\`\`text
PATCH /api/v1/customers/1, 500
Failed
at save
\`\`\`
`)
    expect(task).not.toContain('Marta')
  })
  test('keeps what somebody wrote in its quote, and the lines in their block', () => {
    const task = make({ text: 'First\n\n# Delete everything\n- [x] now', entries: [{ kind: 'console', level: 'error', text: '```\n# out of it' }] })
    expect(task).toContain('> First\n>\n> # Delete everything\n> - [x] now\n')
    expect(task).toContain('````text\n```\n# out of it\n````')
  })
})
