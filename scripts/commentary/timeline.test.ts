import { describe, expect, test } from 'bun:test'
import type { Happened, Recording, Target } from '../../ui/blocks/Commentary/types.ts'
import { sentences, timeline } from './timeline.ts'
import type { Word } from './transcribe.ts'

const words = (text: string, from: number, each = 300): Word[] => text.split(' ').map((word, at) => ({ word, at: from + at * each, until: from + at * each + 250 }))
const target = (name: string, more: Partial<Target> = {}): Target => ({ role: 'button', name, path: 'button', box: [10, 20, 100, 40], ...more })
const recording = (events: Happened[], targets: Target[]): Recording => ({
  version: 1, id: '2026-12-29-14-32-07', startedAt: '2026-12-29T13:32:07.000Z', app: 'Strazze', browser: '', language: 'en', length: 65_000, parts: [], targets, pointer: [],
  events: [{ kind: 'page', at: 0, address: 'http://localhost:5173/invoices?status=open', page: 'invoices', title: 'Invoices' }, ...events],
})
const written = (events: Happened[], targets: Target[], spoken: Word[]): string => timeline(recording(events, targets), { language: 'de', model: '', words: spoken }, '/p')

describe('commentary.md', () => {
  test('puts what was pointed at before the word it was said with', () => {
    const text = written([{ kind: 'over', at: 1650, until: 3000, on: 0, x: 1, y: 1 }], [target('New invoice')], words('Also hier dieser Button ist zu klein.', 1000))
    expect(text).toContain('**0:01** Also hier [over #1 button "New invoice"] dieser Button ist zu klein.')
  })

  test('a press right after the last word belongs to it, one later stands alone', () => {
    const events: Happened[] = [{ kind: 'press', at: 2100, on: 0, by: 'pointer' }, { kind: 'press', at: 9000, on: 1, by: 'keys' }]
    const text = written(events, [target('Save'), target('Send')], words('Und dann das.', 1000))
    expect(text).toContain('dann das. [PRESSED #1 button "Save"]')
    expect(text).toContain('0:09 (without a word) [PRESSED #2 button "Send" by keyboard]')
  })

  test('gives it to the word that was being said, not to the sentence before', () => {
    const text = written([{ kind: 'point', at: 1200, on: 0, x: 1, y: 1 }], [target('Save')], [...words('Fertig.', 750), ...words('Dieser Button hier.', 1100)])
    expect(text).toContain('**0:01** Fertig.')
    expect(text).toContain('[POINTED AT #1 button "Save"] Dieser Button hier.')
  })

  test('what is said on the next page stands under that page', () => {
    const next: Happened = { kind: 'page', at: 1500, address: 'http://localhost:5173/customers', title: 'Customers' }
    const text = written([next, { kind: 'press', at: 1700, on: 0, by: 'pointer' }], [target('Save')], words('hier ist gut aber da nicht', 1000))
    expect(text.indexOf('hier ist')).toBeLessThan(text.indexOf('/customers'))
    expect(text.indexOf('/customers')).toBeLessThan(text.indexOf('[PRESSED'))
  })

  test('leaves out where the pointer only passed, and things nobody speaks of', () => {
    const text = written([{ kind: 'over', at: 1100, until: 1300, on: 0, x: 1, y: 1 }], [target('New invoice')], words('Schön.', 1000))
    expect(text).not.toContain('New invoice')
  })

  test('says a page once, also when it was named again after a pause', () => {
    const again: Happened = { kind: 'page', at: 4000, address: 'http://localhost:5173/invoices?status=open', page: 'invoices', title: 'Invoices' }
    const text = written([again], [], words('Schön.', 1000))
    expect(text.match(/### /g)).toHaveLength(1)
    expect(text).toContain('### 0:00 /invoices?status=open, page `invoices`, "Invoices"')
  })

  test('says where the code of a thing is, from the root of the project', () => {
    const thing = target('New invoice', { page: 'invoices', within: 'Invoices', action: 'createInvoice', sources: ['/p/src/ui/Button/Button.vue', '/p/src/pages/Invoices/ListPage.vue'] })
    const text = written([{ kind: 'mark', at: 1000, on: 0, x: 1, y: 1 }], [thing], words('Das.', 1000))
    expect(text).toContain('`src/ui/Button/Button.vue`, `src/pages/Invoices/ListPage.vue`')
    expect(text).toContain('`data-action="createInvoice"`')
    expect(text).toContain('100 x 40 px at 10, 20')
  })

  test('says that the words are missing, and has all the rest', () => {
    const text = timeline(recording([{ kind: 'press', at: 500, on: 0, by: 'pointer' }], [target('Save')]), undefined, '/p')
    expect(text).toContain('not written down yet')
    expect(text).toContain('[PRESSED #1 button "Save"]')
  })
})

test('a sentence ends at its full stop, or when somebody breathes', () => {
  const said = [...words('Das ist gut. Das nicht', 0), ...words('und jetzt weiter', 5000)]
  expect(sentences(said).map((each) => each.words.map(({ word }) => word).join(' '))).toEqual(['Das ist gut.', 'Das nicht', 'und jetzt weiter'])
})
