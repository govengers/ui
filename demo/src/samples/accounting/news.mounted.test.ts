// What others and the calendar bring: the bell, the colleagues who answer, and that every notice leads
// to its record and stops waiting once that is settled.
import { beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import type { Clock } from '../../fake/clock'
import { toasts } from '../../../../ui/Toast/toast'
import { splitOfR3 } from './seed'
import { ask, askAboutLine, returnBill } from './commands/questions'
import { changeEntry } from './commands/entries'
import { reconcileLine, renewBank } from './commands/bank'
import { approveBill } from './commands/bills'
import { books } from './state/books'
import { notices } from './state/notices'
import { all, open, press, words } from './testing'

const bell = (): HTMLElement => all(document, 'button').find((each) => (each.getAttribute('aria-label') ?? '').startsWith('Notifications'))!
const rows = (): HTMLElement[] => all(document, '.ui-inbox-row__main')
const waiting = (): string[] => notices.value.filter(({ waits }) => waits).map(({ id }) => id)
/** What the colleagues need to answer. */
const answered = async (clock: Clock): Promise<void> => {
  await settle(4)
  clock.set(clock.now() + 1900)
  await settle(8)
}
beforeEach(() => { toasts.splice(0) })

describe('the bell', () => {
  test('three things wait, what is due sooner above, the rest is news, newest first', async () => {
    await open()
    await settle(20)
    expect(bell().getAttribute('aria-label')).toContain('3 wait for you')
    await press(bell())
    expect(rows().map((row) => words(row.querySelector('.ui-inbox-row__title')))).toEqual([
      'Ines Petersen asks about Stamps and archive boxes', 'The VAT return for November is due', 'The bank connection ends on 14.12.2026',
      'Invoice RE-2026-0190 is overdue', '2 documents came in', '1 document came in',
    ])
  })

  test('a row leads to the record, and settling that takes it off the list of what waits', async () => {
    const { router } = await open()
    await settle(20)
    await press(bell())
    await press(rows()[0])
    expect(router.currentRoute.value.fullPath).toBe('/vat/2026-11?entry=e-r3')
    changeEntry('e-r3', [...splitOfR3, { no: '1730', amount: -8925 }])
    ask({ table: 'entries', id: 'e-r3' }, 'The boxes were 44.25.', 'ines')
    renewBank()
    await settle(20)
    expect(waiting()).toEqual(['vat-2026-11'])
    expect(bell().getAttribute('aria-label')).toContain('1 waits for you')
  })
})

describe('colleagues', () => {
  test('a returned bill comes back with what Jonas found out, and moves nobody away from their work', async () => {
    const { root, router, context } = await open('/bills')
    returnBill('b16', 'There is no due date.')
    await settle(8)
    await router.push('/bills?id=b14')
    await answered(context.clock)
    expect(books.bills['b16']).toMatchObject({ stage: 'check' })
    expect(books.bills['b16']!.reading).toMatchObject({ noDue: true, dueFrom: 'jonas' })
    expect(router.currentRoute.value.fullPath).toBe('/bills?id=b14')
    expect(words(root.querySelector('[data-row="b16"]'))).toContain('Jonas answered')
    expect(toasts.map(({ message }) => message)).toEqual(['Jonas Wirth answered about Kurierdienst Möwe'])
    toasts[0]!.action!.run()
    await settle(20)
    expect(router.currentRoute.value.fullPath).toBe('/bills?id=b16')
    expect(words(root.querySelector('.talk'))).toContain('14 days from the date of the bill')
    expect(toasts).toHaveLength(0)
  })

  test('who is asked answers once, also when it is not the one who knows', async () => {
    const { context } = await open()
    askAboutLine('t29', 'ines', 'Who is Marten Ahlers?')
    ask({ table: 'entries', id: 'e-r3' }, 'Is it right now?', 'jonas')
    await answered(context.clock)
    await answered(context.clock)
    expect(Object.values(books.notes).filter(({ from, on }) => from !== 'nele' && on.id === 't29').map(({ key }) => key)).toEqual(['askJonas'])
    // The word of the visitor to an open question is the answer to it, and nobody answers an answer.
    expect(Object.values(books.notes).filter(({ on }) => on.id === 'e-r3')).toHaveLength(2)
  })

  test('taking the question back takes the answer along', async () => {
    const { context } = await open()
    const before = JSON.stringify(books.lines['t29'])
    const back = askAboutLine('t29', 'jonas', 'Who is Marten Ahlers?')
    await answered(context.clock)
    expect(books.lines['t29']!.how).toBe('answer')
    back()
    expect([JSON.stringify(books.lines['t29']), Object.keys(books.notes)]).toEqual([before, ['note-1']])
  })

  test('a bill that was approved before the answer stays approved', async () => {
    const { context } = await open('/bills')
    const back = returnBill('b16', 'There is no due date.')
    back()
    approveBill('b16')
    await answered(context.clock)
    expect(books.bills['b16']!.stage).toBe('approved')
  })
})

test('the toast about a line goes when the line is reconciled', async () => {
  const { context } = await open('/reports')
  askAboutLine('t29', 'jonas', 'Who is Marten Ahlers?')
  await answered(context.clock)
  expect(toasts.map(({ message }) => message)).toEqual(['Jonas Wirth answered about Marten Ahlers'])
  reconcileLine('t29')
  await settle(8)
  expect(toasts).toHaveLength(0)
})
