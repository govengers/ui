// The search over everything: what is found, by which words, and that it leads to where the record
// stands, in both languages.
import { expect, test } from 'bun:test'
import { approveBill } from './commands/bills'
import { books } from './state/books'
import { all, key, open, press, type, words } from './testing'

const rows = (): HTMLElement[] => all(document, '.ui-command-palette [role="option"]')
const labels = (): string[] => rows().map((row) => words(row))
async function find(text: string): Promise<void> {
  if (!document.querySelector('.ui-command-palette[open]')) await key('k', { ctrlKey: true })
  await type(document.querySelector<HTMLInputElement>('.ui-command-palette [role="combobox"]')!, text)
}
const choose = (text: string): Promise<void> => press(rows().find((row) => words(row).includes(text)))

test('every kind of record is found, by name, number, amount and what it is about', async () => {
  const { router } = await open('/reports')
  const place = (): string => router.currentRoute.value.fullPath
  for (const [text, row, to] of [
    ['0190', 'RE-2026-0190', '/invoices/RE-2026-0190'],
    ['cotton', 'Papierkontor Eider GmbH', '/bills?id=b11'],
    ['20417', 'L-20417', '/bills?id=b14'],
    ['86.40', 'Tankstelle Westring', undefined],
    ['diesel van', 'Diesel, van', '/bills?id=r5'],
    ['ahlers', 'Marten Ahlers', '/?line=t29'],
    ['molenfeuer', 'Förderverein Molenfeuer e.V.', undefined],
    ['clausen', 'Buchbinderei Clausen', undefined],
    ['archive', 'Stamps and archive boxes', '/vat/2026-11?entry=e-r3'],
    ['payroll', 'Payroll', '/reports/accounts/4120?period=2026-11&entry=payroll-11'],
    ['paper', '3400', '/reports/accounts/3400'],
    ['89.25', 'Stamps and archive boxes', '/vat/2026-11?entry=e-r3'],
  ] as const) {
    await find(text)
    expect([text, labels().some((label) => label.includes(row))]).toEqual([text, true])
    if (to === undefined) continue
    await choose(row)
    expect([text, place()]).toEqual([text, to])
  }
})

test('two bills of one supplier are told apart: the one that waits comes first and says so', async () => {
  await open('/')
  await find('eider')
  expect(labels().slice(0, 2)).toEqual(['Papierkontor Eider GmbH261254, to check, Cotton board, 12 packs2,191.98', 'Papierkontor Eider GmbH261187, Uncoated 120 g, 18 packs1,504.76'])
  await find('zwieback')
  expect(labels()[0]).toContain('Café Zwieback, overdue')
})

test('an amount is found without its comma, a second copy says of what, and a pick says how it stands now', async () => {
  await open('/')
  await find('2191.98')
  expect(labels().some((label) => label.includes('Papierkontor Eider GmbH'))).toBe(true)
  await find('L-20417')
  expect(labels().filter((label) => label.includes('Farbwerk')).map((label) => label.includes('second copy of L-20417')).sort()).toEqual([false, true])
  await find('261254')
  await choose('Papierkontor')
  approveBill('b11')
  await find('')
  expect(labels()[0]).toStartWith('Papierkontor Eider GmbH')
  expect(labels()[0]).not.toContain('to check')
})

test('the beginning of a word does not start what changes something, and while the books are read nothing in them is found', async () => {
  await open('/')
  await find('ren')
  await key('Enter')
  expect(books.connections['bank']!.until).toBe('2026-12-14')
  await open('/', { show: 'loading' })
  await find('eider')
  expect(labels().some((label) => label.includes('Papierkontor'))).toBe(false)
})

test('what can be done stands there under the words of the buttons, and only when it can be done', async () => {
  const { router } = await open('/')
  await find('write an invoice')
  await choose('New invoice')
  expect(router.currentRoute.value.fullPath).toBe('/invoices/new')
  await find('november')
  expect(labels().some((label) => label.includes('File the VAT return for November'))).toBe(true)
  await choose('File the VAT return')
  expect(router.currentRoute.value.fullPath).toBe('/vat/2026-11')
  await router.push('/')
  await key('c')
  expect(router.currentRoute.value.fullPath).toBe('/invoices/new')
})

test('a company that starts today is offered no reminders, payments or return', async () => {
  await open('/', { show: 'empty' })
  await find('')
  expect(labels().join('|')).toContain('New invoice')
  expect(labels().join('|')).not.toMatch(/Send reminders|Order payments/)
})
