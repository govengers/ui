// The drawn page and its text are two views of the same data: every block of the text has its place
// on the page, with the same words, so a mark, a search hit and a comparison never point beside it.
import { expect, test } from 'bun:test'
import { mount } from '../../../../../scripts/test/mount'
import { recordKey, sheetsOf, textOf } from '../papers'
import Sheet from './Sheet.vue'

const words = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, '').replace(/[,.:]/g, '')
const record = recordKey({ number: 'V-2027-01', date: '2027-01-12', by: 'Ines Kollmar', reason: 'End of the retention period', documents: Array.from({ length: 53 }, (_, index) => ({ number: `DOC-${index}`, title: `Service ${index}`, date: '2018-01-19', rule: 'Vouchers, 8 years' })) })

test.each([
  'overhaul', 'overhaul-offer', 'evaporator', 'service:2026-12', 'forklift:2027-01', 'energy:2026-11', 'lighting', 'lighting-offer', 'inspection-invoice', 'lease:1', 'lease:4', 'storage:brunnhuber-2027', 'supplier:service', 'policy:renewal-2027', 'ammonia:7', 'instruction:alone',
  'substance:ammonia', 'substance:oil', 'log:ostertor-2026-12', 'inspection:B2:2027-01-08', 'letter-photo:charges:tessmer:2026-12-29', 'letter:waterReport:halvard:2020-06-17', 'statement:2026-12', 'accounts:2025', record,
])('%s: every block stands on the page', (key) => {
  for (const [index, sheet] of sheetsOf(key).entries()) {
    const { root, unmount } = mount(Sheet, () => ({ sheet }))
    const missing = textOf(key).filter(({ page }) => page === index + 1).flatMap(({ id, text }) => {
      const place = root.querySelector(`[data-mark="${id}"]`)
      if (place === null) return [`${id} is not drawn`]
      // A table row or a fact has more of its own on the page (a detail, a position): every word of the text is in it.
      const drawn = words(place.textContent)
      return text.split(/\s+/).every((word) => drawn.includes(words(word))) ? [] : [`${id}: "${text}" is drawn as "${place.textContent}"`]
    })
    expect(missing).toEqual([])
    expect(new Set([...root.querySelectorAll('[data-mark]')].map((element) => element.getAttribute('data-mark'))).size).toBe(root.querySelectorAll('[data-mark]').length)
    unmount()
  }
})

test('a mark follows the block it is told', () => {
  const [sheet] = sheetsOf('overhaul')
  const { root } = mount(Sheet, () => ({ sheet, marked: ['line-4'] }))
  expect([...root.querySelectorAll('[data-marked]')].map((element) => element.getAttribute('data-mark'))).toEqual(['line-4'])
})
