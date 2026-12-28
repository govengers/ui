// Profit and loss, the accounts and the sheet of one: that every figure leads to the entries behind it,
// that a month never looks finished before it is, and that what was taken back stays readable. Every
// figure comes from the specification, not from the page.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { hearAboutLine, placeLine } from './commands/bank'
import { askAboutLine } from './commands/questions'
import { approveBill } from './commands/bills'
import { reverseEntry } from './commands/entries'
import { fileReturn } from './commands/vat'
import { splitOfR3 } from './seed'
import { books } from './state/books'
import { all, button, key, open, press, type, words } from './testing'

const cells = (row: Element | undefined): string[] => all(row ?? document.createElement('tr'), 'th, td').map(words)
const row = (root: ParentNode, name: string): HTMLElement => all(root, 'tbody tr').find((each) => words(each).includes(name))!
const foot = (root: ParentNode): string[] => cells(root.querySelector('tfoot tr')!)
/** November as the story leaves it: every bank line placed, the bill checked. */
async function november(): Promise<void> {
  askAboutLine('t29', 'jonas', 'Who is it?')
  hearAboutLine('t29')
  for (const { id, placed, date } of Object.values(books.lines)) if (!placed && date < '2026-12-01') placeLine(id)
  approveBill('b11')
  await settle(8)
}

describe('profit and loss', () => {
  test('says what a month left, what moved it, and what is still missing in it', async () => {
    const { root } = await open('/reports')
    expect(words(root.querySelector('.top'))).toContain('3,458.93')
    expect(words(root.querySelector('.top'))).toContain('699.84 less than in October')
    expect(words(root.querySelector('.driver'))).toBe('What moved it most: 3,180.00 more for 3425 Paper from the EU')
    expect(words(root.querySelector('.ui-banner'))).toContain('5 bank lines and 1 bill of November are missing here')
    await november()
    expect(words(root.querySelector('.top'))).toContain('1,491.42')
    expect(foot(root)).toContain('\u22122,667.35')
    expect(foot(root)).toContain('12,277.47')
    expect(root.querySelector('.ui-banner')).toBeNull()
  })

  test('a bar chooses the month, and the address holds it on both tabs', async () => {
    const { root, router } = await open('/reports')
    await press(all(root, '.months button').find((each) => words(each).includes('July')))
    expect(router.currentRoute.value.query['period']).toBe('2026-07')
    expect(words(root.querySelector('.top'))).toContain('\u22122,805.29')
    expect(foot(root).some((each) => each.startsWith('\u22122,805.29'))).toBe(true)
    await press(all(root, '.ui-tabs a').find((each) => words(each) === 'Accounts'))
    expect(router.currentRoute.value.fullPath).toBe('/reports/accounts?period=2026-07')
  })

  test('a group opens to its accounts, a figure leads to the sheet of its own month', async () => {
    const { root, router } = await open('/reports')
    expect(row(root, '3425')).toBeUndefined()
    await press(row(root, 'Materials'))
    expect(router.currentRoute.value.query['open']).toBe('Revenue.Materials')
    const links = all(row(root, '3400'), 'a').map((each) => each.getAttribute('href'))
    expect(links).toEqual(['/reports/accounts/3400?period=2026-09', '/reports/accounts/3400?period=2026-10', '/reports/accounts/3400?period=2026-11'])
    await press(row(root, '3400'))
    expect(words(root.querySelector('h1'))).toBe('3400 Paper and ink')
  })

  test('half a month is held against nothing', async () => {
    const { root } = await open('/reports?period=2026-12')
    expect(words(root.querySelector('.top'))).toContain('Result in December so far')
    expect(words(root.querySelector('.top'))).not.toContain('than in')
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
    expect(cells(row(root, '1200'))).toEqual(['1200 Bank', '18,642.90Dr', '25,246.79', '23,961.39', '19,928.30Dr'])
    await type(root.querySelector<HTMLInputElement>('[name="q"]')!, 'eu')
    expect(router.currentRoute.value.query['q']).toBe('eu')
    expect(all(root, 'tbody tr[data-key]').map((each) => cells(each)[0])).toEqual(['1574 Input VAT, EU purchases 19 %', '1774 Output VAT, EU purchases 19 %', '3425 Paper from the EU', '8125 Deliveries to EU businesses'])
    expect(root.querySelector('tfoot tr')).toBeNull()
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
    expect(all(root, 'tbody tr').map((each) => cells(each).at(-1))).toEqual(['22,550.00Dr', '1,264.50Dr23,814.50Dr', '386.00Dr24,200.50Dr', '1,842.00Dr26,042.50Dr'])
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
    expect(all(root, '.account tbody tr').map((each) => cells(each).slice(-3))).toEqual([['2,296.70', '', '2,296.70Dr11,094.81Dr'], ['3,183.25', '', '3,183.25Dr16,726.97Dr']])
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

  test('an account without entries, one that does not exist, and an entry that does not', async () => {
    const { root, go } = await open('/reports/accounts/3400?period=2026-12')
    expect(words(root)).toContain('No entries in December 2026')
    expect(words(root)).toContain('The balance is unchanged at 24,200.50.')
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
