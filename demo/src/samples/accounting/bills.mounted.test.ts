// The bills as a visitor uses them: checked beside their paper, ordered, found again. The figures are
// those of the specification: five documents to check, four bills over 4,899.31 to pay.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { findAction } from '../../../../ui/agent/registry'
import { toasts } from '../../../../ui/Toast/toast'
import { hearAboutLine, unreconcileLine } from './commands/bank'
import { orderPayments, setPayDate } from './commands/bills'
import { reverseEntry } from './commands/entries'
import { askAboutLine, hear } from './commands/questions'
import { books, write } from './state/books'
import { cashWith, direct } from './state/cash'
import { billState, missingIn, notesOn } from './state/derived'
import { all, button, key, open, press, type, words } from './testing'

const title = (root: ParentNode): string => words(root.querySelector('[data-pane="main"] h2'))
const field = (root: ParentNode, name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`main [name="${name}"]`)!
const tabs = (root: ParentNode): string[] => all(root, 'main .ui-page-header :is([role="tab"], .ui-tabs a)').map(words)
const rows = (root: ParentNode): string[] => all(root, 'main tbody tr').map(words)
const send = (): Promise<boolean> => key('Enter', { ctrlKey: true })
async function fill(input: HTMLInputElement, text: string): Promise<void> {
  input.focus()
  await type(input, text)
  input.blur()
  await settle(8)
}

/** What the dialog of the system for files would answer. */
async function choosing(names: string[], act: () => Promise<void>): Promise<void> {
  const own = HTMLInputElement.prototype.click
  HTMLInputElement.prototype.click = function (this: HTMLInputElement): void {
    if (this.type !== 'file') return own.call(this)
    Object.defineProperty(this, 'files', { value: names.map((name) => new File([''], name)) })
    this.dispatchEvent(new Event('change'))
  }
  try { await act() } finally { HTMLInputElement.prototype.click = own }
}

describe('to check', () => {
  test('one key approves and brings the next, whose name has the focus, and undo brings the document back', async () => {
    const { root, router } = await open('/bills')
    expect(tabs(root)).toEqual(['To check 5', 'To pay 4', 'All 16'])
    expect(title(root)).toBe('Papierkontor Eider GmbH')
    await send()
    expect([title(root), words(document.activeElement), router.currentRoute.value.query['id'], tabs(root)[1]]).toEqual(['Tankstelle Westring', 'Tankstelle Westring', 'r5', 'To pay 5'])
    await send()
    expect(books.lines['t26']!.reconciled).toBe(true)
    await key('z', { ctrlKey: true })
    expect(title(root)).toBe('Tankstelle Westring')
    await key('z', { ctrlKey: true })
    expect([title(root), books.bills['b11']!.stage]).toEqual(['Papierkontor Eider GmbH', 'check'])
  })

  test('a total that is wrong is said under it and stops; the rate puts the VAT right, and the paper keeps what it says', async () => {
    const { root } = await open('/bills?id=b14')
    expect(words(root.querySelector('main form'))).toContain('42.70 per tin. The last bill, L-20388 of 18.11.2026, had 38.60. 12 × 4.10 makes 49.20 more before VAT.')
    // Both of them are dearer, and both are marked.
    expect(all(root, '.ui-page-sheet [data-mark="price"]').map(words)).toEqual(['42,70', '42,70'])
    await fill(field(root, 'net'), '463.20')
    expect(words(root.querySelector('main form'))).toContain('Paper: 512.40')
    expect(words(root.querySelector('main form'))).not.toContain('This is')
    await send()
    expect([books.bills['b14']!.stage, all(root, 'main form p').filter((each) => words(each).includes('do not add up')).length, document.activeElement]).toEqual(['check', 1, field(root, 'vat')])
    await press(root.querySelector<HTMLElement>('main .ui-money-input__rest'))
    // It adds up again, and is still not what the paper says.
    expect(words(root.querySelector('main form'))).toContain('The paper says 609.76. This is 58.55 less.')
    // Going to another document and back loses nothing of it.
    await press(all(root, '[data-pane="list"] [role="option"], [data-pane="list"] li button, [data-pane="list"] [data-key]').find((each) => words(each).includes('Kurierdienst')))
    expect(title(root)).toBe('Kurierdienst Möwe')
    await press(all(root, '[data-pane="list"] [role="option"], [data-pane="list"] li button, [data-pane="list"] [data-key]').find((each) => words(each).includes('Price up')))
    expect([field(root, 'net').value, field(root, 'vat').value]).toEqual(['463.20', '88.01'])
    await send()
    expect(books.bills['b14']).toMatchObject({ stage: 'approved', net: 46320, vat: 8801, read: { net: 51240, vat: 9736 } })
  })

  test('as a strip over the fields a paper comes up with its amounts and the day, not with its letterhead', async () => {
    const box = Element.prototype
    const { scrollTo, getBoundingClientRect } = box
    const tall = Object.getOwnPropertyDescriptor(box, 'clientHeight')
    // A strip of 300 pixels: on the paper the total ends at 420, the day at 500.
    const ends: Record<string, number> = { total: 420, due: 500 }
    let top = -1
    Object.defineProperty(box, 'clientHeight', { configurable: true, get(this: Element) { return this.matches('.ui-pages__box') ? 300 : 0 } })
    box.getBoundingClientRect = function (this: HTMLElement) { const bottom = ends[this.dataset?.['mark'] ?? '']; return bottom === undefined ? getBoundingClientRect.call(this) : { left: 0, top: 0, x: 0, y: 0, width: 60, height: bottom, right: 60, bottom, toJSON: () => null } }
    box.scrollTo = function (this: Element, to: ScrollToOptions) { if (this.matches('.ui-pages__box')) top = to.top! } as typeof scrollTo
    try {
      const { root } = await open('/bills')
      const to = async (name: string): Promise<void> => press(all(root, '[data-pane="list"] [data-row]').find((each) => words(each).includes(name))?.querySelector<HTMLElement>('.ui-item__press'))
      await to('Price up')
      expect(top).toBe(500 - 300 + 24)
      // No day is printed on this one: the total is the last thing one looks for.
      await to('No due date')
      expect(top).toBe(420 - 300 + 24)
    } finally {
      Object.assign(box, { scrollTo, getBoundingClientRect })
      Object.defineProperty(box, 'clientHeight', tall!)
    }
  })

  test('somebody else sent it: the account goes along, the desk says the new name, and the paper stays whose it is', async () => {
    const { root } = await open('/bills?id=b16')
    const paper = (): string => words(root.querySelector('[data-pane="main"] [data-mark="supplier"]'))
    const [was, account] = [title(root), field(root, 'account').value]
    expect([field(root, 'supplier').value, paper()]).toEqual([was, was])
    await press(field(root, 'supplier'))
    await type(field(root, 'supplier'), 'Fernspeed')
    await key('Enter')
    expect([title(root), field(root, 'account').value === account, paper()]).toEqual(['Fernspeed GmbH', false, was])
    expect(words(root.querySelector('main form'))).toContain(`Paper: ${was}`)
    await send()
    expect(books.bills['b16']).toMatchObject({ stage: 'approved', supplier: 'fernspeed', account: '4920', read: { supplier: 'moewe', account: '4730' } })
    await key('z', { ctrlKey: true })
    expect([books.bills['b16']!.supplier, title(root)]).toEqual(['moewe', 'Fernspeed GmbH'])
  })

  test('a second copy shows the other paper instead of the fields, and is discarded or kept', async () => {
    const { root } = await open('/bills?id=b15')
    expect([field(root, 'net'), words(root.querySelector('main .copy table'))]).toEqual([null as never, 'This onescanned, 07.12.The otherby mail, 03.12.Bill numberL-20417L-20417Date03.12.202603.12.2026Total609.76609.76'])
    await press(button(root, 'It is another bill'))
    expect([field(root, 'net').value, button(root, 'Ask Jonas')]).toEqual(['512.40', expect.anything()])
    // What somebody has decided stands in the bill, and the other one stays in sight of whoever approves it.
    expect([books.bills['b15']!.another, words(root.querySelector('main form'))]).toEqual([true, expect.stringContaining('Bill L-20417 of this supplier is there already, of 03.12.2026 over 609.76.')])
    await key('z', { ctrlKey: true })
    // The keys go on from one to the next: what they approve one by one they must not throw away.
    await send()
    expect(books.bills['b15']).toBeDefined()
    await press(button(root, 'Discard this copy'))
    expect([books.bills['b15'], tabs(root)]).toEqual([undefined, ['To check 4', 'To pay 4', 'All 15']])
  })

  test('from the name of a document the keyboard goes into its fields, not through the size of the page', async () => {
    const { root } = await open('/bills?id=b14')
    const [first] = all(root, '[data-pane="main"] :is(input, button)').filter((each) => each.dataset['action'] !== 'discardBill')
    expect(first).toBe(field(root, 'supplier'))
  })

  test('Jonas gets it with a question that is written already, and can be relieved of it', async () => {
    const { root } = await open('/bills?id=b16')
    await press(button(root, 'Ask Jonas'))
    expect(root.querySelector<HTMLTextAreaElement>('main textarea')!.value).toBe('There is no due date on it. When do they want the money?')
    await send()
    expect([books.bills['b16']!.stage, title(root), tabs(root)[0]]).toEqual(['returned', 'Farbwerk Lorenz GmbH', 'To check 4'])
    expect(words(root.querySelector('[data-pane="list"]'))).toContain('With Jonas1')
    await findAction('takeBackBill')!.run({ bill: 'b16' })
    expect(books.bills['b16']!.stage).toBe('check')
  })

  test('a question that is begun stays with its bill while one looks at another', async () => {
    const { root, go } = await open('/bills?id=b16')
    const text = (): HTMLTextAreaElement => root.querySelector<HTMLTextAreaElement>('main textarea')!
    await press(button(root, 'Ask Jonas'))
    await type(text(), 'Ask them for the day, and for the last bill.')
    await go('/bills?id=b11')
    await press(button(root, 'Ask Jonas'))
    expect(text().value).toBe('')
    await go('/bills?id=b16')
    await press(button(root, 'Ask Jonas'))
    expect(text().value).toBe('Ask them for the day, and for the last bill.')
  })

  test('a day that Jonas found out is said beside the field, and the paper still names none', async () => {
    const { root } = await open('/bills?id=b16')
    const printed = (): string => words(root.querySelector('[data-pane="main"] .ui-paper'))
    const before = printed()
    await press(button(root, 'Ask Jonas'))
    await send()
    hear(notesOn('bills', 'b16').at(-1)!)
    await settle(8)
    await press(all(root, '[data-pane="list"] li button').find((each) => words(each).includes('Kurierdienst')))
    expect(words(root.querySelector('main form'))).toContain('Not on the paper. Jonas asked them.')
    expect(words(root.querySelector('main form'))).not.toContain('The paper names no day')
    expect(printed()).toBe(before)
  })

  test('a day that was assumed goes along with the date of the bill, until somebody says one', async () => {
    const { root } = await open('/bills?id=b16')
    expect([field(root, 'date').value, field(root, 'due').value]).toEqual(['07.12.2026', '21.12.2026'])
    await fill(field(root, 'date'), '08.12.2026')
    expect(field(root, 'due').value).toBe('22.12.2026')
    expect(words(root.querySelector('[data-row="b16"]'))).toContain('due 22.12.')
    await fill(field(root, 'due'), '30.12.2026')
    await fill(field(root, 'date'), '04.12.2026')
    expect(field(root, 'due').value).toBe('30.12.2026')
  })

  test('a bill of November that Jonas has is still missing in November', async () => {
    const { root, go } = await open('/bills?id=b11')
    const head = (): string => words(root.querySelector('[data-pane="list"] .ui-pane-head'))
    await press(button(root, 'Ask Jonas'))
    await type(root.querySelector('main textarea')!, 'Did we get all twelve?')
    await send()
    expect(missingIn('2026-11').bills).toBe(1)
    await press(root.querySelector<HTMLElement>('[data-action="matchReceipt"]'))
    expect(head()).toContain('1 document of November waits for an answer')
    await go('/vat/2026-11')
    expect(words(root.querySelector('[data-check="bills"]'))).toContain('1 bill is not checked')
  })

  test('an address with a document nobody knows says so, and offers no other one to approve', async () => {
    const { root } = await open('/bills?id=b99')
    expect(words(root.querySelector('[data-pane="main"]'))).toContain('This document is not here any more')
    expect(root.querySelector('main [data-action="approveBill"]')).toBeNull()
    await press(button(root, 'Documents to check'))
    expect(title(root)).toBe('Papierkontor Eider GmbH')
  })

  test('the list says what the form says while it is corrected', async () => {
    const { root } = await open('/bills?id=b14')
    const row = (): string => words(root.querySelector('[data-pane="list"] [data-row="b14"]'))
    expect(row()).toContain('609.76')
    await fill(field(root, 'net'), '463.20')
    await press(root.querySelector<HTMLElement>('main .ui-money-input__rest'))
    expect(row()).toContain('551.21')
  })

  test('a date that is corrected or just empty moves nothing before it is approved', async () => {
    const { root } = await open('/bills?id=b11')
    const heads = (): string[] => all(root, '[data-pane="list"] [data-row^="head"]').map(words)
    const before = [heads(), words(root.querySelector('[data-pane="list"] .ui-pane-head'))]
    await fill(field(root, 'date'), '')
    expect([heads(), words(root.querySelector('[data-pane="list"] .ui-pane-head'))]).toEqual(before)
    await fill(field(root, 'due'), '')
    await send()
    await expect(findAction('approveBill')!.run({ bill: 'b11' })).rejects.toThrow('The date is missing.')
    await fill(field(root, 'due'), '31.12.2026')
    await fill(field(root, 'date'), '01.12.2026')
    expect([heads(), words(root.querySelector('[data-pane="list"] .ui-pane-head'))]).toEqual(before)
    await send()
    expect([books.bills['b11']!.stage, books.bills['b11']!.date]).toEqual(['approved', '2026-12-01'])
  })

  test('a file that fails stops the ones after it, and none of them is lost', async () => {
    const { root, context } = await open('/bills', { show: 'offline' })
    const wait = async (): Promise<void> => {
      context.clock.set(context.clock.now() + 2000)
      await settle(8)
    }
    await choosing(['a.pdf', 'b.pdf', 'c.pdf'], () => press(root.querySelector<HTMLElement>('[data-action="uploadBill"]')))
    await wait()
    expect(words(root.querySelector('.reading'))).toContain('2 more wait.')
    Object.assign(context.show, { value: 'normal' })
    await press(button(root.querySelector('.reading')!, 'Run again'))
    for (let turn = 0; turn < 12; turn++) await wait()
    expect(Object.values(books.bills).filter(({ reading }) => reading?.from === 'upload' && reading.arrived === '2026-12-08')).toHaveLength(3)
    expect(root.querySelector('.reading')).toBeNull()
  })

  test('the whole page goes back to its strip when somebody writes', async () => {
    const { root } = await open('/bills?id=b11')
    await press(button(root.querySelector('main .paper')!, 'Whole page'))
    expect(root.querySelector('main .work')!.hasAttribute('data-tall')).toBe(true)
    field(root, 'no').focus()
    await settle(4)
    expect(root.querySelector('main .work')!.hasAttribute('data-tall')).toBe(false)
  })

  test('a number that is there already is said at the field, and it is not posted twice', async () => {
    const { root } = await open('/bills?id=b14')
    await fill(field(root, 'no'), 'l-20388 ')
    expect(words(root.querySelector('main form'))).toContain('Bill L-20388 of this supplier is there already')
    await send()
    expect(books.bills['b14']!.stage).toBe('check')
    expect(words(root.querySelector('.ui-pane-foot [role="alert"]'))).toBe('Bill L-20388 of this supplier is there already.')
  })

  test('a receipt whose VAT does not fit is not reconciled either', async () => {
    const { root } = await open('/bills?id=r5')
    await fill(field(root, 'vat'), '1.00')
    await send()
    expect([books.receipts['r5']!.status, books.lines['t26']!.reconciled, document.activeElement]).toEqual(['inbox', false, field(root, 'vat')])
  })

  test('nothing is approved while its paper is not there', async () => {
    const { root } = await open('/bills?id=b11', { show: 'error' })
    expect([button(root, 'Approve and next'), button(root, 'Ask Jonas')]).toEqual([undefined as never, undefined as never])
    await send()
    expect(books.bills['b11']!.stage).toBe('check')
    // It says so where it would stand, and is asked for again there.
    await press(button(root.querySelector('main .paper')!, 'Retry'))
    await new Promise((resolve) => setTimeout(resolve, 950))
    await settle(8)
    await send()
    expect(books.bills['b11']!.stage).toBe('approved')
  })

  test('once all of them are checked it says what is ready to be paid and leads there', async () => {
    const { root, router } = await open('/bills')
    for (let count = 0; count < 5; count++) if (button(root, 'Discard this copy')) await press(button(root, 'Discard this copy')); else await send()
    expect(words(root.querySelector('main .ui-empty-state'))).toBe('Everything is checked.7 bills are ready to pay, 7,912.81.Go to payments')
    expect(words(document.activeElement)).toBe('Go to payments')
    await press(button(root, 'Go to payments'))
    expect(router.currentRoute.value.path).toBe('/bills/pay')
  })

  test('an approved one is found among all of them', async () => {
    const { router } = await open('/bills?id=b12')
    await settle(20)
    expect(router.currentRoute.value.fullPath).toBe('/bills/all?id=b12')
  })

  test('a refusal says why and leaves everything as it was', async () => {
    const { root } = await open('/bills', { show: 'refuse' })
    await send()
    expect([title(root), books.bills['b11']!.stage]).toEqual(['Papierkontor Eider GmbH', 'check'])
    await new Promise((resolve) => setTimeout(resolve, 100))
    await settle(20)
    expect(words(root.querySelector('.ui-pane-foot [role="alert"]'))).toBe('You are not allowed to do this.')
  })
})

describe('to pay', () => {
  const figure = (root: ParentNode): string => /[−\d][\d,]*\.\d\d/.exec(words(root.querySelector('main .ui-figure')))![0]

  test('a tick and another day change what is left on the account', async () => {
    const { root } = await open('/bills/pay')
    expect([rows(root).slice(0, 4).length, words(root.querySelector('main tfoot')), figure(root)]).toEqual([4, '4 bills, 255.61 of it today4,899.31', '3,988.48'])
    expect(words(root.querySelector('main'))).toContain('Unless invoices are paid, 6,019.97 will be missing on 04.01.2027. Overdue already: 3,518.60. Remind customers')
    expect(words(root.querySelector('main .ui-figure'))).toContain('Lowest balance if invoices are paid on time')
    expect(words(root.querySelector('main [aria-keyshortcuts]'))).toStartWith('Order 4,899.31')
    await press(all(root, 'main tbody tr')[1]!.querySelector('input[type="checkbox"]') as HTMLElement)
    expect(words(root.querySelector('main [aria-keyshortcuts]'))).toStartWith('Order 1,719.31')
    expect([words(root.querySelector('main tfoot')), figure(root)]).toEqual(['3 of 4 bills, 255.61 of it today1,719.31', '7,168.48'])
    await press(root.querySelector<HTMLElement>('main input[name="countInvoices"]'))
    expect(figure(root)).toBe('−2,839.97')
    // Now the figure says it itself.
    expect(words(root.querySelector('.lowest'))).toContain('Lowest balance without open invoices')
    expect(words(root.querySelector('.lowest'))).not.toContain('Unless invoices are paid')
    await fill(field(root, 'payOn-b12'), '19.12.')
    expect([words(root.querySelector('main tbody [role="alert"]')), books.bills['b12']!.payOn]).toEqual(['No bank pays on 19.12.2026. Choose a working day.', undefined])
    await fill(field(root, 'payOn-b12'), '18.12.')
    expect(books.bills['b12']!.payOn).toBe('2026-12-18')
  })

  test('a day that is refused holds the order back, and unticked it does not', async () => {
    const { root } = await open('/bills/pay')
    await fill(field(root, 'payOn-b12'), '12.12.')
    await send()
    expect([document.querySelector('dialog[open]'), document.activeElement]).toEqual([null, field(root, 'payOn-b12')])
    await press(field(root, 'payOn-b12').closest('tr')!.querySelector<HTMLElement>('input[type="checkbox"]'))
    await send()
    expect(words(document.querySelector('dialog[open]'))).toContain('Order 3 payments?')
  })

  test('before the books are there the key orders nothing', async () => {
    await open('/bills/pay', { show: 'loading' })
    await send()
    expect(document.querySelector('dialog[open]')).toBeNull()
  })

  test('from a row the key orders, too; an invoice that is due on a Saturday comes in on the Monday after', async () => {
    const { root } = await open('/bills/pay')
    all(root, 'main tbody tr')[0]!.focus()
    await send()
    expect(words(document.querySelector('dialog[open]'))).toContain('Order 4 payments?')
    const comes = (date: string): string[] => cashWith([]).find((day) => day.date === date)!.income.map(({ of }) => of)
    expect([comes('2027-01-02'), comes('2027-01-04')]).toEqual([[], ['RE-2026-0194']])
  })

  test('what the bank has paid already is not offered a second time', async () => {
    const { root } = await open('/bills/pay')
    unreconcileLine('t23')
    await settle(8)
    expect(billState(books.bills['b07']!)).toBe('approved')
    expect(rows(root).some((each) => each.includes('L-20388'))).toBe(false)
    expect(() => orderPayments(['b07'])).toThrow('leftAlready')
  })

  test('a company that starts today owes nobody wages', async () => {
    await open('/bills/pay', { show: 'empty' })
    expect(direct.value).toEqual([])
  })

  test('the discount decides the day, and a later one says what it costs', async () => {
    const { root, go } = await open('/bills')
    await findAction('discardBill')!.run({ bill: 'b15' })
    await findAction('approveBill')!.run({ bill: 'b14' })
    await go('/bills/pay')
    const row = (): string => rows(root).find((each) => each.includes('L-20417'))!
    expect(row()).toContain('12.20 until 13.12.')
    expect(row()).toContain('597.56')
    await fill(field(root, 'payOn-b14'), '16.12.2026')
    expect([row().includes('12.20 lost'), row().includes('609.76')]).toEqual([true, true])
  })

  test('ordering asks, waits for the bank, and can be cancelled until the money has left', async () => {
    const { root } = await open('/bills/pay')
    await send()
    const dialog = all(document, 'dialog').find((each) => words(each.querySelector('h2')).startsWith('Order'))!
    expect(words(dialog)).toContain('Order 4 payments?From: Account ending 4471')
    expect(words(dialog.querySelector('tfoot'))).toBe('Total4,899.31')
    await press(button(dialog, 'Order 4,899.31'))
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await settle(20)
    expect([Object.keys(books.orders).sort(), billState(books.bills['b12']!), words(document.activeElement)]).toEqual([['b03', 'b08', 'b10', 'b12'], 'ordered', 'Ordered'])
    expect(words(root.querySelector('main .bills'))).toContain('No bills to pay5 documents still have to be checked.')
    await press(button(root, 'Cancel all'))
    expect(books.orders).toEqual({})
  })

  // Undo in a toast, or a colleague: the bank got another day than the one somebody said yes to.
  test('the bank gets what stood in the question, or nothing', async () => {
    await open('/bills/pay')
    await send()
    const dialog = all(document, 'dialog').find((each) => words(each.querySelector('h2')).startsWith('Order'))!
    setPayDate('b12', '2026-12-18')
    await press(button(dialog, 'Order 4,899.31'))
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await settle(20)
    expect([books.orders, words(dialog)]).toEqual([{}, expect.stringContaining('The payment of bill 1101 is another one by now. Cancel, and look at its day and amount again.')])
  })

  test('an order that is cancelled is named with what was ordered, not with the whole bill', async () => {
    const { go } = await open('/bills')
    await findAction('discardBill')!.run({ bill: 'b15' })
    await findAction('approveBill')!.run({ bill: 'b14' })
    await go('/bills/pay')
    await findAction('orderPayments')!.run({ bills: 'b14' })
    await findAction('cancelOrder')!.run({ bill: 'b14' })
    expect(toasts.at(-1)!.message).toBe('Order cancelled: Farbwerk Lorenz GmbH, 597.56')
  })

  // Wages go out on the day the invoices come in, and nobody knows what the bank books first.
  test('where the money comes in on the very day it is needed, it says how much is missing until then', async () => {
    const { root } = await open('/bills/pay')
    expect(words(root.querySelector('main .ui-figure'))).toContain('205.92')
  })

  test('what has come for an overdue invoice is not overdue any more, though its line is not reconciled yet', async () => {
    const { root } = await open('/bills/pay')
    askAboutLine('t29', 'jonas', 'Who is it?')
    hearAboutLine('t29')
    await settle(8)
    expect(words(root.querySelector('.lowest'))).toContain('Overdue already: 3,018.60.')
  })

  // On a phone the days are not in the list: the key did nothing, and nothing said why.
  test('a refused day that is out of sight holds nothing back', async () => {
    const { root } = await open('/bills/pay')
    const refused = field(root, 'payOn-b12')
    await fill(refused, '12.12.')
    refused.checkVisibility = () => false
    await send()
    expect(words(document.querySelector('dialog[open]'))).toContain('Order 4 payments?')
  })
})

describe('all', () => {
  test('before the first bill each of the three views asks for it, with one button', async () => {
    const { root, go } = await open('/bills', { show: 'empty' })
    for (const path of ['/bills', '/bills/pay', '/bills/all']) {
      await go(path)
      expect([path, all(root, 'main button').map(words).filter((name) => name === 'Upload a document')]).toEqual([path, ['Upload a document']])
    }
  })

  test('a bill that was booked again after its month was filed shows the entry that counts', async () => {
    const { go } = await open('/bills/all?id=b10')
    const drawer = (): string => words(document.querySelector('.ui-detail-drawer__panel .booked'))
    expect(drawer()).toContain('4955')
    write((to) => to.patch('periods', '2026-11', { state: 'filed' }))
    reverseEntry('e-b10', { text: 'Bookkeeping support', postings: books.entries['e-b10']!.postings.map((each) => (each.no === '4955' ? { ...each, no: '4930' } : each)) })
    await go('/bills/all')
    await go('/bills/all?id=b10')
    expect(drawer()).toContain('4930')
    expect(drawer()).not.toContain('4955')
    expect(drawer()).toContain('Written on 08.12.2026 in place of the first one')
  })

  test('search and order stand in the address, a row opens the bill with what happened to it', async () => {
    const { root, router } = await open('/bills/all?q=lorenz&sort=-gross')
    expect(rows(root)).toHaveLength(3)
    await press(all(root, 'main tbody tr')[2])
    expect(router.currentRoute.value.query).toEqual({ q: 'lorenz', sort: '-gross', id: 'b07' })
    const drawer = document.querySelector('.ui-detail-drawer__panel')
    expect(words(drawer)).toContain('Farbwerk Lorenz GmbH, L-20388')
    expect(words(drawer)).toContain('459.34 paid, bank line')
  })

  test('an approval is taken back from the drawer', async () => {
    const { root } = await open('/bills/all?id=b12')
    expect(words(document.querySelector('.ui-detail-drawer__panel'))).toContain('To be paid on 11.12.2026')
    await press(button(document.querySelector('.ui-detail-drawer__panel')!, 'Back to checking'))
    expect([books.bills['b12']!.stage, tabs(root)[0]]).toEqual(['check', 'To check 6'])
  })
})
