// The first screen as a visitor uses it: the minute of the story by mouse, a line by keyboard alone,
// what is refused, and the address. Every figure comes from the specification, not from the page.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { findAction } from '../../../../ui/agent/registry'
import { reconcileLine } from './commands/bank'
import { recordPayment } from './commands/invoices'
import { books, write } from './state/books'
import { openOf } from './state/derived'
import { all, button, key, open, press, type, wide, words } from './testing'

const equation = (root: ParentNode): string[] => all(root, '.equation .value').map((value) => words(value).split(/(?<=\.\d\d)/)[0]!)
const tabs = (root: ParentNode): string[] => all(root, '[data-page="bank.lines"] .ui-page-header [role="tab"]').map(words)
const row = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-row="${id}"]`)!
/** The button in the row, and the row itself. */
const act = (root: ParentNode, id: string): HTMLElement => row(root, id).querySelector<HTMLElement>('.ui-item__action button')!
const press_ = (root: ParentNode, id: string): HTMLElement => row(root, id).querySelector<HTMLElement>('.ui-item__press')!
/** The line the focus is on. */
const at = (): string | undefined => document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row']
const pane = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('[data-pane="main"]')!
const confirmOpen = (): Promise<boolean> => key('Enter', { ctrlKey: true })
/** Somebody corrects a card slip of November by a euro. */
const reverseCard = (): void => void write((to) => to.put('entries', { id: 'fix', date: '2026-11-30', text: 'Card slip corrected', source: 'correction', of: 'e-r4', postings: [{ no: '1730', amount: 100 }, { no: '4930', amount: -100 }] }))
/** Opens a line that is not certain, and confirms it there. */
async function look(root: ParentNode, id: string): Promise<void> {
  await press(act(root, id))
  expect([at(), document.activeElement?.tagName]).toEqual([undefined, 'H2'])
  await press(pane(root).querySelector<HTMLElement>('[data-action="reconcileLine"]'))
}

describe('the minute of the story', () => {
  test('ten lines are reconciled, and ledger plus open lines is the bank statement after every press', async () => {
    const { root, context } = await open()
    const follows = async (press_: () => Promise<unknown>, ledger: string, rest: string, left: string): Promise<void> => {
      await press_()
      expect(equation(root)).toEqual([ledger, rest, '17,714.30'])
      expect(tabs(root)[0]).toBe(`To reconcile ${left}`)
    }
    await follows(async () => undefined, '19,468.96', '\u22121,754.66', '10')
    expect(words(row(root, 't17'))).toContain('Invoice RE-2026-0187, 2 % discount')
    await follows(() => press(act(root, 't17')), '21,801.36', '\u22124,087.06', '9')
    expect(words(button(root, 'Confirm 5 clear matches'))).toBeTruthy()
    await follows(() => press(root.querySelector<HTMLElement>('[data-action="reconcileClearLines"]')), '13,972.27', '3,742.03', '4')
    // What is not certain is confirmed where one sees why.
    expect(['t26', 't32', 't34'].map((id) => words(act(root, id)))).toEqual(['Check', 'Check', 'Check'])
    await follows(() => look(root, 't26'), '13,885.87', '3,828.43', '3')
    await follows(() => look(root, 't32'), '17,455.87', '258.43', '2')
    await follows(() => look(root, 't34'), '17,214.30', '500.00', '1')

    await press(button(pane(root), 'Ask someone'))
    expect(pane(root).querySelector('textarea')!.value).toBe('Who is Marten Ahlers? 500.00 came in on 30.11.2026 with the text “Abschlag Speisekarten”.')
    await press(button(pane(root), 'Ask Jonas Wirth'))
    expect(tabs(root)).toEqual(['To reconcile 0', 'Waiting for an answer 1', 'Reconciled 31'])
    expect(words(root.querySelector('.ui-empty-state'))).toContain('1 line waits for an answer')
    expect(words(document.activeElement)).toBe('Show it')
    context.clock.set(context.clock.now() + 2000)
    await settle(8)
    expect(words(row(root, 't29'))).toContain('Part of invoice RE-2026-0185')
    expect(words(pane(root))).toContain('Marten Ahlers runs Café Zwieback.')
    expect(words(pane(root))).toContain('Still open after this690.00')
    await follows(() => look(root, 't29'), '17,714.30', '0.00', '0')
    expect(words(root.querySelector('.ui-empty-state'))).toContain('Ledger and bank agree at 17,714.30.')
  })

  test('everything can be taken back, down to the first figure', async () => {
    const { root } = await open()
    await press(root.querySelector<HTMLElement>('[data-action="reconcileClearLines"]'))
    await look(root, 't32')
    await key('z', { code: 'KeyZ', ctrlKey: true })
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(equation(root)).toEqual(['19,468.96', '\u22121,754.66', '17,714.30'])
    expect(tabs(root)).toEqual(['To reconcile 10', 'Reconciled 22'])
  })
})

describe('by keyboard', () => {
  test('one stop of Tab, keys from line to line, confirmed from the list or from the open line, and what is taken back is up again', async () => {
    const { root, router } = await open()
    expect(all(root, '[data-pane="list"] [data-row] :is(button, a)').filter((each) => each.tabIndex === 0)).toEqual([press_(root, 't17'), act(root, 't17')])
    act(root, 't17').focus()
    await key('ArrowDown')
    await key('j', { code: 'KeyJ' })
    expect([at(), words(document.activeElement), words(pane(root).querySelector('h2'))]).toEqual(['t27', 'Confirm', 'Edition Queller'])
    // A held Enter does not press the button of the next line.
    expect(await key('Enter', { repeat: true })).toBe(false)
    await press(act(root, 't27'))
    expect(at()).toBe('t28')
    press_(root, 't28').focus()
    await key('ArrowRight')
    expect(words(document.activeElement)).toBe('Kontof\u00FChrung')
    await confirmOpen()
    expect([words(document.activeElement), router.currentRoute.value.query['line']]).toEqual(['Marten Ahlers', 't29'])
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect([words(pane(root).querySelector('h2')), router.currentRoute.value.query['line']]).toEqual(['Kontof\u00FChrung', 't28'])
    await key('Escape')
    expect(at()).toBe('t28')
  })

  test('a form takes the focus and gives it back to the name of the line', async () => {
    const { root } = await open('/?line=t29')
    await press(button(pane(root), 'Ask someone'))
    expect(document.activeElement?.getAttribute('name')).toBe('to')
    await key('Escape')
    expect(words(document.activeElement)).toBe('Marten Ahlers')
  })
})

describe('what is certain, and what is not', () => {
  test('the lines that say why somebody has to look are the ones the one press for all leaves', async () => {
    const { root } = await open()
    const look = (): string[] => all(root, '[data-row]:has(.look)').map((each) => each.dataset['row']!)
    const doubtful = look()
    expect(doubtful.map((id) => words(row(root, id).querySelector('.look')))).toEqual(['Without a number: Receipt, Diesel, van', 'No match. Who is this?', 'The text says 0129, the invoice is 0192', 'Without a number: Bill 7731-11, Electricity, November instalment'])
    await press(root.querySelector<HTMLElement>('[data-action="reconcileClearLines"]'))
    expect(all(root, '[data-pane="list"] .ui-item').map((each) => each.closest<HTMLElement>('[data-row]')!.dataset['row'])).toEqual(doubtful)
  })

  test('the press for all is there for the lines one sees, and the connection is renewed beside the day it ends', async () => {
    const { root, go } = await open()
    expect(all(root, '.ui-page-header .ui-page-actions [data-action]').map((each) => each.dataset['action'])).toEqual(['fetchLines', 'reconcileClearLines'])
    await go('/?tab=reconciled')
    expect(root.querySelector('main [data-action="reconcileClearLines"]')).toBeNull()
    expect(words(root.querySelector('.ui-page-header__subtitle'))).toBe('Account ending 4471, connected until 14.12.2026. Renew connection')
    await press(root.querySelector<HTMLElement>('.ui-page-header__subtitle button'))
    expect(books.connections['bank']!.until).toBe('2027-06-06')
    expect(words(root.querySelector('.ui-page-header__subtitle'))).toBe('Account ending 4471')
  })

  test('the month whose return is due says so at its lines; once they are done the head of the list leads on', async () => {
    const { root } = await open()
    expect(words(row(root, 'head:2026-11'))).toBe('November 20265VAT return due Thursday')
    expect(words(root.querySelector('[data-pane="list"] .ui-pane-head'))).toBe('')
    for (const id of ['t17', 't27', 't28']) await press(act(root, id))
    await look(root, 't26')
    await press(button(pane(root), 'Ask someone'))
    await press(button(pane(root), 'Ask Jonas Wirth'))
    expect(words(root.querySelector('[data-pane="list"] .ui-pane-head'))).toBe('VAT for November, due Thursday1 bank line of November waits for an answer')
  })

  test('what a search hides is not confirmed along', async () => {
    const { root, go } = await open('/?q=kranspeicher')
    const clear = (): HTMLElement => root.querySelector<HTMLElement>('[data-action="reconcileClearLines"]')!
    const seen = all(root, '[data-pane="list"] [data-row]:not([data-row^="head"])').map((each) => each.dataset['row'])
    expect([seen, words(clear())]).toEqual([['t17'], 'Confirm 1 clear match'])
    await press(clear())
    await go('/')
    expect([tabs(root)[0], words(clear())]).toEqual(['To reconcile 9', 'Confirm 5 clear matches'])
  })

  test('what the bank says and the books cannot explain is a term of its own', async () => {
    const { root } = await open()
    expect(root.querySelector('.equation .apart')).toBeNull()
    write((to) => to.patch('connections', 'bank', { balance: 1_771_430 + 12_00 }))
    await settle(4)
    expect(equation(root)).toEqual(['19,468.96', '\u22121,754.66', '12.00', '17,726.30'])
    expect(words(root.querySelector('.equation .apart'))).toBe('Not explained12.00')
  })

  test('the difference under the ledger is that of the last press', async () => {
    const { root } = await open()
    await press(act(root, 't17'))
    await look(root, 't26')
    expect(words(root.querySelector('.equation .moved'))).toBe('\u221286.40')
  })
})

describe('while a colleague is asked', () => {
  /** Asks Jonas about the open line and goes on to `next`, or stays at the one that is up then. */
  async function askAnd(root: ParentNode, next?: string): Promise<void> {
    await press(button(pane(root), 'Ask someone'))
    await press(button(pane(root), 'Ask Jonas Wirth'))
    if (next) await press(press_(root, next))
  }
  const answered = async (clock: { now: () => number; set: (to: number) => void }): Promise<void> => {
    clock.set(clock.now() + 2000)
    await settle(8)
  }
  const open_ = (root: ParentNode): string => words(pane(root).querySelector('h2'))

  test('the answer takes nobody away from the line they are on, and ends no word half way', async () => {
    // t26 keeps the proposal it had and only gets the words of Jonas.
    const { root, router, context } = await open('/?line=t26')
    await askAnd(root, 't29')
    await press(button(pane(root), 'Ask someone'))
    const field = pane(root).querySelector('textarea')!
    field.focus()
    await type(field, 'Do you know')
    await answered(context.clock)
    expect([open_(root), router.currentRoute.value.query['line']]).toEqual(['Marten Ahlers', 't29'])
    expect([document.activeElement === field, field.isConnected, field.value]).toEqual([true, true, 'Do you know'])
    expect(words(row(root, 't26'))).toContain('Without a number: Receipt, Diesel, van')
    expect(all(document, '.ui-toast').map(words).join(' ')).toContain('Jonas Wirth answered about Tankstelle Westring')
  })

  test('nor from the first one, which is open without having been chosen', async () => {
    const { root, context } = await open()
    await askAnd(root)
    expect(open_(root)).toBe('Tankstelle Westring')
    await press(button(pane(root), 'Something else'))
    await answered(context.clock)
    expect([open_(root), words(pane(root).querySelector('form h3'))]).toEqual(['Tankstelle Westring', 'What does it belong to?'])
    expect(row(root, 't17')).toBeTruthy()
  })

  test('a question that is taken back brings its line up again', async () => {
    const { root } = await open('/?line=t26')
    await askAnd(root, 't29')
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(open_(root)).toBe('Tankstelle Westring')
  })
})

describe('when the proposal is not right', () => {
  test('why it was refused goes with the change that puts it right, and is not said of another way', async () => {
    const { root } = await open('/?line=t29')
    const box = (number: string): HTMLElement => all(pane(root), '.choices li').find((each) => words(each).includes(number))!.querySelector('input')!
    const alert = (): string => words(pane(root).querySelector('.ui-pane-foot [role="alert"]'))
    await press(button(pane(root), 'Confirm'))
    expect(alert()).toBe('Choose what this line belongs to first.')
    await press(button(pane(root), 'Transfer'))
    expect(alert()).toBe('')
    await press(button(pane(root), 'Invoice'))
    await press(box('RE-2026-0181'))
    await press(button(pane(root), 'Confirm'))
    expect(alert()).toBe('9.72 of this payment are still left.')
    // Looking for the next one changes nothing about it.
    await type(pane(root).querySelector<HTMLInputElement>('[name="find"]')!, '0169')
    expect(alert()).toBe('9.72 of this payment are still left.')
    await press(box('RE-2026-0169'))
    expect([alert(), words(pane(root).querySelector('.left'))]).toEqual(['', 'Left of this payment0.00'])
  })

  test('a rule without its word says so at the field', async () => {
    const { root } = await open('/?line=t29')
    reconcileLine('t29', { kind: 'account', no: '4970', text: 'Marten Ahlers' })
    await settle(8)
    await press(all(root, '[role="tab"]').find((each) => words(each).startsWith('Reconciled'))!)
    await press(press_(root, 't29'))
    await press(button(pane(root), 'Always do this'))
    const word = pane(root).querySelector<HTMLInputElement>('input[name="contains"]')!
    word.focus()
    await type(word, '')
    pane(root).querySelector('form')!.requestSubmit()
    await settle(8)
    expect([word.getAttribute('aria-invalid'), words(word.closest('.ui-field')!.querySelector('[role="alert"]'))]).toEqual(['true', 'Fill this in.'])
  })

  test('the whole amount has to go somewhere, and the form says what is missing', async () => {
    const { root } = await open('/?line=t29')
    expect(words(pane(root))).toContain('The payer is not a customer, and no open invoice is 500.00.')
    // What one chooses for and the button stay in sight while the list goes on: they are the foot of the pane.
    expect(words(pane(root).querySelector('.ui-pane-foot'))).toBe('Left of this payment500.00ConfirmAsk someone')
    await press(button(pane(root), 'Confirm'))
    expect(words(pane(root).querySelector('[role="alert"]'))).toBe('Choose what this line belongs to first.')
    const zwieback = all(pane(root), '.choices li').find((each) => words(each).includes('RE-2026-0185'))!
    await press(zwieback.querySelector('input'))
    expect(words(pane(root).querySelector('.left'))).toBe('Left of this payment0.00')
    expect(words(zwieback)).toContain('Of RE-2026-0185 remain 690.00It stays open')
    await press(button(pane(root), 'Confirm'))
    expect(tabs(root)).toEqual(['To reconcile 9', 'Reconciled 23'])
  })

  test('two invoices share the money: each gets its own part, and both stay open with the rest', async () => {
    const { root } = await open('/?line=t29')
    const choice = (number: string): HTMLElement => all(pane(root), '.choices li').find((each) => words(each).includes(number))!
    const field = (number: string): HTMLInputElement => choice(number).querySelector<HTMLInputElement>(`[name="given:${number}"]`)!
    const left = (): string => words(pane(root).querySelector('.left'))
    await press(choice('RE-2026-0185').querySelector('input'))
    expect([field('RE-2026-0185').value, left()]).toEqual(['500.00', 'Left of this payment0.00'])
    await type(field('RE-2026-0185'), '300')
    expect(left()).toBe('Left of this payment200.00')
    await press(choice('RE-2026-0190').querySelector('input'))
    expect([field('RE-2026-0190').value, left()]).toEqual(['200.00', 'Left of this payment0.00'])
    expect(pane(root).querySelector('[name="rest"]')).toBeNull()
    const before = ['RE-2026-0185', 'RE-2026-0190'].map((id) => openOf({ id }))
    await press(button(pane(root), 'Confirm'))
    expect(['RE-2026-0185', 'RE-2026-0190'].map((id) => openOf({ id }))).toEqual([before[0]! - 30000, before[1]! - 20000])
  })

  test('a part goes the way the money went, and the search knows amounts and what was sold', async () => {
    const { root } = await open('/?line=t29')
    const numbers = (): string[] => all(pane(root), '.choices .ui-checkbox__label, .choices label').map((each) => /RE-2026-\d+/.exec(words(each))?.[0]).filter((each, index, list) => each !== undefined && list.indexOf(each) === index) as string[]
    const search = pane(root).querySelector<HTMLInputElement>('[name="find"]')!
    await type(search, '1,190.00')
    expect(numbers()).toEqual(['RE-2026-0185'])
    await type(search, 'menus')
    expect(numbers()).toContain('RE-2026-0185')
    await press(all(pane(root), '.choices input')[0])
    const given = pane(root).querySelector<HTMLInputElement>('[name^="given:"]')!
    await type(given, '-500')
    await press(button(pane(root), 'Confirm'))
    expect([given.validity.valid, tabs(root)[0]]).toEqual([false, 'To reconcile 10'])
  })

  test('what becomes of a rest is asked again for the next document', async () => {
    const { root } = await open('/?line=t29')
    const box = (number: string): HTMLElement => all(pane(root), '.choices li').find((each) => words(each).includes(number))!.querySelector('input')!
    const chosen = (): string => words(pane(root).querySelector('[name="rest"]:checked')?.closest('label'))
    await press(box('RE-2026-0185'))
    await press(all(pane(root), 'label').find((each) => words(each).startsWith('It is a discount'))!.querySelector('input'))
    // 2 % is what was agreed with somebody, 58 % is a gift: that is said before it is posted.
    expect(chosen()).toBe('It is a discount58 % of what is open')
    await press(box('RE-2026-0185'))
    await press(box('RE-2026-0190'))
    expect(chosen()).toBe('It stays open')
  })

  test('an invoice that was paid meanwhile is said on the line, and it can no longer be confirmed', async () => {
    const { root } = await open('/?line=t32')
    recordPayment('RE-2026-0192', 3570_00)
    await settle(8)
    expect(words(row(root, 't32'))).toContain('RE-2026-0192 was paid meanwhile.')
    expect(words(act(root, 't32'))).toBe('Choose')
  })

  test('of a payment for two invoices the one is named that has no room for its part any more', async () => {
    const { root } = await open('/?line=t27')
    reconcileLine('t29', { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0189', amount: 50000 }] })
    await settle(8)
    expect(words(row(root, 't27'))).toContain('Only 35.50 of RE-2026-0189 is still open.')
    expect(words(pane(root).querySelector('.reason'))).toBe('Only 35.50 of RE-2026-0189 is still open.')
  })

  test('a discount nobody agreed on says how much it is, before and after', async () => {
    const { root } = await open('/?line=t29')
    await press(all(pane(root), '.choices li').find((each) => words(each).includes('RE-2026-0185'))!.querySelector('input'))
    await press(all(pane(root), 'label').find((each) => words(each).startsWith('It is a discount'))!.querySelector('input'))
    await press(button(pane(root), 'Confirm'))
    await press(all(root, '[role="tab"]').find((each) => words(each).startsWith('Reconciled'))!)
    expect(words(row(root, 't29'))).toContain('Invoice RE-2026-0185, 58 % discount')
    await press(press_(root, 't29'))
    expect(words(pane(root).querySelector('.settles'))).toContain('Discount, 58 %')
  })

  test('a link to a line that is reconciled by now leads to it, not to another one', async () => {
    const { root } = await open('/?line=t14')
    expect([tabs(root).find((each) => each.startsWith('Reconciled')), words(pane(root).querySelector('h2'))]).toEqual(['Reconciled 22', 'Edition Queller'])
    expect(pane(root).querySelector('[data-action="reconcileLine"]')).toBeNull()
  })

  test('the line somebody finds another match for is not confirmed with the others', async () => {
    const { root } = await open('/?line=t17')
    await press(button(pane(root), 'Something else'))
    await press(button(root, 'Confirm 5 clear matches'))
    expect([books.lines['t17']!.reconciled, tabs(root)[0]]).toEqual([false, 'To reconcile 5'])
  })

  test('Enter in the search confirms nothing, and what is searched keeps its field', async () => {
    const { root } = await open('/?line=t30')
    await press(button(pane(root), 'Something else'))
    const search = (): HTMLInputElement | null => pane(root).querySelector<HTMLInputElement>('[name="find"]')
    await type(search()!, 'M-12/26')
    search()!.focus()
    expect([await key('Enter'), await key('Enter', { isComposing: true })]).toEqual([false, true])
    for (const id of ['t28', 't34']) reconcileLine(id)
    await settle(8)
    expect([all(pane(root), '.choices li').length, search()?.value]).toEqual([1, 'M-12/26'])
  })

  test('a receipt that was set aside can be chosen again, and only one over the same amount is offered', async () => {
    const { root } = await open('/?line=t26')
    await press(button(pane(root), 'Not this one'))
    const choice = (): HTMLElement => all(pane(root), '.choices li').find((each) => words(each).includes('Receipt, Diesel, van'))!
    expect(words(choice())).toContain('from 26.11.2026, same amount')
    // It is the whole line: beside a bill it takes its place.
    await press(all(pane(root), '.choices li')[1]!.querySelector('input'))
    await press(choice().querySelector('input'))
    expect([all(pane(root), '.choices input[type="checkbox"]').filter((each) => (each as HTMLInputElement).checked).length, words(pane(root).querySelector('.left'))]).toEqual([1, 'Left of this payment0.00'])
    await press(button(pane(root), 'Confirm'))
    expect([books.receipts['r5']!.status, books.lines['t26']!.reconciled]).toEqual(['posted', true])
    const other = await open('/?line=t34')
    await press(button(pane(other.root), 'Something else'))
    expect(all(pane(other.root), '.choices li').some((each) => words(each).includes('Receipt'))).toBe(false)
  })

  test('what is begun in a form stays with its line', async () => {
    const { root } = await open('/?line=t29')
    const box = (number: string): HTMLInputElement => all(pane(root), '.choices li').find((each) => words(each).includes(number))!.querySelector('input')!
    await press(box('RE-2026-0185'))
    await type(pane(root).querySelector<HTMLInputElement>('[name="given:RE-2026-0185"]')!, '300')
    await press(button(pane(root), 'Ask someone'))
    await type(pane(root).querySelector('textarea')!, 'Does anybody know him?')
    await key('Escape')
    expect([box('RE-2026-0185').checked, words(pane(root).querySelector('.left'))]).toEqual([true, 'Left of this payment200.00'])
    await press(press_(root, 't30'))
    await press(press_(root, 't29'))
    await press(button(pane(root), 'Ask someone'))
    expect(pane(root).querySelector('textarea')!.value).toBe('Does anybody know him?')
    // Sent, it is no longer something that is begun.
    await press(button(pane(root), 'Ask Jonas Wirth'))
    await press(root.querySelector<HTMLElement>('.ui-toast button, [data-action="undo"]') ?? document.querySelector<HTMLElement>('.ui-toast button'))
    await press(press_(root, 't29'))
    await press(button(pane(root), 'Ask someone'))
    expect(pane(root).querySelector('textarea')!.value).toStartWith('Who is Marten Ahlers?')
  })

  test('several documents each say what stays open on them', async () => {
    const { root } = await open()
    reconcileLine('t29', { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 30000 }, { of: 'invoice', id: 'RE-2026-0190', amount: 20000 }] })
    await settle(8)
    await press(all(root, '[role="tab"]').find((each) => words(each).startsWith('Reconciled'))!)
    await press(press_(root, 't29'))
    expect(words(pane(root).querySelector('.settles'))).toMatch(/Still open on RE-2026-0185890\.00Still open on RE-2026-0190[\d,.]+$/)
  })

  test('a line that rests on a balance is one to look at once the balance is another', async () => {
    const { root } = await open()
    expect(words(act(root, 't33'))).toBe('Confirm')
    reverseCard()
    await settle(8)
    expect([words(act(root, 't33')), words(row(root, 't33').querySelector('.look')), words(button(root, 'Confirm 5 clear matches'))]).toEqual(['Check', 'The balance of 1730 Credit card has changed', 'Confirm 5 clear matches'])
    await press(act(root, 't33'))
    expect(words(pane(root).querySelector('.reason'))).toContain('It was the balance of 1730 Credit card on 30.11.2026, which is 280.05 by now.')
  })

  test('a line goes to an account, gets another one, and a rule for the next time', async () => {
    const { root, go } = await open('/?line=t29')
    await press(button(pane(root), 'Account'))
    const field = pane(root).querySelector<HTMLInputElement>('input[role="combobox"], input[name="account"]')!
    field.focus()
    await type(field, '4970')
    await key('ArrowDown')
    await key('Enter')
    await press(button(pane(root), 'Confirm'))
    expect(books.entries['e-t29']?.postings.map(({ no }) => no)).toContain('4970')
    await go('/?tab=reconciled&line=t29')
    expect(words(pane(root))).toContain('4970Bank charges')
    await press(button(pane(root), 'Always do this'))
    expect(words(pane(root).querySelector('form'))).toContain('For new lines. None that waits now contains it.')
    // Which of the lines that wait it takes is said before it does.
    write((to) => to.patch('lines', 't27', { match: undefined, how: undefined }))
    await type(pane(root).querySelector<HTMLInputElement>('input[name="contains"]')!, '0183')
    expect(words(pane(root).querySelector('form'))).toContain('1 line that waits gets this proposal at once: Edition Queller')
    await press(button(pane(root), 'Add the rule'))
    expect(books.lines['t27']).toMatchObject({ how: 'rule', match: { no: '4970' } })
    expect(Object.values(books.rules).some(({ account, contains }) => account === '4970' && contains !== 'ENTGELTABSCHLUSS')).toBe(true)
  })
})

describe('the address', () => {
  test('holds tab, search and line', async () => {
    const { root, router } = await open('/?tab=reconciled&q=eider')
    expect(all(root, '.ui-item').length).toBeGreaterThan(0)
    expect(all(root, '.ui-item').every((each) => /eider/i.test(words(each)))).toBe(true)
    await type(root.querySelector<HTMLInputElement>('input[name="q"]')!, 'no such line')
    expect(router.currentRoute.value.query['q']).toBe('no such line')
    await press(button(root, 'Clear search'))
    expect(router.currentRoute.value.query).not.toHaveProperty('q')
  })
})

describe('the states', () => {
  test('loading draws the shape of the lines and offers nothing to confirm', async () => {
    const { root } = await open('/', { show: 'loading' })
    expect(root.querySelector('.ui-item-list')?.getAttribute('aria-busy')).toBe('true')
    expect(all(root, '.ui-item')).toHaveLength(0)
    expect(all(root, 'main [data-action="reconcileClearLines"]')).toHaveLength(0)
  })

  test('a company that starts today reads when the first lines come', async () => {
    const { root } = await open('/', { show: 'empty' })
    expect(words(root)).toContain('No bank lines yet')
    expect(equation(root)).toEqual(['0.00', '0.00', '0.00'])
  })

  test('a silent bank leaves the last lines and is asked again', async () => {
    const { root } = await open('/', { show: 'error' })
    expect(words(root.querySelector('.ui-banner'))).toContain('The bank did not answer. You see the lines of 08.12.2026, 07:10.')
    expect(all(root, '.ui-item')).toHaveLength(10)
    await press(button(root.querySelector('.ui-banner')!, 'Retry'))
    await new Promise((resolve) => setTimeout(resolve, 950))
    await settle(8)
    expect(all(root, '.ui-banner')).toHaveLength(0)
  })

  test('on a phone the line that lies over the list says it, too', async () => {
    const said = (root: ParentNode): string[] => all(pane(root), '.ui-banner').map(words)
    expect(said((await open('/?line=t26', { show: 'error' })).root)).toEqual([])
    wide(390)
    expect(said((await open('/?line=t26', { show: 'error' })).root)).toEqual(['The bank did not answer. You see the lines of 08.12.2026, 07:10. Retry'])
  })

  test('without a connection the retry of the message asks again', async () => {
    const { root, context } = await open('/', { show: 'offline' })
    const wait = async (): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, 950))
      await settle(8)
    }
    await press(root.querySelector<HTMLElement>('[data-action="fetchLines"]'))
    await wait()
    Object.assign(context.show, { value: 'normal' })
    await press(button(document.querySelector('.ui-toast')!, 'Retry'))
    await wait()
    expect(all(document, '.ui-toast').map(words).join(' ')).toContain('Nothing new since')
  })

  test('a refused change leaves the line where it is and says why', async () => {
    const { root } = await open('/', { show: 'refuse' })
    await press(act(root, 't17'))
    expect(tabs(root)[0]).toBe('To reconcile 10')
    expect(words(document.querySelector('.ui-toast'))).not.toBe('')
  })
})

test('an agent finds the same actions under the names on the buttons, and hears the same refusals', async () => {
  const { root } = await open()
  for (const action of new Set(all(root, '[data-action]').map((each) => each.dataset['action']!))) {
    if (['reconcileLine', 'reconcileClearLines', 'fetchLines'].includes(action)) expect(findAction(action)?.page).toBe('bank.lines')
  }
  await findAction('reconcileLine')!.run({ line: 't17' })
  await settle(8)
  expect(equation(root)[0]).toBe('21,801.36')
  await findAction('undo')!.run({})
  await settle(8)
  expect(equation(root)[0]).toBe('19,468.96')
  await expect((async () => findAction('askAboutLine')!.run({ line: 't29', to: 'jonas', question: ' ' }))()).rejects.toThrow('Write a sentence first.')
})

test('in German every figure is written the German way', async () => {
  const { root } = await open('/', { locale: 'de' })
  expect(all(root, '.equation .value').map(words)).toEqual(['19.468,96', '\u22121.754,66', '17.714,30'])
  expect(words(root)).toContain('USt-Voranmeldung fällig Donnerstag')
})
