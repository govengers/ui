// The proofs of the seed: every row adds up with every other, before anybody has pressed anything.
// The figures are those of the specification; the rules that lead to them are in rules/.
import { expect, test } from 'bun:test'
import { accountSheet, balanceOf, balances, openItems, trialBalance } from './rules/ledger'
import { amountOf } from './rules/match'
import { lastDayOf, percentOf, sum, taxWithin } from './rules/money'
import { startRows } from './rules/opening'
import { billGross, invoiceTotals, postBill, postLine, postReceipt } from './rules/posting'
import { monthsOf, resultChange, resultOf, results, resultTable } from './rules/result'
import { entriesBehind, formLines, vatDueOf, vatFigures } from './rules/vat'
import * as seed from './seed'
import { inGerman } from './seed.de'

const rows = startRows()
const { entries, lines, bills, invoices } = rows
const receipts = Object.fromEntries(rows.receipts.map((receipt) => [receipt.id, receipt]))
const answer = { t29: { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] } } as const

/** Everything reconciled as the guided story does it, and the bill of the cotton board approved. */
const story = [
  ...entries,
  postReceipt(receipts['r5']!),
  ...lines.filter((line) => !line.reconciled).flatMap((line) => {
    const match = line.match ?? answer.t29
    return match.kind === 'receipt' ? [] : [postLine(line, match)]
  }),
]
const withBill = [...story, postBill(bills.find((bill) => bill.id === 'b11')!)]
const open = (list: typeof entries): number[] => [...openItems(list, '1400').values()].filter((amount) => amount !== 0)

test('every entry balances, and the account that carried the balances over is empty', () => {
  for (const { postings } of withBill) expect(sum(postings.map(({ amount }) => amount))).toBe(0)
  expect(entries).toHaveLength(68)
  expect(balanceOf(entries, '9000')).toBe(0)
  expect(sum([...balances(withBill).values()])).toBe(0)
})

test('ledger plus lines to reconcile is the bank statement', () => {
  const waiting = lines.filter((line) => !line.reconciled)
  expect([balanceOf(entries, '1200'), sum(waiting.map((line) => line.amount))]).toEqual([1946896, -175466])
  expect(seed.opening['1200']! + sum(lines.map((line) => line.amount))).toBe(1771430)
  expect([waiting.length, waiting.filter((line) => line.date < '2026-12').length]).toEqual([10, 5])
  expect(balanceOf(story, '1200')).toBe(1771430)
})

test('what is certain by its number has the number in the text of the bank, in both languages', () => {
  for (const line of lines) if (line.how === 'number' && line.match?.kind === 'items') for (const { of, id } of line.match.items) {
    const number = of === 'invoice' ? id.slice(-4) : bills.find((bill) => bill.id === id)!.no
    expect([line.text, inGerman[line.text] ?? line.text].filter((text) => !text.includes(number))).toEqual([])
  }
})

test('every line equals what it is matched with, and what it settles was open', () => {
  for (const line of lines) if (line.match) expect([line.id, amountOf(line.match, line, receipts)]).toEqual([line.id, line.amount])
  for (const line of lines) if (line.match?.kind === 'items') for (const { of, id, amount } of line.match.items) {
    const document = of === 'invoice' ? invoiceTotals(invoices.find((invoice) => invoice.id === id)!).gross : -billGross(bills.find((bill) => bill.id === id)!)
    expect([line.id, amount]).toEqual([line.id, document])
  }
})

test('what customers owe is account 1400, what we owe is 1600, before and after', () => {
  expect([open(entries).length, sum(open(entries)), balanceOf(entries, '1400')]).toEqual([14, 2270785, 2270785])
  expect([open(story).length, sum(open(story)), balanceOf(story, '1400')]).toEqual([10, 1439555, 1439555])
  const owed = bills.filter((bill) => bill.stage === 'approved').filter((bill) => (openItems(entries, '1600').get(bill.id) ?? 0) !== 0)
  expect([sum(owed.map(billGross)), -balanceOf(entries, '1600')]).toEqual([692588, 692588])
})

test('card, wages and social security are what the bank takes', () => {
  expect(balanceOf(entries, '1730', '2026-11-30')).toBe(-28105)
  expect(balanceOf(entries, '1740')).toBe(-761244)
  expect(balanceOf(entries, '1742')).toBe(0)
})

test('documents: the tax fits the net, and what was read adds up to it', () => {
  for (const bill of bills) expect([bill.id, bill.vat]).toEqual([bill.id, bill.tax === 'V19' ? percentOf(bill.net, 19) : 0])
  for (const { id, lines, net } of bills) expect([id, sum(lines.map((line) => Math.round(line.qty * line.price)))]).toEqual([id, net])
  // A till prints what was paid, VAT inside. The one Ines asks about was booked wrong: the slip knows better.
  for (const { id, net, vat } of rows.receipts) {
    const slip = seed.slips[id]!
    expect([id, sum(slip.lines.map(({ amount }) => amount))]).toEqual([id, net + vat])
    if (id !== 'r3') expect([id, sum(slip.lines.map(({ amount, tax }) => taxWithin(amount, tax)))]).toEqual([id, vat])
  }
  expect(seed.slips['r3']!.lines.map(({ amount, tax }) => amount - taxWithin(amount, tax))).toEqual([4500, 3718])
  expect(sum(seed.splitOfR3.map((posting) => posting.amount))).toBe(8925)
})

test('the VAT return for November at the start, with every line reconciled, and with the last bill', () => {
  const start = vatFigures(entries, '2026-11')
  expect(start).toMatchObject({ 81: 1741300, '81t': 330847, 86: 926000, '86t': 64820, 41: 298000, 89: 318000, '89t': 60420, 46: 14900, 47: 2831, 37: 458918, 66: 131497, 61: 60420, 67: 2831, 83: 264170 })
  expect(start['83']! - start['ledger']!).toBe(-10)
  expect(vatFigures(story, '2026-11')).toMatchObject({ 81: 1737300, 66: 132876, 83: 262031 })
  expect(vatFigures(withBill, '2026-11')).toMatchObject({ 37: 458158, 66: 167874, 83: 227033, ledger: 227043 })
  expect(vatFigures(withBill, '2026-12')['83']).toBe(25445)
})

test('behind every line of the form stand entries that add up to it', () => {
  const figures = vatFigures(withBill, '2026-11')
  for (const line of formLines) {
    const behind = entriesBehind(withBill, '2026-11', line)
    // The form rounds a base down to whole euros, so its tax may be up to 0.19 away.
    if (line.base) expect(Math.trunc(sum(behind.map((row) => row.base)) / 100) * 100).toBe(figures[line.base]!)
    if (line.tax) expect(Math.abs(sum(behind.map((row) => row.tax)) - figures[line.tax]!)).toBeLessThan(20)
  }
})

test('October came as filed: 2,324.17, the same the tax office took', () => {
  const october = rows.periods.find((period) => period.id === '2026-10')!
  expect([october.state, october.filedAt, october.figures?.['83']]).toEqual(['filed', '2026-11-09', 232417])
  expect(lines.find((line) => line.id === 't06')!.amount).toBe(-232417)
  for (const { id, state, filedAt } of rows.periods) if (state === 'filed') {
    expect(filedAt! < vatDueOf(id)).toBe(true)
    expect([0, 6]).not.toContain(new Date(filedAt!).getUTCDay())
  }
  expect(vatDueOf('2026-11')).toBe('2026-12-10')
})

test('the result of November, before and after, and the year', () => {
  expect(resultOf(results(entries), '2026-11')).toBe(345893)
  const all = results(withBill)
  const year = monthsOf('2026', '2026-11')
  expect(year.map((month) => resultOf(all, month))).toEqual([87303, -85924, 270379, 527333, -162514, 240899, -280529, -17286, 83067, 415877, 149142])
  const { groups, result } = resultTable(all, ['2026-09', '2026-10', '2026-11'], year)
  expect(result).toMatchObject({ months: [83067, 415877, 149142], total: 1227747, average: 111613 })
  expect(groups.map(({ name, months }) => [name, ...months])).toEqual([
    ['Revenue', 2666700, 2681300, 2961350], ['Materials', -787100, -515500, -950250], ['Staff', -1385636, -1385636, -1385636],
    ['Premises', -170300, -170300, -170300], ['Van and travel', -40880, -20890, -19055], ['Selling', -49110, -26120, -21480],
    ['Office', -76040, -72877, -76520], ['Depreciation', -66500, -66500, -66500], ['Interest and taxes', -8067, -7600, -122467],
  ])
  expect(groups[0]).toMatchObject({ total: 25988830, average: 2362621 })
  expect(resultChange(all, '2026-11')).toEqual({ result: 149142, change: -266735, drivers: [{ no: '3425', change: -318000 }] })
  // Better than July and still a loss: what helped, and what it is a loss for.
  expect(resultChange(all, '2026-08')).toEqual({ result: -17286, change: 263243, drivers: [{ no: '8400', change: 154000 }, { no: '4320', change: -115000 }] })
})

// The difference stood there, and both sums of the account were too small.
test('an entry on both sides of one account counts on both', () => {
  const entry = { id: 'both', date: '2026-11-20', text: 'Moved', source: 'correction' as const, of: '', postings: [{ no: '4930', amount: 10000 }, { no: '4910', amount: 2000 }, { no: '4930', amount: -3000 }, { no: '1200', amount: -9000 }] }
  expect(accountSheet([entry], '4930', '2026-11')).toMatchObject({ debit: 10000, credit: 3000, closing: 7000, rows: [{ against: ['1200'], debit: 10000, credit: 3000 }] })
  expect(accountSheet([entry], '1200', '2026-11').rows[0]!.against).toEqual(['4930', '4910'])
  const trial = trialBalance([entry], '2026-11')
  expect(trial.map(({ debit }) => debit).reduce((a, b) => a + b)).toBe(trial.map(({ credit }) => credit).reduce((a, b) => a + b))
})

test('an account sheet runs from the old balance to the new one', () => {
  const sheet = accountSheet(withBill, '3400', '2026-11')
  expect([sheet.opening, sheet.debit, sheet.credit, sheet.closing]).toEqual([2255000, 349250, 0, 2604250])
  expect(sheet.rows.map(({ balance, against }) => [balance, against])).toEqual([[2381450, ['1600']], [2420050, ['1600']], [2604250, ['1600']]])
  const trial = trialBalance(withBill, '2026-11')
  expect(sum(trial.map((row) => row.debit))).toBe(sum(trial.map((row) => row.credit)))
  expect(lastDayOf('2026-02')).toBe('2026-02-28')
})
