// The invoices as a visitor uses them. The figures are those of the specification: 22,707.85 open in
// 14 invoices, 3,518.60 of it overdue in five.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { findAction } from '../../../../ui/agent/registry'
import { toasts } from '../../../../ui/Toast/toast'
import { reconcileLine } from './commands/bank'
import { recordPayment, sendReminder } from './commands/invoices'
import { invoiceTotals } from './rules/posting'
import { books, write } from './state/books'
import { openOf, toRemind } from './state/derived'
import { all, button, key, open, press, type, wide, words } from './testing'

const rows = (root: ParentNode): string[] => all(root, 'main tbody tr').map(words)
const tabs = (root: ParentNode): string[] => all(root, 'main [role="tab"]').map(words)
const count = (root: ParentNode): string => words(root.querySelector('nav a[href="/invoices"]')).replace(/\D/g, '')
const drawer = (): HTMLElement => document.querySelector<HTMLElement>('.ui-detail-drawer__panel')!
const dialog = (name: string): HTMLElement => all(document, 'dialog').find((each) => words(each.querySelector('h2')) === name)!

describe('the list', () => {
  test('opens on what is overdue, the oldest first, and every tab counts what it shows', async () => {
    const { root } = await open('/invoices')
    expect(words(root.querySelector('main .ui-figure'))).toContain('Overdue3,518.60')
    expect(words(root.querySelector('main .ui-figure'))).toContain('of 22,707.85 open')
    // The figure says what they come to; under a part of them the table does.
    expect(root.querySelector('main tfoot')).toBeNull()
    expect(tabs(root)).toEqual(['Overdue 5', 'Open 14', 'Draft 1', 'Paid 8', 'All 23'])
    expect(rows(root)).toHaveLength(5)
    expect(rows(root)[0]).toContain('Café ZwiebackRE-2026-016918.09.202667 days late2nd reminder 10.11.2nd reminder 10.11.318.92')
    expect(count(root)).toBe('5')
    for (const [name, number] of [['Open 14', 14], ['Draft 1', 1], ['Paid 8', 8], ['All 23', 23]] as const) {
      await press(button(root, name))
      expect(rows(root)).toHaveLength(number)
    }
  })

  test('the bar divides what is open by age, and a part of it filters the open ones', async () => {
    const { root, router } = await open('/invoices?tab=open')
    expect(words(root.querySelector('main .ui-figure'))).toContain('Open22,707.85EUR, 3,518.60 of it overdue')
    const parts = (): HTMLElement[] => all(root, 'main button[aria-pressed]')
    expect(parts().map(words).map((part) => /[\d,]+\.\d\d/.exec(part)?.[0])).toEqual(['7,812.30', '11,376.95', '2,514.88', '1,003.72'])
    await press(parts()[3])
    expect(router.currentRoute.value.query).toEqual({ tab: 'open', age: 'more' })
    expect(rows(root).map((row) => /RE-2026-\d{4}/.exec(row)?.[0])).toEqual(['RE-2026-0169', 'RE-2026-0174'])
    expect(words(root.querySelector('main tfoot'))).toContain('1,003.72')
    await press(parts()[3])
    expect(rows(root)).toHaveLength(14)
    await press(parts()[3])
    for (const invoice of ['RE-2026-0169', 'RE-2026-0174']) await findAction('recordPayment')!.run({ invoice })
    await settle(8)
    // Its part is empty now: everything that is open shows again.
    expect(rows(root)).toHaveLength(12)
  })

  test('of an invoice that is paid in part, each part of the bar counts its share, and so do the rows under it', async () => {
    const { root, go } = await open('/invoices?tab=open')
    write((to) => to.patch('lines', 't29', { how: 'answer', match: { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] } }))
    await go('/invoices?tab=open&age=arrived')
    const part = (name: string): string | undefined => /[\d,]+\.\d\d/.exec(words(all(root, 'main button[aria-pressed]').find((each) => words(each).includes(name))))?.[0]
    expect([part('to confirm'), words(root.querySelector('main tfoot'))]).toEqual(['8,312.30', expect.stringContaining('8,312.30')])
    expect(rows(root).find((row) => row.includes('RE-2026-0185'))).toContain('Part paid 30.11., to confirm500.00')
    await go('/invoices?tab=open&age=days30')
    expect(rows(root).find((row) => row.includes('RE-2026-0185'))).toContain('to confirm690.00')
    expect(words(root.querySelector('main tfoot'))).toContain(part('1 to 30')!)
  })

  test('what happened last is in the order it happened, and where nothing did comes last both ways', async () => {
    const { root, go } = await open('/invoices?sort=reminder')
    const days = (): (string | undefined)[] => rows(root).map((row) => /reminder (\d\d\.\d\d)\.[\d,]+\.\d\d/.exec(row)?.[1])
    const up = days()
    const known = up.filter((day) => day !== undefined).map((day) => day!.split('.').reverse().join())
    expect(known.length).toBeGreaterThan(1)
    expect([known, up.indexOf(undefined)]).toEqual([[...known].sort(), known.length])
    await go('/invoices?sort=-reminder')
    expect(days().indexOf(undefined)).toBe(known.length)
  })

  test('search, sort and tab stand in the address', async () => {
    const { root, router } = await open('/invoices?tab=all&q=queller&sort=-gross')
    expect(rows(root)).toHaveLength(4)
    expect(rows(root)[0]).toContain('5,189.50')
    await type(root.querySelector<HTMLInputElement>('input[name="q"]')!, 'nobody')
    expect(words(root.querySelector('main .ui-empty-state'))).toContain('Nothing matches “nobody”')
    await press(button(root, 'Clear search'))
    expect(router.currentRoute.value.query).toEqual({ tab: 'all', sort: '-gross' })
  })

  test('a bank line that is confirmed settles its invoice here', async () => {
    const { root, go } = await open('/?line=t32')
    await press(root.querySelector<HTMLElement>('[data-pane="main"] [data-action="reconcileLine"]'))
    await go('/invoices?tab=paid')
    expect(rows(root)[0]).toContain('Harmsen Fährdienst KGRE-2026-019227.11.202604.12.20263,570.00')
    await go('/invoices?tab=all&id=RE-2026-0192')
    expect(words(drawer())).toContain('3,570.00 paid, bank line')
  })
})

describe('money that has come and is not confirmed', () => {
  test('is said on its invoices, leads to its bank line, and is no longer said once that is confirmed', async () => {
    const { root, router } = await open('/invoices?tab=open&age=arrived')
    expect(rows(root).map((row) => /RE-2026-\d{4}/.exec(row)?.[0]).sort()).toEqual(['RE-2026-0183', 'RE-2026-0187', 'RE-2026-0189', 'RE-2026-0192'])
    const link = all(root, 'main tbody a').find((each) => words(each) === 'Money came 04.12., to check')!
    await press(link)
    expect(router.currentRoute.value.query).toEqual({ line: 't32' })
    await press(root.querySelector<HTMLElement>('[data-pane="main"] [data-action="reconcileLine"]'))
    await router.push('/invoices?tab=open')
    await settle(8)
    expect(words(root.querySelector('main'))).not.toContain('04.12., to')
    expect(rows(root)).toHaveLength(13)
  })

  test('nobody who has paid a part gets a letter, and a payer nobody knows is said before the letters go', async () => {
    const { root, go } = await open('/invoices')
    await press(button(root.querySelector('main .due')!, 'Send 3 reminders'))
    const banner = dialog('Send 3 reminders').querySelector('.ui-banner')
    expect(words(banner)).toContain('500.00 from Marten Ahlers came in and is not reconciled yet.')
    await go('/')
    write((to) => to.patch('lines', 't29', { how: 'answer', match: { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] } }))
    await go('/invoices')
    await settle(8)
    expect(rows(root).find((row) => row.includes('RE-2026-0185'))).toContain('Part paid 30.11., to confirm')
    await press(button(root.querySelector('main .due')!, 'Send 3 reminders'))
    expect(dialog('Send 3 reminders').querySelector('.ui-banner')).toBeNull()
    expect(dialog('Send 3 reminders').querySelector('textarea')!.value).not.toContain('RE-2026-0185')
  })
})

/** What a colleague said, or Bank found out, while something else is on the screen. */
const comes = async (): Promise<void> => {
  write((to) => to.patch('lines', 't29', { how: 'answer', match: { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] } }))
  await settle(8)
}
const everybody = async (root: HTMLElement): Promise<HTMLElement> => {
  await press(root.querySelector<HTMLElement>('main thead input'))
  await press(button(root, 'Send 4 reminders'))
  return dialog('Send 4 reminders')
}
const choose = async (letters: HTMLElement, customer: string): Promise<void> => {
  const select = letters.querySelector('select')!
  select.value = all(select, 'option').find((each) => words(each).startsWith(customer))!.getAttribute('value')!
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(8)
}

describe('letters and money that crosses with them', () => {
  test('money that is found while the letters are open takes its invoice out of them, and what goes out is what is shown', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    expect(letters.querySelector('textarea')!.value).toContain('RE-2026-0185')
    await comes()
    expect(words(letters.querySelector('.ui-banner'))).toContain('Money for RE-2026-0185 has come and waits in Bank. Nobody is reminded of it.')
    expect(letters.querySelector('textarea')!.value).not.toContain('RE-2026-0185')
    expect(letters.querySelector('textarea')!.value).toContain('Please transfer 318.92 EUR')
    await press(button(letters, 'Send 4 reminders'))
    expect([books.invoices['RE-2026-0185']!.reminders, books.invoices['RE-2026-0169']!.reminders?.at(-1)]).toEqual([undefined, '2026-12-08'])
  })

  test('a letter in somebody\'s own words keeps them, and waits until they say that it goes', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    await type(letters.querySelector('textarea')!, 'Please pay both.')
    await comes()
    expect(words(letters.querySelector('.ui-banner'))).toContain('The letter to Café Zwieback still has your words')
    expect([letters.querySelector('textarea')!.value, words(letters.querySelector('h2'))]).toEqual(['Please pay both.', 'Send 3 reminders'])
  })

  test('no one reminds of what has come: not from its row, and not by a command', async () => {
    const { root } = await open('/invoices?id=RE-2026-0185')
    await comes()
    expect(button(drawer(), 'Confirm in Bank').getAttribute('href')).toContain('line=t29')
    expect(button(drawer(), 'Send reminder')).toBeUndefined()
    expect(button(drawer(), 'Paid in cash')).toBeUndefined()
    expect(words(root.querySelector('main tbody'))).toContain('Part paid 30.11., to confirm')
    await expect(findAction('sendReminder')!.run({ invoices: 'RE-2026-0185' })).rejects.toThrow('Money for RE-2026-0185 has come and waits in Bank.')
  })

  test('a letter asks for what is owed now, and one in own words is read again before it goes', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    const field = (): HTMLTextAreaElement => letters.querySelector('textarea')!
    expect(field().value).toContain('Please transfer 1,508.92 EUR')
    const part = async (): Promise<void> => {
      reconcileLine('t29', { kind: 'items', items: [{ of: 'invoice', id: 'RE-2026-0185', amount: 50000 }] })
      await settle(8)
    }
    await part()
    expect([field().value.includes('Please transfer 1,008.92 EUR'), field().value.includes('1,508.92'), words(letters.querySelector('h2'))]).toEqual([true, false, 'Send 4 reminders'])
    expect(words(letters.querySelector('.ui-banner'))).toBe('What is owed has changed since you opened this. The letters ask for the new amounts.')
    // The same with a sentence of their own in it.
    await type(field(), `${field().value}\n\nMy best wishes for the holidays.`)
    recordPayment('RE-2026-0169', 10000)
    await settle(8)
    expect([field().value.includes('Please transfer 908.92 EUR'), field().value.includes('My best wishes for the holidays.'), letters.querySelector<HTMLInputElement>('[name="goes"]')!.checked, words(letters.querySelector('h2'))]).toEqual([true, true, false, 'Send 3 reminders'])
    expect(words(letters.querySelector('.ui-banner'))).toContain('Café Zwieback owes 908.92 EUR now.')
    // Paid in full, nobody is asked for nothing.
    recordPayment('RE-2026-0181', openOf({ id: 'RE-2026-0181' }))
    await settle(8)
    expect(all(letters, 'option').map(words).some((each) => each.startsWith('Tischlerei Grothe'))).toBe(false)
  })

  test('the letter somebody wrote in loses the invoice that is paid, and never asks for an amount that is not owed', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    const field = (): HTMLTextAreaElement => letters.querySelector('textarea')!
    await type(field(), `${field().value.replace('Dear Café Zwieback,', 'Dear Marten,')}\n\nIt is 1,508.92 EUR in all by now.`)
    await comes()
    expect(field().value).toBe('Dear Marten,\n\nwe have written to you 2 times, and this is still open.\n\nInvoice RE-2026-0169, due 02.10.2026: 318.92 EUR\n\nPlease transfer 318.92 EUR by 22.12.2026. After that day we have to charge interest and the cost of collection.\n\nKind regards\nNele Ohlendiek\n\nIt is 1,508.92 EUR in all by now.')
    // The sentence of their own is theirs to put right.
    await press(letters.querySelector<HTMLElement>('[name="goes"]'))
    await press(button(letters, 'Send 4 reminders'))
    expect(words(letters)).toContain('The letter to Café Zwieback still says 1,508.92. That has changed.')
    expect(books.invoices['RE-2026-0169']!.reminders?.at(-1)).toBe('2026-11-10')
    await type(field(), field().value.replace('1,508.92', '318.92'))
    await press(button(letters, 'Send 4 reminders'))
    expect(books.invoices['RE-2026-0169']!.reminders?.at(-1)).toBe('2026-12-08')
  })

  test('money that turns out not to be for it brings the invoice back into the letter', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    await comes()
    await type(letters.querySelector('textarea')!, `${letters.querySelector('textarea')!.value}\n\nMy best wishes.`)
    write((to) => to.patch('lines', 't29', { how: 'hand', match: undefined }))
    await settle(8)
    expect(letters.querySelector('textarea')!.value).toContain('This has fallen due since:\n\nInvoice RE-2026-0185, due 27.11.2026: 1,190.00 EUR\n\nPlease transfer 1,508.92 EUR')
    expect(letters.querySelector('textarea')!.value).toEndWith('My best wishes.')
  })

  test('a letter is to a person: whoever got one yesterday gets none for another invoice', async () => {
    const { root } = await open('/invoices')
    sendReminder(['RE-2026-0169'])
    await settle(8)
    expect(words(root.querySelector('main .due'))).toContain('Send 2 reminders')
    expect(toRemind.value.map(({ row }) => row.customer)).not.toContain(books.invoices['RE-2026-0185']!.customer)
  })

  test('while somebody chooses, there is one button for letters, and the rows stay where they are', async () => {
    const { root, go } = await open('/invoices')
    await press(root.querySelector<HTMLElement>('main tbody input'))
    expect([root.querySelector('main .due')!.hasAttribute('inert'), all(root, 'main button').filter((each) => /^Send .*reminder/.test(words(each)) && !each.closest('[inert], dialog, .ui-menu, [role="menu"]')).length]).toEqual([true, 1])
    await go('/invoices?q=grothe')
    expect(root.querySelector('main .due')!.hasAttribute('inert')).toBe(true)
  })

  test('one letter can be left out, and an empty one is not sent', async () => {
    const { root } = await open('/invoices')
    const letters = await everybody(root)
    await press(letters.querySelector<HTMLElement>('[name="goes"]'))
    expect(words(letters.querySelector('h2'))).toBe('Send 3 reminders')
    await choose(letters, 'Tischlerei Grothe')
    await type(letters.querySelector('textarea')!, '  ')
    await choose(letters, 'Kammerorchester')
    await press(button(letters, 'Send 3 reminders'))
    expect(letters.querySelector('select')!.selectedOptions[0]!.textContent).toContain('Tischlerei Grothe')
    expect(words(letters)).toContain('The letter to Tischlerei Grothe is empty.')
    await type(letters.querySelector('textarea')!, 'Please pay.')
    await press(button(letters, 'Send 3 reminders'))
    expect([books.invoices['RE-2026-0169']!.reminders?.includes('2026-12-08'), books.invoices['RE-2026-0181']!.reminders]).toEqual([false, ['2026-12-08']])
  })

  test('an invoice that is paid meanwhile leaves the choice', async () => {
    const { root } = await open('/invoices')
    await press(root.querySelector<HTMLElement>('main thead input'))
    await findAction('recordPayment')!.run({ invoice: 'RE-2026-0174' })
    await settle(8)
    expect(words(root.querySelector('main'))).toContain('4 selected, 2,833.80 EUR')
  })
})

describe('reminders', () => {
  test('one letter per customer, in the tone of the most reminded invoice, and one step to take back', async () => {
    const { root } = await open('/invoices')
    await press(root.querySelector<HTMLElement>('main thead input'))
    expect(words(root.querySelector('main'))).toContain('3,518.60 EUR')
    await press(button(root, 'Send 4 reminders'))
    const letters = dialog('Send 4 reminders')
    const text = letters.querySelector('textarea')!.value
    expect(text).toContain('Dear Café Zwieback,')
    expect(text).toContain('we have written to you 2 times, and this is still open.')
    // What was never reminded is asked for along with it, and not threatened with.
    expect(text).toContain('Invoice RE-2026-0169, due 02.10.2026: 318.92 EUR\n\nThis has fallen due since:\n\nInvoice RE-2026-0185, due 27.11.2026: 1,190.00 EUR')
    expect(text).toContain('Please transfer 1,508.92 EUR by 22.12.2026. After that day we have to charge interest and the cost of collection for RE-2026-0169.')
    const before = rows(root).length
    await press(button(letters, 'Send 4 reminders'))
    expect([before, rows(root).filter((row) => row.includes('08.12.')).length]).toEqual([5, 5])
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(rows(root).filter((row) => /reminder \d\d\./.test(row))).toHaveLength(2)
  })

  test('nobody is reminded twice on one day', async () => {
    const { root } = await open('/invoices?id=RE-2026-0181')
    await press(button(drawer(), 'Send reminder'))
    await press(button(dialog('Send a reminder'), 'Send reminder'))
    expect(button(drawer(), 'Send reminder')).toBeUndefined()
    expect(words(root.querySelector('main tbody'))).toContain('1st reminder 08.12.')
    // Ticked along with others it is left out, and nobody else waits for that.
    await press(root.querySelector<HTMLElement>('main thead input'))
    await press(button(root, 'Send 3 reminders'))
    expect(words(dialog('Send 3 reminders'))).toContain('A letter about RE-2026-0181 went out today. Nobody gets two in a day.')
    await press(button(dialog('Send 3 reminders'), 'Send 3 reminders'))
    expect([books.invoices['RE-2026-0181']?.reminders, books.invoices['RE-2026-0190']?.reminders]).toEqual([['2026-12-08'], ['2026-12-08']])
    await expect(findAction('sendReminder')!.run({ invoices: 'RE-2026-0181' })).rejects.toThrow('A reminder for RE-2026-0181 went out today.')
  })

  test('a letter can be stopped for ten seconds, and nothing pretends to fetch it back after that', async () => {
    const real = globalThis.setTimeout
    const leave: (() => void)[] = []
    globalThis.setTimeout = ((run: () => void, ms?: number, ...more: unknown[]) => (ms === 10_000 ? (leave.push(run), 0) : real(run, ms, ...more))) as unknown as typeof setTimeout
    try {
      await open('/invoices?id=RE-2026-0181')
      const sent = (): unknown => books.invoices['RE-2026-0181']?.reminders
      const send = async (): Promise<void> => {
        await press(button(drawer(), 'Send reminder'))
        await press(button(dialog('Send a reminder'), 'Send reminder'))
      }
      await send()
      expect(words(document.querySelector('.ui-toast'))).toContain('Reminder to Tischlerei Grothe goes out in 10 seconds')
      await press(button(document.querySelector('.ui-toast')!, 'Undo'))
      expect([sent(), words(document.querySelector('.ui-toast'))]).toEqual([undefined, expect.stringContaining('Not sent: reminder to Tischlerei Grothe')])
      leave.length = 0
      await send()
      for (const run of leave.splice(0)) run()
      await settle(8)
      expect(toasts.map(({ message }) => message)).toEqual([])
      await key('z', { code: 'KeyZ', ctrlKey: true })
      expect(sent()).toEqual(['2026-12-08'])
    } finally {
      globalThis.setTimeout = real
    }
  })
})

describe('what a letter said', () => {
  const letter = async (index: number): Promise<string> => {
    const said = button(drawer(), `Reminder ${index} sent`)
    await press(said)
    return said.closest('li')!.querySelector('.letter')!.textContent!
  }
  test('stands in the history as it went out, also when somebody changed it', async () => {
    await open('/invoices?id=RE-2026-0169')
    const second = await letter(2)
    expect(second).toContain('we wrote to you on 13.10.2026, and this is still open.\n\nInvoice RE-2026-0169, due 02.10.2026: 318.92 EUR')
    expect(second).toContain('by 24.11.2026.')
    await press(button(drawer(), 'Send reminder'))
    const text = dialog('Send a reminder').querySelector('textarea')!
    text.value = 'As agreed on the telephone.'
    text.dispatchEvent(new Event('input', { bubbles: true }))
    await press(button(dialog('Send a reminder'), 'Send reminder'))
    expect(await letter(3)).toBe('As agreed on the telephone.')
  })
})

describe('letters that are due', () => {
  test('more than a week late and none in two weeks: one press asks for exactly those', async () => {
    const { root } = await open('/invoices')
    expect(words(root.querySelector('main .due'))).toContain('Café Zwieback, Kammerorchester Holtenau e.V. and Tischlerei Grothe owe 2,684.00 EUR for more than a week and had no letter in the last 14 days. The other one fell due less than a week ago.')
    await press(button(root.querySelector('main .due')!, 'Send 3 reminders'))
    const letters = dialog('Send 3 reminders')
    // One letter is open, three go out: whom they go to stands over it.
    expect(words(letters)).toContain('Café Zwieback 1,508.92 EUR, Kammerorchester Holtenau e.V. 684.80 EUR, Tischlerei Grothe 490.28 EUR')
    expect(all(letters, 'option').map(words)).toEqual(['Café Zwieback, reminder 3', 'Kammerorchester Holtenau e.V., reminder 2', 'Tischlerei Grothe, reminder 1'])
    await press(button(letters, 'Send 3 reminders'))
    expect(root.querySelector('main .due')).toBeNull()
    expect(books.invoices['RE-2026-0190']?.reminders).toBeUndefined()
  })
})

describe('a draft in the list', () => {
  test('is opened to go on writing, and its page leads back to this tab', async () => {
    const { root, router } = await open('/invoices?tab=draft')
    await press(root.querySelector<HTMLElement>('main tbody tr'))
    expect(router.currentRoute.value.fullPath).toBe('/invoices/draft-1')
    expect(root.querySelector('.ui-breadcrumb__level')?.getAttribute('href')).toBe('/invoices?tab=draft')
  })
})

describe('one invoice', () => {
  test('its paper adds up to the entry behind it, for every invoice there is', async () => {
    const { go } = await open('/invoices?tab=all')
    for (const invoice of Object.values(books.invoices)) {
      await go(`/invoices?tab=all&id=${invoice.id}`)
      const { gross } = invoiceTotals(invoice)
      expect(words(drawer().querySelector('.paper .total dd'))).toBe((gross / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 }))
      // The four from before November came over inside a monthly total.
      const entry = books.entries[`e-${invoice.id}`]
      expect(entry !== undefined).toBe(invoice.no !== '' && invoice.date >= '2026-11')
      if (entry) expect(entry.postings.find(({ no }) => no === '1400')?.amount).toBe(gross)
    }
  })

  test('one payment for two invoices: each says its own part', async () => {
    await open('/invoices?tab=open&id=RE-2026-0189')
    expect(words(drawer())).toContain('535.50 of the 1,862.30 that came in on 27.11.2026 pay this one.')
  })

  test('one that could not be duplicated says so, and stays open', async () => {
    const { router } = await open('/invoices?tab=open&id=RE-2026-0189', { show: 'refuse' })
    await press(button(drawer(), 'Duplicate'))
    expect([words(document.querySelector('.ui-toast')), router.currentRoute.value.name]).toEqual([expect.stringContaining('RE-2026-0189 was not duplicated'), 'invoices'])
    // An agent has no toast to read: it gets the reason as its answer.
    await expect((async () => findAction('duplicateInvoice')!.run({ invoice: 'RE-2026-0189' }))()).rejects.toThrow()
  })

  test('paid at the counter: it leaves the overdue ones, and comes back with Undo', async () => {
    const { root } = await open('/invoices?id=RE-2026-0181')
    await press(button(drawer(), 'Paid in cash'))
    const counter = dialog('Cash for RE-2026-0181')
    expect(counter.querySelector('input')!.value).toBe('490.28')
    await press(button(counter, 'Record payment'))
    // Its row is gone from the tab, the invoice stays open beside it.
    expect(words(drawer())).toContain('Paid in full on 08.12.2026')
    expect(tabs(root)[0]).toBe('Overdue 4')
    expect(count(root)).toBe('4')
    toasts.at(-1)!.action!.run()
    await settle(8)
    expect(tabs(root)[0]).toBe('Overdue 5')
  })

  test.each([['Stays open', 19028], ['Was the discount', 0]] as const)('a part of it is paid, the rest: %s', async (rest, left) => {
    await open('/invoices?id=RE-2026-0181')
    await press(button(drawer(), 'Paid in cash'))
    const counter = dialog('Cash for RE-2026-0181')
    await type(counter.querySelector('input')!, '300')
    expect(words(counter)).toContain('And the other 190.28 EUR?')
    await press(all(counter, 'label').find((each) => words(each) === rest)!)
    await press(button(counter, 'Record payment'))
    expect(openOf({ id: 'RE-2026-0181' })).toBe(left)
  })

  test('a cancellation can begin the corrected one', async () => {
    const { router } = await open('/invoices?id=RE-2026-0190')
    await press(button(drawer(), 'Cancel invoice'))
    const question = dialog('Cancel RE-2026-0190?')
    await press(question.querySelector('input'))
    await press(button(question, 'Cancel invoice'))
    const { id } = router.currentRoute.value.params as { id: string }
    expect(books.invoices[id]).toMatchObject({ no: '', customer: books.invoices['RE-2026-0190']!.customer, lines: books.invoices['RE-2026-0190']!.lines, date: '2026-12-08' })
  })

  test('a cancellation is asked first, gets the next number and settles both', async () => {
    const { root } = await open('/invoices?id=RE-2026-0190')
    await press(button(drawer(), 'Cancel invoice'))
    const question = dialog('Cancel RE-2026-0190?')
    expect(words(question)).toContain('A cancellation with the number RE-2026-0196 takes back 834.60 EUR')
    await press(button(question, 'Cancel invoice'))
    expect(openOf({ id: 'RE-2026-0190' })).toBe(0)
    expect(words(drawer())).toContain('Cancelled by RE-2026-0196')
    expect(tabs(root)).toEqual(['Overdue 4', 'Open 13', 'Draft 1', 'Paid 8', 'All 24'])
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(openOf({ id: 'RE-2026-0190' })).toBe(0)
  })
})

describe('the states', () => {
  test('nothing overdue names what falls due next', async () => {
    const { root } = await open('/invoices')
    for (const id of ['RE-2026-0169', 'RE-2026-0174', 'RE-2026-0181', 'RE-2026-0185', 'RE-2026-0190']) await findAction('recordPayment')!.run({ invoice: id })
    await settle(8)
    expect(words(root.querySelector('main .ui-empty-state'))).toContain('Nothing is overdueThe next one falls due tomorrow: Brauerei Siebenfaden GmbH, 3,938.90.')
    expect(count(root)).toBe('')
  })
  test('loading, first day, failed read', async () => {
    const { root } = await open('/invoices', { show: 'loading' })
    expect(root.querySelector('main table')?.getAttribute('aria-busy')).toBe('true')
  })
  test('the first day', async () => {
    const { root } = await open('/invoices', { show: 'empty' })
    expect(words(root.querySelector('main'))).toContain('No invoices yet')
  })
  test('a failed read keeps the rows and says from when they are', async () => {
    const { root } = await open('/invoices', { show: 'error' })
    expect(words(root.querySelector('.ui-banner'))).toContain('You see them as they were at 07:10.')
    expect(rows(root)).toHaveLength(5)
  })
  test('a drawer that lies over the notice says it itself, one beside the list does not', async () => {
    const said = async (path: string): Promise<[string, number]> => [path, all((await open(path, { show: 'error' })).root, '.ui-detail-drawer__panel .ui-banner').length]
    for (const path of ['/invoices?id=RE-2026-0190', '/bills/all?id=b11', '/vat/2026-11?entry=e-r3']) expect(await said(path)).toEqual([path, 1])
    wide(1200)
    for (const path of ['/invoices?id=RE-2026-0190', '/reports/accounts/1400?period=2026-11&entry=e-RE-2026-0190']) {
      expect(await said(path)).toEqual([path, 0])
      expect(document.querySelector('.ui-detail-beside')).toBeTruthy()
    }
  })
})
