// The search over everything: what is found, by which words, and that it leads to where the record
// stands, in both languages.
import { expect, test } from 'bun:test'
import { reconcileLine } from './commands/bank'
import { approveBill } from './commands/bills'
import { books } from './state/books'
import { settle } from '../../../../scripts/test/mount'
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

test('what was typed while the books were read is answered when they are there', async () => {
  await open('/', { show: 'slow' })
  await find('eider')
  const eider = (): boolean => labels().some((label) => label.startsWith('Papierkontor Eider GmbH'))
  expect([eider(), words(document.querySelector('.ui-command-palette')).includes('Nothing')]).toEqual([false, false])
  for (let tries = 0; tries < 80 && !eider(); tries++) { await new Promise((resolve) => setTimeout(resolve, 50)); await settle(4) }
  expect(eider()).toBe(true)
})

test('a minus is typed as the keyboard has it, a bill the bank has paid is not to pay, and what is found by its state is there on the page, too', async () => {
  const { root, go } = await open('/')
  await find('-1504.76')
  expect(labels().some((label) => label.includes('Papierkontor Eider GmbH'))).toBe(true)
  await find('7731-11')
  expect(labels()[0]).toContain('paid, bank line to reconcile')
  await find('to pay')
  const found = labels().filter((label) => label.includes(', to pay')).length
  await key('Escape')
  await go('/bills/all?q=to pay')
  expect([found, all(root, 'main tbody tr').length]).toEqual([4, 4])
})

test('what the page can do is offered in the language of the page, with its count', async () => {
  await open('/', { locale: 'de' })
  await find('bestätigen')
  expect(labels()[0]).toStartWith('6 eindeutige Treffer bestätigen')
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

test('an invoice is found by what is left of it, a bank line by the reference on the statement, and all of them stand on one tab', async () => {
  const { router } = await open('/')
  reconcileLine('t29', { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] })
  await find('690.00')
  expect(labels().find((label) => label.startsWith('RE-2026-0185'))).toContain('690.00 open of 1,190.00')
  // Why this one: the transposed number is nowhere else on it.
  await find('0129')
  expect(labels().find((label) => label.includes('Harmsen'))).toContain('0129')
  await find('rg')
  await press(rows().find((row) => row.dataset['all'] === ''))
  expect(router.currentRoute.value.query).toMatchObject({ tab: 'reconciled', q: 'rg' })
  expect(all(document, 'main tbody tr').length).toBeGreaterThan(1)
})

test('all clear matches at once, from any page and in the words of the button', async () => {
  const { router } = await open('/reports')
  await find('confirm 6')
  await choose('Confirm 6 clear matches')
  await settle(20)
  expect([router.currentRoute.value.path, Object.values(books.lines).filter(({ reconciled }) => !reconciled).length]).toEqual(['/', 4])
  await find('confirm')
  expect(labels().some((label) => label.includes('clear match'))).toBe(false)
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
  expect(labels().join('|')).not.toMatch(/Send reminders|Order payments|VAT return|clear match/)
})
