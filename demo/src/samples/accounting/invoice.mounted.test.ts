// The page of one invoice as Nele uses it: a blank one, a draft, one that is issued. The figures are those
// of the specification: the spring programme for the Kulturhaus comes to 4,571.60.
import { beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { toasts } from '../../../../ui/Toast/toast'
import { forgetWays } from '../../../../ui/way'
import type { OpenSample } from '../testing'
import { cancelInvoice, changed, draftProblems, editDraft, saveDraft, taxedFor } from './commands/invoices'
import { invoiceTotals } from './rules/posting'
import { books, write } from './state/books'
import { all, button, key, open, press, type, wide, words } from './testing'
import { toRow } from './views/invoice/lines'

type Page = Pick<OpenSample<never, never>, 'root' | 'router'>
const paper = (root: ParentNode): HTMLElement => root.querySelector('.ui-paper .invoice')!
const field = (root: ParentNode, name: string): HTMLInputElement => root.querySelector(`.draft [name="${name}"]`)!
const at = ({ router }: Page): string => router.currentRoute.value.fullPath
const saved = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 650)); await settle(8) }
const question = (): HTMLElement | null => document.querySelector('dialog[open]')
const facts = (root: ParentNode): string[] => all(paper(root), '.facts dd').map(words)

/** Types a name and takes the first that matches, as with the keys. */
async function choose(root: ParentNode, name: string): Promise<void> {
  field(root, 'customer').focus()
  await type(field(root, 'customer'), name)
  await key('Enter')
}
async function addLine(root: ParentNode, text: string, quantity: string, price: string): Promise<void> {
  const index = root.querySelectorAll('.draft [data-line]:not([data-blank])').length
  await type(root.querySelector<HTMLTextAreaElement>('.draft [data-blank] textarea')!, text)
  await type(field(root, `lines.${index}.quantity`), quantity)
  const amount = field(root, `lines.${index}.price`)
  amount.focus()
  await type(amount, price)
  amount.blur()
  await settle(4)
}
const issue = async (root: ParentNode): Promise<void> => press(button(root.querySelector('.ui-page-header')!, 'Issue and send') ?? all(root, '[data-action="issueInvoice"]')[0])

beforeEach(forgetWays)

describe('a blank one', () => {
  test('nobody wrote on it: nothing is left behind', async () => {
    const page = await open('/invoices/new')
    const before = Object.keys(books.invoices).length
    await saved()
    await page.go('/invoices')
    expect(Object.keys(books.invoices)).toHaveLength(before)
  })

  test('the paper follows every key, the draft saves itself and gets an address of its own', async () => {
    const page = await open('/invoices/new')
    const { root } = page
    await choose(root, 'kran')
    await addLine(root, 'Programme spring 2027, 64 pages', '1500', '1.84')
    expect(words(paper(root))).toContain('Kulturhaus Kranspeicher e.V.Am Kranspeicher 324103 Kiel')
    expect(words(paper(root).querySelector('[data-mark="line-0"]'))).toContain('1,500 pcs1.8419 %2,760.00')
    expect(at(page)).toBe('/invoices/new')
    await saved()
    const { id } = page.router.currentRoute.value.params as { id: string }
    expect(id).toMatch(/^draft-\d+$/)
    expect([words(root.querySelector('h1')), document.title]).toEqual(['Invoice for Kulturhaus Kranspeicher e.V.', 'Invoice for Kulturhaus Kranspeicher e.V. - Strazze'])
    expect(words(root.querySelector('.saved'))).toMatch(/^Draft, saved \d\d:\d\d$/)
    expect(books.invoices[id]).toMatchObject({ no: '', lines: [{ text: 'Programme spring 2027, 64 pages', qty: 1500, price: 184, tax: 'U19', unit: 'pcs' }] })
  })

  test('what was not saved yet is taken along when somebody leaves', async () => {
    const { root, go } = await open('/invoices/new')
    await choose(root, 'kran')
    await go('/invoices?tab=draft')
    expect(all(root, 'main tbody tr')).toHaveLength(2)
  })

  test('nor is it lost when somebody goes from one draft to the next', async () => {
    const { root, go } = await open('/invoices/draft-1')
    await type(field(root, 'note'), 'Thank you.')
    await go('/invoices/new')
    expect(books.invoices['draft-1']?.note).toBe('Thank you.')
    expect(field(root, 'note').value).toBe('')
  })
})

describe('what the customer decides', () => {
  test('the terms set the date it is due, until somebody sets it by hand', async () => {
    const { root } = await open('/invoices/new')
    await choose(root, 'kran')
    expect(facts(root).at(-1)).toBe('07.01.2027')
    const due = field(root, 'due')
    due.focus()
    await type(due, '20.12.')
    due.blur()
    await settle(4)
    expect(facts(root).at(-1)).toBe('20.12.2026')
    await choose(root, 'queller')
    expect(facts(root).at(-1)).toBe('20.12.2026')
  })

  test('a business abroad gets no tax, and the paper says why', async () => {
    const { root } = await open('/invoices/draft-1')
    await choose(root, 'sundpapir')
    expect(words(paper(root))).toContain('Tax-free delivery to a business in another country of the EU.')
    expect(words(paper(root))).toContain('Your VAT ID')
    expect(words(paper(root).querySelector('.total dd'))).toBe('4,120.00')
    await choose(root, 'kran')
    expect(words(paper(root).querySelector('.total dd'))).toBe('4,571.60')
  })

  test('the rates it has at home come back also when the draft was left in between', async () => {
    const { root, go } = await open('/invoices/draft-1')
    await choose(root, 'sundpapir')
    await go('/invoices')
    await go('/invoices/draft-1')
    expect(words(paper(root).querySelector('.total dd'))).toBe('4,120.00')
    await choose(root, 'kran')
    expect(words(paper(root).querySelector('.total dd'))).toBe('4,571.60')
  })

  test('what was only ever sold abroad has no rate at home, and it is asked for', () => {
    expect(taxedFor({ text: 'Cards', qty: 1, unit: 'pcs', price: 100, tax: 'IGL' }, 'kulturhaus').tax).toBeUndefined()
  })

  test('a line with a quantity in it is not dropped when the invoice goes out', async () => {
    const { root } = await open('/invoices/draft-1')
    await addLine(root, 'x', '800', '')
    await type(field(root, 'lines.2.text') as unknown as HTMLTextAreaElement, '')
    await issue(root)
    expect([question(), root.querySelectorAll('.draft [data-line]:not([data-blank])').length]).toEqual([null, 3])
    expect(words(root.querySelector('.draft'))).toContain('Text, line 3*Fill this in.')
  })

  test('somebody who does not pay is known before the next one goes out', async () => {
    const { root } = await open('/invoices/new')
    await choose(root, 'zwieback')
    expect(words(root.querySelector('.draft .customer'))).toContain('Owes you 1,508.92 EUR, the oldest 67 days late.')
  })
})

describe('somebody new', () => {
  const fill = async (values: Record<string, string>): Promise<void> => { for (const [name, value] of Object.entries(values)) await type(question()!.querySelector<HTMLInputElement>(`[name="${name}"]`)!, value) }
  const nordwind = { street: 'Kai 4', zip: '24103', city: 'Kiel', mail: 'kontor@nordwind.example' }

  test('is written down while the invoice waits, and stands on it', async () => {
    const { root } = await open('/invoices/new')
    field(root, 'customer').focus()
    await type(field(root, 'customer'), 'Reederei Nordwind')
    await press(document.querySelector<HTMLElement>('[id$="-create"]'))
    expect(question()!.querySelector<HTMLInputElement>('[name="name"]')!.value).toBe('Reederei Nordwind')
    await fill(nordwind)
    await press(button(question()!, 'Add customer'))
    expect(question()).toBeNull()
    expect(field(root, 'customer').value).toBe('Reederei Nordwind')
    expect(words(paper(root).querySelector('[data-mark="customer"]'))).toBe('Reederei NordwindKai 424103 Kiel')
  })

  test('is refused when the name is in the books, and nothing is chosen when somebody thinks better of it', async () => {
    const { root } = await open('/invoices/new')
    field(root, 'customer').focus()
    await type(field(root, 'customer'), 'Zwieback')
    await press(document.querySelector<HTMLElement>('[id$="-create"]'))
    await fill({ ...nordwind, name: 'café zwieback' })
    await press(button(question()!, 'Add customer'))
    expect(words(question())).toContain('There is a customer Café Zwieback already.')
    expect(document.activeElement).toBe(question()!.querySelector('[name="name"]'))
    expect(Object.keys(books.customers)).toHaveLength(11)
  })

  test('new terms move the due date of the draft, and no paper that is out', async () => {
    const { root } = await open('/invoices/draft-1')
    await press(button(root, 'Edit'))
    await fill({ street: 'Am Kai 1', days: '10' })
    await press(button(question()!, 'Save'))
    expect(facts(root).at(-1)).toBe('18.12.2026')
    expect(words(paper(root))).toContain('Am Kai 1')
    expect(books.invoices['RE-2026-0187']?.to?.street).toBe('Am Kranspeicher 3')
  })
})

describe('issuing', () => {
  test('what is missing stands at its field, and nothing gets a number', async () => {
    const { root } = await open('/invoices/new')
    await issue(root)
    expect(question()).toBeNull()
    expect(field(root, 'customer').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(field(root, 'customer'))
  })

  test('both that a blank one lacks are said at once, and each goes with what is written', async () => {
    const { root } = await open('/invoices/new')
    const said = (): string[] => all(root, '.draft [role="alert"]').map(words)
    await issue(root)
    expect(said()).toEqual(['Choose a customer.', 'Add at least one line.'])
    await choose(root, 'kran')
    expect(said()).toEqual(['Add at least one line.'])
    await addLine(root, 'Posters', '100', '1.70')
    expect(said()).toEqual([])
    // The next one is not begun with what this one was told.
    await saved()
  })

  test('a date in a month that is filed is refused with the first one that goes', async () => {
    const { root } = await open('/invoices/draft-1')
    write((to) => to.patch('periods', '2026-11', { state: 'filed' }))
    const date = field(root, 'date')
    date.focus()
    await type(date, '30.11.2026')
    date.blur()
    await settle(4)
    expect(words(root.querySelector('.draft .top'))).toContain('November is filed. Use a date from 01.12.2026.')
    await issue(root)
    expect(question()).toBeNull()
  })

  test('asked before with number, mail and total; then it cannot be written on any more', async () => {
    const page = await open('/invoices/draft-1')
    const { root } = page
    await issue(root)
    expect(words(question())).toContain('Issue RE-2026-0196?')
    expect(words(question())).toContain('4,571.60 EUR, due 07.01.2027')
    await press(button(question()!, 'Issue and send'))
    expect(at(page)).toBe('/invoices/RE-2026-0196')
    expect(root.querySelector('.draft')).toBeNull()
    expect(facts(root)[0]).toBe('RE-2026-0196')
    expect(toasts.at(-1)?.message).toBe('RE-2026-0196 is on its way to Kulturhaus Kranspeicher e.V.')
    expect(books.entries['e-RE-2026-0196']?.postings.find(({ no }) => no === '1400')?.amount).toBe(457160)
    expect(words(root.querySelector('main'))).toContain('Issued and sent, Nele Ohlendiek')
  })

  test('this one goes to another address, and the history says to which', async () => {
    const { root } = await open('/invoices/draft-1')
    await issue(root)
    const mail = question()!.querySelector<HTMLInputElement>('[name="mail"]')!
    expect(mail.value).toBe('buero@kranspeicher.example')
    await type(mail, 'nobody')
    await press(button(question()!, 'Issue and send'))
    expect(question()).not.toBeNull()
    await type(mail, 'kasse@kranspeicher.example')
    await press(button(question()!, 'Issue and send'))
    const issued = books.invoices['RE-2026-0196']!
    expect([issued.to?.mail, books.customers[issued.customer]!.mail]).toEqual(['kasse@kranspeicher.example', 'buero@kranspeicher.example'])
    expect(words(root.querySelector('main'))).toContain('Issued and sent to kasse@kranspeicher.example, Nele Ohlendiek')
  })

  test('and the next one: a blank page with the name to begin with', async () => {
    const page = await open('/invoices/draft-1')
    const { root } = page
    await press(button(root, 'Other ways to issue'))
    await press(all(document, '[role="menuitem"]').find((each) => words(each).startsWith('Issue, send and write another')))
    await press(button(question()!, 'Issue and send'))
    expect(at(page)).toBe('/invoices/new')
    expect(document.activeElement).toBe(field(root, 'customer'))
    expect(field(root, 'customer').value).toBe('')
    expect(root.querySelectorAll('.draft [data-line]:not([data-blank])')).toHaveLength(0)
  })

  test('the number that was said is the one it gets, or it is asked again', async () => {
    const page = await open('/invoices/draft-1')
    await issue(page.root)
    expect(words(question()!.querySelector('h2'))).toContain('RE-2026-0196')
    cancelInvoice('RE-2026-0195')
    await press(button(question()!, 'Issue and send'))
    expect([books.invoices['draft-1'] !== undefined, words(question()!.querySelector('h2')).includes('RE-2026-0197')]).toEqual([true, true])
    expect(words(question())).toContain('RE-2026-0196 went to another invoice meanwhile. This one gets RE-2026-0197.')
    await press(button(question()!, 'Issue and send'))
    expect([at(page), books.invoices['RE-2026-0197']?.sent]).toEqual(['/invoices/RE-2026-0197', '2026-12-08'])
  })

  test('without a mail: it can be sent later', async () => {
    const { root } = await open('/invoices/draft-1')
    await press(button(root, 'Other ways to issue'))
    await press(all(document, '[role="menuitem"]').find((each) => words(each).startsWith('Issue without sending')))
    await press(button(question()!, 'Issue'))
    expect(books.invoices['RE-2026-0196']?.sent).toBeUndefined()
    await press(button(root, 'Send invoice'))
    expect(books.invoices['RE-2026-0196']?.sent).toBe('2026-12-08')
  })

  test('its address stays what it was, wherever the customer moves', async () => {
    const { root } = await open('/invoices/draft-1')
    await issue(root)
    await press(button(question()!, 'Issue and send'))
    write((to) => to.patch('customers', books.invoices['RE-2026-0196']!.customer, { street: 'Neue Straße 1' }))
    await settle(8)
    expect(words(paper(root))).toContain('Am Kranspeicher 3')
  })
})

describe('a draft', () => {
  test('is discarded at once, and Undo leads back to it', async () => {
    const page = await open('/invoices/draft-1')
    await press(button(page.root, 'Discard'))
    expect(books.invoices['draft-1']).toBeUndefined()
    expect(at(page)).toBe('/invoices')
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(at(page)).toBe('/invoices/draft-1')
    expect(words(paper(page.root).querySelector('.total dd'))).toBe('4,571.60')
  })

  test('discarded with the last word not saved yet, Undo brings back that word as well', async () => {
    const page = await open('/invoices/draft-1')
    await type(field(page.root, 'note'), 'Thank you.')
    await press(button(page.root, 'Discard'))
    expect(books.invoices['draft-1']).toBeUndefined()
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(field(page.root, 'note').value).toBe('Thank you.')
  })

  test('discarding that is refused loses nothing of what was typed', async () => {
    const page = await open('/invoices/draft-1', { show: 'offline' })
    await type(field(page.root, 'note'), 'Thank you.')
    await press(button(page.root, 'Discard'))
    expect([at(page), field(page.root, 'note').value]).toEqual(['/invoices/draft-1', 'Thank you.'])
    Object.assign(page.context.show, { value: 'normal' })
    await new Promise((resolve) => setTimeout(resolve, 3100))
    expect(books.invoices['draft-1']?.note).toBe('Thank you.')
  }, 10_000)

  test('an offline moment keeps what was written and says that it is not saved', async () => {
    const page = await open('/invoices/draft-1', { show: 'offline' })
    await type(field(page.root, 'note'), 'Thank you.')
    await saved()
    expect(words(page.root.querySelector('.saved'))).toStartWith('Not saved.')
    expect(words(paper(page.root))).toContain('Thank you.')
    Object.assign(page.context.show, { value: 'normal' })
    await new Promise((resolve) => setTimeout(resolve, 3100))
    await settle(8)
    expect(books.invoices['draft-1']?.note).toBe('Thank you.')
  })

  test('what is not in the books is not issued, and another language does not put the old words over it', async () => {
    const { root, context } = await open('/invoices/draft-1', { show: 'offline' })
    const speaks = (language: string): void => { (root as unknown as { __vue_app__: { config: { globalProperties: { $i18n: { locale: string } } } } }).__vue_app__.config.globalProperties.$i18n.locale = language }
    await type(field(root, 'note'), 'Thank you.')
    await issue(root)
    expect(question()).toBeNull()
    expect(toasts.at(-1)?.message).toStartWith('Not saved.')
    speaks('de')
    await settle(8)
    expect(field(root, 'note').value).toBe('Thank you.')
    speaks('en')
    Object.assign(context.show, { value: 'normal' })
    await new Promise((resolve) => setTimeout(resolve, 3100))
    await settle(8)
    expect(books.invoices['draft-1']?.note).toBe('Thank you.')
  })

  test('what could not be saved is still there when somebody comes back to it', async () => {
    const page = await open('/invoices/draft-1', { show: 'offline' })
    await type(field(page.root, 'note'), 'Thank you.')
    await page.go('/invoices/new')
    expect(toasts.at(-1)?.message).toBe('The draft for Kulturhaus Kranspeicher e.V. is not saved. What you wrote waits in it.')
    expect(field(page.root, 'note').value).toBe('')
    await page.go('/invoices')
    await new Promise((resolve) => setTimeout(resolve, 3100))
    Object.assign(page.context.show, { value: 'normal' })
    expect(books.invoices['draft-1']?.note).toBeUndefined()
    await page.go('/invoices/draft-1')
    expect([field(page.root, 'note').value, words(page.root.querySelector('.saved')).slice(0, 9)]).toEqual(['Thank you.', 'Not saved'])
    await new Promise((resolve) => setTimeout(resolve, 3100))
    expect(books.invoices['draft-1']?.note).toBe('Thank you.')
  }, 15_000)

  test('a rate nobody could read is asked for, and never made up', async () => {
    await open('/invoices/draft-1')
    const [first, ...others] = books.invoices['draft-1']!.lines
    expect(toRow({ id: 'a', text: 'Tickets', quantity: 1, unit: 'pcs', price: 10000, tax: undefined }).tax).toBeUndefined()
    saveDraft({ ...books.invoices['draft-1']!, lines: [{ ...first!, tax: undefined }, ...others] })
    expect(draftProblems(books.invoices['draft-1']!).map(({ field: at, reason }) => [at, reason])).toEqual([['lines.0.tax', 'lineTax']])
    // Another customer is no answer to it, one abroad is: there is no tax on it.
    expect([changed(books.invoices['draft-1']!, { customer: 'zwieback' }).lines[0]!.tax, changed(books.invoices['draft-1']!, { customer: Object.values(books.customers).find(({ vatId }) => vatId)!.id }).lines[0]!.tax]).toEqual([undefined, 'IGL'])
    const { net, vat } = invoiceTotals(books.invoices['draft-1']!)
    expect([net, vat]).toEqual([invoiceTotals({ lines: [first!, ...others] }).net, invoiceTotals({ lines: others }).vat])
  })

  test('no discount is offered after the day on which all of it is due', async () => {
    const { root, go } = await open('/invoices/draft-1')
    expect(words(paper(root))).toContain('If you pay by 18.12.2026')
    await go('/invoices')
    editDraft('draft-1', { due: '2026-12-15' })
    await go('/invoices/draft-1')
    expect(words(paper(root))).toContain('If you pay by 15.12.2026')
    expect(words(root.querySelector('.draft'))).toContain('The 2 % discount ends on that day, too')
  })

  test('the fields, the paper and the books come to the same', async () => {
    const { root } = await open('/invoices/draft-1')
    await addLine(root, 'Tickets', '333', '0.37')
    const { net, gross } = invoiceTotals({ lines: [...books.invoices['draft-1']!.lines, { text: 'Tickets', qty: 333, price: 37, tax: 'U19', unit: 'pcs' }] })
    const amounts = (cells: HTMLElement[]): string[] => cells.map(words)
    const [form, sheet] = [amounts(all(root, '.draft .ui-line-totals dd')), amounts(all(paper(root), '.sums dd'))]
    expect(form).toEqual(sheet)
    expect([form[0], form.at(-1)]).toEqual([net, gross].map((cents) => (cents / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })))
  })
})

describe('one that is issued', () => {
  test('is duplicated into a draft of today', async () => {
    const page = await open('/invoices/RE-2026-0187')
    await press(button(page.root, 'Duplicate'))
    expect(at(page)).toStartWith('/invoices/draft-')
    expect(facts(page.root)).toEqual(['when issued', '08.12.2026', '08.12.2026', '07.01.2027'])
  })
  test('an unknown number says so and leads to the list', async () => {
    const { root } = await open('/invoices/RE-2026-9999')
    expect(words(root.querySelector('.ui-empty-state'))).toContain('This invoice does not exist')
    expect(button(root, 'All invoices').getAttribute('href')).toBe('/invoices')
  })
  test('while the books are read, form and paper hold their places', async () => {
    const { root } = await open('/invoices/draft-1', { show: 'loading' })
    expect(root.querySelector('.ui-empty-state')).toBeNull()
    expect(root.querySelectorAll('main .ui-skeleton').length).toBeGreaterThan(2)
  })
  test('while the books are read, one that is issued is no draft and has no form', async () => {
    wide(390)
    const { root } = await open('/invoices/RE-2026-0190', { show: 'loading' })
    const pane = root.querySelector('[data-pane="main"]')!
    expect([words(pane.querySelector('.ui-pane-head__lines')), pane.querySelector('form'), all(pane, 'dt').map(words)]).toEqual(['RE-2026-0190', null, ['Customer', 'Address', 'Date', 'Delivered', 'Due']])
    expect(root.querySelector('.ui-pages')!.getAttribute('aria-label')).toBe('Invoice RE-2026-0190 as the customer gets it')
  })
  test('a failed read is said once: over the panes, and on a phone in the one that lies over the page', async () => {
    const notices = (root: ParentNode): HTMLElement[] => all(root, 'main .ui-banner[data-variant="danger"]')
    expect(notices((await open('/invoices/RE-2026-0190', { show: 'error' })).root).map((banner) => banner.closest('.ui-pane'))).toEqual([null])
    wide(390)
    const { root } = await open('/invoices/RE-2026-0190', { show: 'error' })
    const banners = notices(root)
    expect(banners.map((banner) => [banner.closest<HTMLElement>('.ui-pane')?.dataset['pane'], words(banner)])).toEqual([['main', 'The books could not be read again. You see them as they were at 07:10. Retry']])
    await press(button(banners[0]!, 'Retry'))
    await new Promise((resolve) => setTimeout(resolve, 950))
    await settle(8)
    expect(notices(root)).toHaveLength(0)
  })
})
