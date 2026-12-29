// The VAT return as a visitor uses it: the question settled in the entry, the return on its way, what is
// final after it, and the corrected one. Every figure comes from the specification, not from the page.
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { wait } from '../../fake/clock'
import { findAction } from '../../../../ui/agent/registry'
import { toasts } from '../../../../ui/Toast/toast'
import { hearAboutLine, reconcileLine } from './commands/bank'
import { askAboutLine } from './commands/questions'
import { approveBill, reopenBill } from './commands/bills'
import { reverseEntry } from './commands/entries'
import { correctReturn, fileReturn } from './commands/vat'
import { splitOfR3 } from './seed'
import { books } from './state/books'
import { filing } from './state/filing'
import { all, button, downloads, key, open, press, type, words } from './testing'

const figure = (root: ParentNode): string => words(root.querySelector('.lead .ui-figure__value') ?? root.querySelector('.lead'))
const line = (root: ParentNode, name: string): HTMLElement => all(root, '[data-kind="line"], [data-kind="sum"]').find((row) => words(row).includes(name))!
const panel = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('.filing')!
const dialog = (): HTMLElement => all(document, 'dialog[open]').at(-1)!
/** November as the story leaves it: every bank line reconciled, the bill checked. */
function november(): void {
  askAboutLine('t29', 'jonas', 'Who is it?')
  hearAboutLine('t29')
  for (const { id, reconciled, date } of Object.values(books.lines)) if (!reconciled && date < '2026-12-01') reconcileLine(id)
  approveBill('b11')
}

afterEach(() => mock.restore())

describe('before it goes out', () => {
  test('the form shows what is booked, and says what is in the way', async () => {
    const { root } = await open('/vat')
    expect(figure(root)).toContain('2,641.70')
    expect(words(root)).toContain('317.53 more than in October')
    expect(words(line(root, 'Input tax from invoices'))).toContain('1,314.97')
    // What stops it is told apart from what does not, and until it is settled the Button does not lead.
    expect(all(panel(root), '[data-check]').slice(0, 3).map(({ dataset }) => [dataset['check'], dataset['state']])).toEqual([['lines', 'failed'], ['bills', 'warning'], ['question:e-r3', 'warning']])
    expect(button(panel(root), 'File the return').dataset['variant']).toBe('secondary')
    await press(button(panel(root), 'File the return'))
    expect(words(document.activeElement)).toContain('5 bank lines are not reconciled yet')
    expect(document.querySelector('dialog[open]')).toBeNull()
  })

  test('while the books load it says nothing of them yet, and holds the place of the day it is due', async () => {
    // Nothing is left to check before a month that is filed.
    expect(words(panel((await open('/vat/2026-10', { show: 'loading' })).root))).toBe('')
    const { root } = await open('/vat', { show: 'loading' })
    expect(words(panel(root))).toContain('Still checking')
    expect(words(panel(root))).not.toContain('bank lines')
    expect(root.querySelector('.ui-page-header__subtitle .ui-skeleton')).toBeTruthy()
  })

  test('a line opens to its entries, and their sum is the line but for the cents of whole euros', async () => {
    const { root, router } = await open('/vat')
    await press(line(root, 'Sales at 19 %'))
    expect(router.currentRoute.value.query['open']).toBe('13')
    const amounts = all(root, '[data-kind="entry"], [data-kind="rounded"]').map((row) => Number(words(row.querySelector('td:last-child')).replace(',', '').replace('\u2212', '-')))
    expect(amounts.length).toBe(11)
    expect(amounts.reduce((sum, each) => sum + each, 0)).toBeCloseTo(3308.47, 2)
  })

  test('from entry to entry with J, and back to the one that was open last', async () => {
    const { root, router } = await open('/vat?open=13')
    const entries = all(root, '[data-kind="entry"]')
    entries[0]!.focus()
    await key('Enter')
    expect(router.currentRoute.value.query['entry']).toBe('e-RE-2026-0178')
    await key('j')
    await press(button(dialog(), 'Close'))
    await settle(8)
    expect(router.currentRoute.value.query['entry']).toBeUndefined()
    expect(document.activeElement).toBe(entries[1]!)
  })

  test('the question is answered by splitting the entry, and the form follows', async () => {
    const { root } = await open('/vat')
    await press(button(panel(root), 'Answer'))
    await press(button(dialog(), 'Split the entry'))
    const amount = (at: number): HTMLInputElement => dialog().querySelector<HTMLInputElement>(`[name="parts.${at}.amount"]`)!
    expect(document.activeElement).toBe(amount(0))
    await type(amount(0), '44.25')
    amount(0).blur()
    await settle(8)
    const account = dialog().querySelector<HTMLInputElement>('[name="parts.1.account"]')!
    account.focus()
    await type(account, '4910')
    await key('Enter')
    await press(all(dialog(), 'button').find((each) => words(each).startsWith('Rest')))
    await press(dialog().querySelector<HTMLElement>('[data-action="changeEntry"]'))
    expect(words(dialog())).toContain('Split: 44.25 on 4930 Office supplies and 45.00 on 4910 Postage.')
    expect(figure(root)).toContain('2,648.88')
    expect(words(panel(root))).toContain('Ines Petersen has the answer')
  })
})

test('a split that is not finished says at each field what is missing, and no longer than it is missing', async () => {
  await open('/vat?open=38&entry=e-r3')
  const field = (name: string): HTMLInputElement => dialog().querySelector<HTMLInputElement>(`[name="parts.${name}"]`)!
  const wrong = (): string[] => all(dialog(), '.entry-form .ui-field[data-invalid]').map((each) => `${each.querySelector('input')!.name}: ${words(each.querySelector('.ui-field__error'))}`)
  const save = (): Promise<void> => press(dialog().querySelector<HTMLElement>('[data-action="changeEntry"]'))
  await press(button(dialog(), 'Split the entry'))
  await type(field('0.amount'), '44.25')
  await save()
  expect(wrong()).toEqual(['parts.1.account: Fill this in.', 'parts.1.amount: Fill this in.'])
  expect(document.activeElement).toBe(field('1.account'))
  // The button beside the amount writes it without a word to the form.
  await press(all(dialog(), 'button').find((each) => words(each).startsWith('Rest')))
  expect(wrong()).toEqual(['parts.1.account: Fill this in.'])
  // What moves up into its place is not wrong for what stood there.
  await press(button(dialog(), 'Take Account 2 away'))
  expect(wrong()).toEqual([])
  await save()
  const refusal = (): string => words(dialog().querySelector('.entry-form > .error'))
  expect(refusal()).toStartWith('Debit and credit differ by')
  await type(field('0.amount'), '89.25')
  expect(refusal()).toBe('')
})

test('a correction somebody has begun waits with its entry, until it is saved or begun again', async () => {
  const { root, go } = await open('/vat?open=38&entry=e-r3')
  const amount = (at: number): HTMLInputElement => dialog().querySelector<HTMLInputElement>(`[name="parts.${at}.amount"]`)!
  await press(button(dialog(), 'Split the entry'))
  await type(amount(0), '44.25')
  amount(0).blur()
  await settle(8)
  await go('/vat?open=38&entry=e-b06')
  expect(dialog().querySelector('.entry-form')).toBeNull()
  await go('/reports')
  await go('/vat?open=38&entry=e-r3')
  expect(amount(0).value).toBe('44.25')
  expect(words(dialog())).toContain('It goes on where you left it.')
  await press(button(dialog(), 'Start over'))
  expect(amount(0).value).toBe('89.25')
  await go('/vat?open=38&entry=e-b06')
  await go('/vat?open=38&entry=e-r3')
  expect(dialog().querySelector('.entry-form')).toBeNull()
  // The slip itself stands under its entry: there is no page that shows it once it is booked.
  expect(words(dialog().querySelector('.paper'))).toContain('89,25')
  expect(root).toBeTruthy()
})

describe('filing', () => {
  test('needs the visitor, asks once more, and leaves a receipt nobody can take back', async () => {
    const { root } = await open('/vat')
    november()
    await settle(8)
    expect(figure(root)).toContain('2,270.33')
    await press(button(panel(root), 'File the return'))
    expect(words(panel(root))).toContain('Tick this to go on.')
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    expect(button(panel(root), 'File the return').dataset['variant']).toBe('primary')
    await press(button(panel(root), 'File the return'))
    expect(words(dialog())).toContain('This is a demo: nothing leaves your browser.')
    expect(words(dialog())).toContain('2,270.33 will be taken from the business account on 10.12.2026.')
    await press(button(dialog(), 'File the return'))
    expect(words(panel(root))).toContain('VAT return for November 2026')
    // The tax office takes the time a request takes, whatever the clock of the sample says.
    for (let tries = 0; tries < 60 && !words(panel(root)).includes('is filed'); tries++) { await wait(50); await settle(8) }
    expect(words(panel(root))).toContain('November is filed')
    expect(words(panel(root))).toContain('demo-2026-11-0001')
    expect(document.activeElement).toBe(panel(root).querySelector('[tabindex="-1"]'))
    await key('z', { ctrlKey: true })
    expect(books.periods['2026-11']!.state).toBe('filed')
  })

  // An Undo that was still on the screen took a bill out of the figures while they were on their way.
  test('from the yes on the figures stand still: nothing of before is taken back, and nothing is booked into the month', async () => {
    const { root, go } = await open('/bills')
    november()
    reopenBill('b11')
    await findAction('approveBill')!.run({ bill: 'b11' })
    await go('/vat')
    expect(toasts.map(({ action }) => action?.label)).toEqual(['Undo'])
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    await press(button(dialog(), 'File the return'))
    await key('z', { ctrlKey: true })
    expect(books.bills['b11']!.stage).toBe('approved')
    expect(toasts.at(-1)).toMatchObject({ detail: 'The return for November is on its way. Wait for the receipt.' })
    expect(() => reopenBill('b11')).toThrow('onItsWay')
    for (let tries = 0; tries < 60 && books.periods['2026-11']!.state !== 'filed'; tries++) { await wait(50); await settle(8) }
    expect(books.periods['2026-11']!.figures!['83']).toBe(227033)
    // With the receipt what came before is over.
    expect(toasts).toHaveLength(0)
    await key('z', { ctrlKey: true })
    expect(books.bills['b11']!.stage).toBe('approved')
  })

  test('nobody answered: nothing is final, and the last change can still be taken back', async () => {
    const { root, go } = await open('/bills', { show: 'error' })
    november()
    reopenBill('b11')
    await findAction('approveBill')!.run({ bill: 'b11' })
    await go('/vat')
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    await press(button(dialog(), 'File the return'))
    for (let tries = 0; tries < 60 && !button(panel(root), 'Send it again'); tries++) { await wait(50); await settle(8) }
    // The guided story waits for either: the receipt, or this.
    expect(root.querySelector('[data-failed]')?.contains(button(panel(root), 'Send it again'))).toBe(true)
    await key('z', { ctrlKey: true })
    expect(books.bills['b11']!.stage).toBe('check')
  })

  test('what is reversed afterwards shows what was sent, what is so now, and the difference', async () => {
    const { root, router } = await open('/vat')
    november()
    fileReturn('2026-11')
    await settle(8)
    reverseEntry('e-r3', { text: 'Stamps and archive boxes', postings: [...splitOfR3, { no: '1730', amount: -8925 }] })
    await settle(8)
    expect(all(line(root, 'Input tax from invoices'), '.amount > span:last-child').map(words)).toEqual(['1,678.74', '1,671.56', '\u22127.18'])
    expect(words(panel(root))).toContain('The tax office still has 2,270.33.')
    expect(button(panel(root), 'File the corrected return')).toBeTruthy()
    // What it was, by its name and with its part of the difference, and it leads to the entry.
    expect(all(panel(root), '.since li').map(words)).toEqual(['Stamps and archive boxes+7.18'])
    await press(panel(root).querySelector<HTMLElement>('.since button'))
    expect(router.currentRoute.value.query['entry']).toBe('e-r3')
  })

  // 2,980 stood among the amounts of tax, and nothing said that it is a base.
  test('beside what was sent a line without tax says that it is a base, and stands in whole euros', async () => {
    const { root } = await open('/vat')
    november()
    fileReturn('2026-11')
    reverseEntry('e-b03')
    await settle(8)
    const deliveries = line(root, 'Deliveries to EU businesses')
    expect(words(deliveries)).toContain('Field 41, a base without tax')
    expect(all(deliveries, '.amount > span:last-child').map(words)).toEqual(['2,980', '2,980'])
  })

  test('the yes holds for the figures it was asked about: with other ones nothing is sent, and the tick is to be set again', async () => {
    const { root } = await open('/vat')
    november()
    await settle(8)
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    const question = dialog()
    reopenBill('b11')
    await settle(8)
    await press(button(question, 'File the return'))
    expect(filing.value).toBeUndefined()
    expect(books.periods['2026-11']!.state).toBe('open')
    expect(toasts.at(-1)).toMatchObject({ message: 'Nothing was sent: the figures have changed while you were asked. Now 2,620.31 is to pay.' })
    expect(panel(root).querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false)
  })

  // The receipt of November took the focus on the page of October.
  test('whoever has gone on to another month keeps the focus where it is when the receipt comes', async () => {
    const { root, go } = await open('/vat')
    november()
    await settle(8)
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    await press(button(dialog(), 'File the return'))
    await go('/vat/2026-10')
    const held = document.activeElement
    for (let tries = 0; tries < 60 && books.periods['2026-11']!.state !== 'filed'; tries++) { await wait(50); await settle(8) }
    expect(books.periods['2026-11']!.state).toBe('filed')
    expect(document.activeElement).toBe(held)
    expect(panel(root).contains(document.activeElement)).toBe(false)
  })

  test('a base that changed is named with its field, and an amount that stayed is not said to be another one', async () => {
    const { root } = await open('/vat')
    november()
    fileReturn('2026-11')
    reverseEntry('e-b03')
    await settle(8)
    expect(words(line(root, 'Purchases from the EU at 19 %'))).toContain('Field 89: 3,180 filed, now 0')
    // The tax on a base has no number of its own on the form.
    expect(line(root, 'Purchases from the EU at 19 %').querySelector('.field')).toBeNull()
    expect(words(panel(root))).toContain('The amount stays 2,270.33')
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the corrected return'))
    expect(words(dialog())).toContain('The amount stays 2,270.33.')
    expect(words(dialog())).not.toContain('in place of')
  })

  test('a corrected return leaves the one before it on record, each with a file of its own', async () => {
    const files = downloads()
    const { root } = await open('/vat')
    november()
    fileReturn('2026-11')
    reverseEntry('e-r3', { text: 'Stamps and archive boxes', postings: [...splitOfR3, { no: '1730', amount: -8925 }] })
    await settle(8)
    expect(words(panel(root).querySelector('.sent'))).toContain('2,270.33demo-2026-11-0001')
    correctReturn('2026-11')
    await settle(8)
    expect(words(panel(root))).toContain('demo-2026-11-0002')
    expect(words(panel(root).querySelector('.sent'))).toContain('2,270.33demo-2026-11-0001')
    await press(button(panel(root), 'Download what was sent'))
    await press(panel(root).querySelector<HTMLElement>('.sent button'))
    expect(files.names).toEqual(['vat-return-2026-11-corrected-1.txt', 'vat-return-2026-11.txt'])
    expect(await files.texts[0]!.text()).toContain('2,277.51')
    expect(await files.texts[1]!.text()).toContain('2,270.33')
  })

  test('one that did not get through goes out again as it was; with other figures it needs another yes', async () => {
    const { root } = await open('/vat', { show: 'offline' })
    november()
    await settle(8)
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    await press(button(dialog(), 'File the return'))
    expect(button(panel(root), 'Send it again')).toBeTruthy()
    reopenBill('b11')
    await settle(8)
    expect(button(panel(root), 'Send it again')).toBeUndefined()
    expect(panel(root).querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false)
    expect(button(panel(root), 'File the return')).toBeTruthy()
  })

  test('whoever has gone on hears that it did not get through, and is led back', async () => {
    const { root, go, router } = await open('/vat', { show: 'error' })
    november()
    await settle(8)
    await press(panel(root).querySelector<HTMLElement>('input[type="checkbox"]'))
    await press(button(panel(root), 'File the return'))
    await press(button(dialog(), 'File the return'))
    await go('/bank')
    for (let tries = 0; tries < 60 && !toasts.some(({ variant }) => variant === 'danger'); tries++) { await wait(50); await settle(8) }
    expect(toasts.at(-1)).toMatchObject({ message: 'The return for November 2026 did not go out', detail: 'The tax office did not answer. Nothing was filed.' })
    toasts.at(-1)!.action!.run()
    await settle(8)
    expect(router.currentRoute.value.params['month']).toBe('2026-11')
    expect(button(panel(root), 'Send it again')).toBeTruthy()
  })
})

describe('other months and other moments', () => {
  test('a filed month is read, the running one says from when on it can go', async () => {
    const { root, go } = await open('/vat/2026-10')
    expect(figure(root)).toContain('2,324.17')
    expect(words(root)).toContain('Filed on 09.11.2026')
    expect(words(root.querySelector('.lead'))).toStartWith('Paid')
    expect(words(panel(root))).toContain('Left the account')
    const files = downloads()
    await press(button(panel(root), 'Download what was sent'))
    expect(await files.texts[0]!.text()).toContain('Sent with the previous software')
    expect(button(root, 'File the return')).toBeUndefined()
    await go('/vat/2026-12')
    expect(figure(root)).toContain('254.45')
    expect(words(panel(root))).toContain('The return can be filed from 01.01.2027 on')
    await go('/vat/2025-12')
    expect(words(root)).toContain('There is no return for December 2025')
  })

  test('the address holds the month, the open lines and the entry; the arrows go from month to month', async () => {
    const { root, router } = await open('/vat/2026-11?open=38&entry=e-r3')
    expect(words(dialog())).toContain('Stamps and archive boxes')
    await press(button(dialog(), 'Close'))
    await key('ArrowLeft', { shiftKey: true })
    expect(router.currentRoute.value.params['month']).toBe('2026-10')
    expect(figure(root)).toContain('2,324.17')
  })

  test('a company that starts today has nothing to declare', async () => {
    const { root } = await open('/vat', { show: 'empty' })
    expect(words(root)).toContain('Nothing to declare in December yet')
  })
})

test('an agent files with the same refusal the page gives', async () => {
  await open('/vat')
  await expect(findAction('fileReturn')!.run({ month: '2026-11' })).rejects.toThrow('5 bank lines of November are not reconciled yet.')
})

test('in German the form speaks the language of the form', async () => {
  const { root } = await open('/vat', { locale: 'de' })
  expect(figure(root)).toContain('2.641,70')
  expect(words(root)).toContain('Umsätze zu 19 %')
})
