// Profit and loss, the accounts and the sheet of one: that every figure leads to the entries behind it,
// that a month never looks finished before it is, and that what was taken back stays readable. Every
// figure comes from the specification, not from the page.
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { hearAboutLine, reconcileLine } from './commands/bank'
import { askAboutLine } from './commands/questions'
import { approveBill } from './commands/bills'
import { reverseEntry } from './commands/entries'
import { fileReturn } from './commands/vat'
import { splitOfR3 } from './seed'
import { books } from './state/books'
import { all, button, downloads, key, open, press, type, words } from './testing'

afterEach(() => mock.restore())

const cells = (row: Element | undefined): string[] => all(row ?? document.createElement('tr'), 'th, td').map(words)
const row = (root: ParentNode, name: string): HTMLElement => all(root, 'tbody tr').find((each) => words(each).includes(name))!
const foot = (root: ParentNode): string[] => cells(root.querySelector('tfoot tr')!)
/** November as the story leaves it: every bank line reconciled, the bill checked. */
async function november(): Promise<void> {
  askAboutLine('t29', 'jonas', 'Who is it?')
  hearAboutLine('t29')
  for (const { id, reconciled, date } of Object.values(books.lines)) if (!reconciled && date < '2026-12-01') reconcileLine(id)
  approveBill('b11')
  await settle(8)
}

describe('profit and loss', () => {
  test('says what a month left, what moved it, and what is still missing in it', async () => {
    const { root } = await open('/reports')
    expect(words(root.querySelector('.months'))).toContain('3,458.93')
    expect(words(root.querySelector('.months'))).toContain('699.84 less than in October')
    expect(words(root.querySelector('.driver'))).toBe('3425 Paper from the EU cost 3,180.00 more')
    expect(words(root.querySelector('.ui-banner'))).toContain('November is not complete: 5 bank lines and 1 bill of 1,842.00 net are missing here')
    expect(['Reconcile the lines', 'Check the bill'].map((name) => button(root, name).getAttribute('href'))).toEqual(['/', '/bills?id=b11'])
    await november()
    expect(words(root.querySelector('.months'))).toContain('1,491.42')
    expect(foot(root)).toContain('\u22122,667.35')
    expect(foot(root)).toContain('12,277.47')
    expect(root.querySelector('.ui-banner')).toBeNull()
  })

  test('a bar chooses the month, and the address holds it on both tabs', async () => {
    const { root, router } = await open('/reports')
    await press(all(root, '.bars button').find((each) => words(each).includes('July')))
    expect(router.currentRoute.value.query['period']).toBe('2026-07')
    expect(words(root.querySelector('.months'))).toContain('\u22122,805.29')
    expect(foot(root).some((each) => each.startsWith('\u22122,805.29'))).toBe(true)
    await press(all(root, '.ui-tabs a').find((each) => words(each) === 'Accounts'))
    expect(router.currentRoute.value.fullPath).toBe('/reports/accounts?period=2026-07')
  })

  test('a group opens to its accounts, a figure leads to the sheet of its own month', async () => {
    const { root, router } = await open('/reports')
    expect(row(root, '8400')).toBeUndefined()
    await press(row(root, 'Revenue'))
    expect(router.currentRoute.value.query['open']).toBe('Materials.Revenue')
    const links = all(row(root, '3400'), 'a').map((each) => each.getAttribute('href'))
    expect(links).toEqual(['/reports/accounts/3400?period=2026-09', '/reports/accounts/3400?period=2026-10', '/reports/accounts/3400?period=2026-11', '/reports/accounts/3400?period=2026'])
    await press(row(root, '3400'))
    expect(words(root.querySelector('h1'))).toBe('3400 Paper and ink')
  })

  test('the group that explains the month stands open and its account is marked, until somebody closes it', async () => {
    const { root, router, go } = await open('/reports')
    expect(row(root, '3425').dataset['driver']).toBe('')
    expect(all(root, '[data-driver]')).toHaveLength(1)
    await press(all(root, '.bars button').find((each) => words(each).includes('September')))
    expect(words(root.querySelector('.driver'))).toBe('8400 Revenue 19 % brought in 4,220.00 more')
    expect(all(root, '[data-driver]').map((each) => each.dataset['key'])).toEqual(['8400'])
    expect(router.currentRoute.value.query['open']).toBeUndefined()
    await go('/reports')
    await press(row(root, 'Materials'))
    expect(router.currentRoute.value.query['open']).toBe('')
    expect(row(root, '3425')).toBeUndefined()
  })

  // At 608px, half a window or a zoom of 200 %, October stood there and the difference the sentence is about did not.
  test('where there is room for one figure beside the month, it is the difference', async () => {
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 608 })
    try {
      const { root } = await open('/reports')
      expect(all(root, '.ui-table thead th').map(words).filter(Boolean)).toEqual(['Details', 'Account', 'November', 'Change'])
    } finally {
      Object.defineProperty(Element.prototype, 'clientWidth', own)
    }
  })

  test('a figure of 0.00 leads to its own month, too, and the first month of a year is not said twice', async () => {
    const { root, go } = await open('/reports?open=Materials')
    const [, october, november_] = all(row(root, '3425'), 'a').map((each) => [words(each), each.getAttribute('href')])
    expect(october).toEqual(['0.00', '/reports/accounts/3425?period=2026-10'])
    expect(november_![1]).toBe('/reports/accounts/3425?period=2026-11')

    await go('/reports?period=2026-01')
    expect(all(root, '.ui-table thead th').map(words).filter(Boolean)).toEqual(['Details', 'Account', 'January'])
  })

  test('half a month is held against nothing', async () => {
    const { root } = await open('/reports?period=2026-12')
    expect(words(root.querySelector('.months'))).toContain('Result in December so far')
    expect(words(root.querySelector('.months'))).not.toContain('than in')
    expect(words(root.querySelector('thead'))).not.toContain('Change')
  })

  test('a year without books, and a company that starts today', async () => {
    const { root, go } = await open('/reports?period=2025-11')
    expect(words(root)).toContain('No entries in 2025')
    expect(words(root)).toContain('The books start on 01.01.2026.')
    await press(button(root, 'Go to November 2026'))
    expect(words(root)).toContain('3,458.93')
    await go('/reports')
    const { root: fresh } = await open('/reports', { show: 'empty' })
    expect(words(fresh)).toContain('Nothing earned or spent in December yet')
  })
})

describe('the accounts', () => {
  test('debit is credit, and a search leaves the sums out', async () => {
    const { root, router } = await open('/reports/accounts')
    const [, , debit, credit] = foot(root)
    expect(debit).toBe('109,514.68')
    expect(credit).toBe(debit!)
    // Under the last balance stands the first one, for a list with no room for its column.
    expect(cells(row(root, '1200'))).toEqual(['1200 Bank', '18,642.90Dr', '25,246.79', '23,961.39', '19,928.30Dr31.10. 18,642.90Dr'])
    await type(root.querySelector<HTMLInputElement>('[name="q"]')!, 'eu')
    expect(router.currentRoute.value.query['q']).toBe('eu')
    expect(all(root, 'tbody tr[data-key]').map((each) => each.dataset['key'])).toEqual(['1574', '1774', '3425', '8125'])
    expect(root.querySelector('tfoot tr')).toBeNull()
  })

  test('a search finds an account with nothing on it, too, whatever class is closed, and nothing found is nothing to export', async () => {
    const { root } = await open('/reports/accounts?period=2026-12')
    expect(row(root, '1742')).toBeUndefined()
    const search = root.querySelector<HTMLInputElement>('[name="q"]')!
    await type(search, '1742')
    expect(cells(row(root, '1742')).slice(-4)).toEqual(['0.00', '0.00', '0.00', '0.0030.11. 0.00'])
    expect(root.querySelector('[data-group-head], .ui-table__group')).toBeNull()
    expect(button(root, 'Export').hasAttribute('disabled')).toBe(false)
    await type(search, 'zeppelin')
    expect(button(root, 'Export').hasAttribute('disabled')).toBe(true)
  })

  // At the end of a quarter the balances of the software before were not known, but 9000 was: both sides have to be there.
  test('what was not known on a day is not known in the file either, and what costs and revenue stand against is', async () => {
    const files = downloads()
    const { root, go } = await open('/reports/accounts?period=2026-Q3')
    expect(foot(root)[2]).toBe(foot(root)[3]!)
    await press(button(root, 'Export'))
    const lines = (await files.texts[0]!.text()).trim().split('\r\n')
    expect(lines.at(-1)).toBe('9000,Balances carried forward,8774.76,830.67,2978.15,6627.28')
    expect(files.names).toEqual(['accounts-2026-q3.csv'])
    // The bank came with its balance of the last day of October: what it was on the first is in nobody's books.
    await go('/reports/accounts?period=2026-10')
    expect([cells(row(root, '1200'))[1], cells(row(root, '1200')).at(-1)]).toEqual(['Not known', '18,642.90Dr'])
    // And neither is their sum.
    expect(cells(row(root, '1 Money, open items and VAT')).slice(1, 2)).toEqual(['Not known'])
    await press(button(root, 'Export'))
    expect((await files.texts[1]!.text()).split('\r\n').find((line) => line.startsWith('1200,'))).toStartWith('1200,Bank,,')
  })

  // An empty slot shows the plain value of the row: "Debit 0" stood there in place of nothing.
  test('on a phone an amount that is nothing or not known takes no word of the line', async () => {
    const own = globalThis.matchMedia
    globalThis.matchMedia = ((query: string) => ({ matches: query.includes('39.99rem'), addEventListener: () => undefined, removeEventListener: () => undefined })) as never
    try {
      const { root } = await open('/reports/accounts?period=2026-10')
      expect(all(row(root, '1200'), 'td, th').map((cell) => [cell.dataset['phone'], words(cell)]).slice(1)).toEqual([['detail', ''], ['detail', '18,642.90'], ['detail', ''], ['figure', '18,642.90Dr']])
      expect(all(row(root, '1200'), '[data-phone="detail"]').filter((cell) => cell.textContent === '')).toHaveLength(2)
    } finally {
      globalThis.matchMedia = own
    }
  })

  test('the file of a search is called so, and says what it leaves out', async () => {
    const files = downloads()
    const { root } = await open('/reports/accounts?q=eu')
    await press(button(root, 'Export'))
    expect(files.names).toEqual(['accounts-2026-11-found.csv'])
    expect((await files.texts[0]!.text()).trim().split('\r\n').at(-1)).toMatch(/“eu”: 4 of \d+ accounts/)
  })

  test('says where single entries begin', async () => {
    const { root } = await open('/reports/accounts?period=2026-Q3')
    expect(words(root)).toContain('Until 31.10.2026 the accounts hold monthly totals')
  })
})

describe('the sheet of an account', () => {
  test('begins with the balance, ends with the sums, and goes from account to account', async () => {
    const { root, router } = await open('/reports/accounts/3400')
    await november()
    expect(all(root, '.account tbody tr').map((each) => cells(each).at(-1))).toEqual(['22,550.00Dr', 'Moved1,264.50Dr, Balance23,814.50Dr', 'Moved386.00Dr, Balance24,200.50Dr', 'Moved1,842.00Dr, Balance26,042.50Dr'])
    expect(foot(root).slice(-3)).toEqual(['3,492.50', '0.00', '26,042.50Dr'])
    await key('j')
    expect(router.currentRoute.value.params['no']).toBe('3425')
  })

  test('a long sheet can be searched by text, number and amount; what is found keeps its balance and is added up', async () => {
    const { root, router } = await open('/reports/accounts/3400')
    expect(root.querySelector('[name="q"]')).toBeNull()
    await router.push('/reports/accounts/1200')
    await settle(8)
    await type(root.querySelector<HTMLInputElement>('[name="q"]')!, 'siebenfaden')
    expect(all(root, '.account tbody tr').map((each) => cells(each).slice(-3))).toEqual([['2,296.70', '', 'Moved2,296.70Dr, Balance11,094.81Dr'], ['3,183.25', '', 'Moved3,183.25Dr, Balance16,726.97Dr']])
    expect(words(root.querySelector('tfoot'))).toContain('2 of 21 entries')
    expect(foot(root).slice(-3)).toEqual(['5,479.95', '0.00', ''])
    await type(root.querySelector<HTMLInputElement>('[name="q"]')!, '1,408.75')
    expect(all(root, '.account tbody tr').length).toBe(1)
    await type(root.querySelector<HTMLInputElement>('[name="q"]')!, 'zeppelin')
    expect(root.querySelector('tfoot tr')).toBeNull()
    await press(button(root, 'Clear search'))
    expect(router.currentRoute.value.query['q']).toBeUndefined()
    expect(all(root, '.account tbody tr').length).toBe(22)
  })

  test('of a search exactly what was found is exported', async () => {
    const files = downloads()
    const { root } = await open('/reports/accounts/1200?q=siebenfaden')
    await press(button(root, 'Export'))
    const lines = (await files.texts[0]!.text()).trim().split('\r\n')
    expect(lines).toHaveLength(4)
    expect(lines.at(-1)).toBe(',“siebenfaden”: 2 of 21 entries,,,5479.95,0.00,')
    expect(files.names).toEqual(['account-1200-2026-11-found.csv'])
  })

  test('a year with the running month in its figure has it among its bars', async () => {
    const { root, go } = await open('/reports/accounts/3400?period=2026')
    expect(all(root, '.bars button').map(words).at(-1)).toContain('December 2026 so far')
    await go('/reports/accounts/3400?period=2026-Q3')
    expect(all(root, '.bars button').map(words).at(-1)).toContain('November 2026')
  })

  test('a link to an entry of another month opens that month, one of another account opens the sheet alone', async () => {
    const { router, go } = await open('/reports/accounts/3400?entry=e-r3')
    expect(router.currentRoute.value.query['entry']).toBeUndefined()
    expect(document.querySelector('.entry-detail')).toBeNull()
    await go('/reports/accounts/4930?period=2026-12&entry=e-r3')
    expect(router.currentRoute.value.query['period']).toBe('2026-11')
    expect(words(document.querySelector('.entry-detail'))).toContain('Which part of the 89.25 is boxes?')
  })

  test('an entry opens beside it, and what is taken back stays with its reversal', async () => {
    const { root, go } = await open('/reports/accounts/4930')
    await press(row(root, 'Stamps'))
    expect(words(document.querySelector('.entry-detail'))).toContain('Which part of the 89.25 is boxes?')
    expect(button(document, 'Split the entry')).toBeTruthy()
    await november()
    fileReturn('2026-11')
    reverseEntry('e-r3', { text: 'Stamps and archive boxes', postings: [...splitOfR3, { no: '1730', amount: -8925 }] })
    await settle(8)
    expect(row(root, 'Stamps').dataset['reversed']).toBe('')
    expect(words(row(root, 'Stamps'))).toContain('Reversed')
    await go('/reports/accounts/4930?period=2026-12')
    expect(all(root, '.account tbody tr').slice(1).map((each) => cells(each)[2])).toEqual(['Reversal of 17.11.', 'Correction of 17.11.'])
    expect(foot(root).slice(-3)).toEqual(['37.18', '75.00', '426.05Dr'])
  })

  test('says what the account came to beside the other months, and what still waits elsewhere for it', async () => {
    const { root, router } = await open('/reports/accounts/3400')
    expect(words(root.querySelector('.months'))).toContain('Costs, November 20261,650.501,364.50 less than in October')
    expect(words(root.querySelector('.ui-banner'))).toContain('Bill 261254 of Papierkontor Eider GmbH is missing here, 1,842.00 net: it is not checked yet.')
    expect(button(root, 'Check it').getAttribute('href')).toBe('/bills?id=b11')
    await november()
    expect(root.querySelector('.ui-banner')).toBeNull()
    expect(words(root.querySelector('.months'))).toContain('3,492.50')
    await press(all(root, '.bars button').find((each) => words(each).includes('October')))
    expect(router.currentRoute.value.query['period']).toBe('2026-10')
    expect(words(root.querySelector('.months'))).toContain('3,015.00')
  })

  test('the bank says which of its lines are not reconciled, and its balance stands in the last column only', async () => {
    const { root } = await open('/reports/accounts/1200')
    expect(words(root.querySelector('.ui-banner'))).toContain('5 bank lines are missing here, +4,595.40 in all: they are not reconciled yet.')
    expect(root.querySelector('.months')).toBeNull()
  })

  test('from a link it goes through the accounts of the same list as from the list', async () => {
    const { root, go } = await open('/reports/accounts/1200')
    const from = words(root.querySelector('.ui-record-nav'))
    sessionStorage.clear()
    await go('/reports/accounts')
    await press(row(root, '1200'))
    expect(words(root.querySelector('.ui-record-nav'))).toBe(from)
    expect(from).toContain('7 of 49')
  })

  test('an account without entries, one that does not exist, and an entry that does not', async () => {
    const { root, go } = await open('/reports/accounts/3400?period=2026-12')
    expect(words(root)).toContain('No entries in December 2026')
    expect(words(root)).toContain('The balance is unchanged at 24,200.50 Dr.')
    await go('/reports/accounts/3499')
    expect(words(root.querySelector('h1'))).toBe('There is no account 3499')
    expect(all(root, '.unknown a').map(words)).toEqual(['3425 Paper from the EU', '3400 Paper and ink', '3736 Discounts received 19 %'])
    await go('/reports/accounts/3400?entry=nobody')
    expect(document.querySelector('.entry-detail')).toBeNull()
  })
})

test('in German the sides are Soll and Haben', async () => {
  const { root } = await open('/reports/accounts/1200', { locale: 'de' })
  expect(cells(root.querySelector('thead tr')!)).toEqual(['Datum', 'Text', 'Beleg', 'Gegenkonto', 'Soll', 'Haben', 'Saldo'])
  expect(foot(root).at(-1)).toBe('19.928,30S')
})
