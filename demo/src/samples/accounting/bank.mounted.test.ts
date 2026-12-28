// The first screen as a visitor uses it: the minute of the story by mouse, a line by keyboard alone,
// what is refused, and the address. Every figure comes from the specification, not from the page.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { findAction } from '../../../../ui/agent/registry'
import { openSample, type OpenSample } from '../testing'
import { recordPayment } from './commands/invoices'
import { books } from './state/books'

const open = (path = '/', options: Parameters<typeof openSample>[2] = {}): Promise<OpenSample<never, never>> => openSample('accounting', path, options)
const words = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const equation = (root: ParentNode): string[] => all(root, '.equation .value').map((value) => words(value).split(/(?<=\.\d\d)/)[0]!)
const tabs = (root: ParentNode): string[] => all(root, '[data-page="bank.lines"] .bar [role="tab"]').map(words)
const row = (root: ParentNode, id: string): HTMLElement => root.querySelector<HTMLElement>(`[data-line="${id}"]`)!
const main = (root: ParentNode, id: string): HTMLElement => row(root, id).querySelector<HTMLElement>('[data-main]')!
/** The line whose button has the focus. */
const at = (): string | undefined => (document.activeElement?.matches('[data-main]') ? document.activeElement.closest<HTMLElement>('[data-line]')?.dataset['line'] : undefined)
const pane = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('.beside')!
const button = (root: ParentNode, name: string): HTMLElement => all(root, 'button, a').find((each) => words(each) === name)!
/** A press gives the focus, as in a browser. Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.focus()
  element!.click()
  await settle(8)
}
async function key(name: string, more: KeyboardEventInit = {}): Promise<boolean> {
  await new Promise((resolve) => setTimeout(resolve, 2))
  const goesOn = (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true, ...more }))
  await settle(8)
  return goesOn
}
async function type(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(8)
}

describe('the minute of the story', () => {
  test('ten lines find their place, and ledger plus open lines is the bank statement after every press', async () => {
    const { root, context } = await open()
    const follows = async (press_: () => Promise<unknown>, ledger: string, rest: string, left: string): Promise<void> => {
      await press_()
      expect(equation(root)).toEqual([ledger, rest, '17,714.30'])
      expect(tabs(root)[0]).toBe(`To place ${left}`)
    }
    await follows(async () => undefined, '19,468.96', '\u22121,754.66', '10')
    expect(words(row(root, 't17'))).toContain('Invoice RE-2026-0187, 2 % discount')
    await follows(() => press(main(root, 't17')), '21,801.36', '\u22124,087.06', '9')
    expect(words(button(root, 'Confirm 5 clear matches'))).toBeTruthy()
    await follows(() => press(root.querySelector<HTMLElement>('[data-action="placeClearLines"]')), '13,972.27', '3,742.03', '4')
    await follows(() => press(main(root, 't26')), '13,885.87', '3,828.43', '3')
    await follows(() => press(main(root, 't32')), '17,455.87', '258.43', '2')
    await follows(() => press(main(root, 't34')), '17,214.30', '500.00', '1')

    await press(button(pane(root), 'Ask someone'))
    expect(pane(root).querySelector('textarea')!.value).toBe('Who is Marten Ahlers? 500.00 came in on 30.11.2026 with the text “Abschlag Speisekarten”.')
    await press(button(pane(root), 'Ask Jonas Wirth'))
    expect(tabs(root)).toEqual(['To place 0', 'Waiting for an answer 1', 'Placed 31'])
    expect(words(root.querySelector('.ui-empty-state'))).toContain('1 line waits for an answer')
    expect(words(document.activeElement)).toBe('Show it')
    context.clock.set(context.clock.now() + 2000)
    await settle(8)
    expect(words(row(root, 't29'))).toContain('Part of invoice RE-2026-0185')
    expect(words(pane(root))).toContain('Marten Ahlers runs Café Zwieback.')
    expect(words(pane(root))).toContain('Still open after this690.00')
    await follows(() => press(main(root, 't29')), '17,714.30', '0.00', '0')
    expect(words(root.querySelector('.ui-empty-state'))).toContain('Ledger and bank agree at 17,714.30.')
  })

  test('everything can be taken back, down to the first figure', async () => {
    const { root } = await open()
    await press(root.querySelector<HTMLElement>('[data-action="placeClearLines"]'))
    await press(main(root, 't32'))
    await key('z', { code: 'KeyZ', ctrlKey: true })
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(equation(root)).toEqual(['19,468.96', '\u22121,754.66', '17,714.30'])
    expect(tabs(root)).toEqual(['To place 10', 'Placed 22'])
  })
})

describe('by keyboard', () => {
  test('one stop of Tab, arrows from line to line, Enter once, into the details and back', async () => {
    const { root } = await open()
    expect(all(root, '.lines [data-main]').filter((each) => each.tabIndex === 0).map((each) => each.getAttribute('aria-label'))).toEqual(['Confirm, Kulturhaus Kranspeicher e.V.'])
    main(root, 't17').focus()
    await key('ArrowDown')
    await key('ArrowDown')
    expect(at()).toBe('t27')
    expect(words(pane(root))).toContain('Edition Queller')
    await key('ArrowUp')
    expect(at()).toBe('t26')
    // A held Enter does not press the button of the next line.
    expect(await key('Enter', { repeat: true })).toBe(false)
    await key('ArrowRight')
    expect(words(document.activeElement)).toBe('Confirm')
    expect(pane(root).contains(document.activeElement)).toBe(true)
    await key('Escape')
    expect(at()).toBe('t26')
    await press(main(root, 't26'))
    expect(at()).toBe('t27')
  })
})

describe('when the proposal is not right', () => {
  test('the whole amount needs a place, and the form says what is missing', async () => {
    const { root } = await open('/?line=t29')
    await press(button(pane(root), 'Choose'))
    await press(button(pane(root), 'Confirm'))
    expect(words(pane(root).querySelector('[role="alert"]'))).toBe('Choose what this line belongs to first.')
    const zwieback = all(pane(root), '.choices li').find((each) => words(each).includes('RE-2026-0185'))!
    await press(zwieback.querySelector('input'))
    expect(words(pane(root).querySelector('.left'))).toBe('Still open0.00')
    await press(button(pane(root), 'Confirm'))
    expect(tabs(root)).toEqual(['To place 9', 'Placed 23'])
  })

  test('an invoice that was paid meanwhile is said on the line, and it can no longer be confirmed', async () => {
    const { root } = await open('/?line=t32')
    recordPayment('RE-2026-0192', 3570_00)
    await settle(8)
    expect(words(row(root, 't32'))).toContain('RE-2026-0192 was paid meanwhile.')
    expect(words(main(root, 't32'))).toBe('Choose')
  })

  test('a line goes to an account, gets another one, and a rule for the next time', async () => {
    const { root, go } = await open('/?line=t29')
    await press(button(pane(root), 'Choose'))
    await press(button(pane(root), 'Account'))
    const field = pane(root).querySelector<HTMLInputElement>('input[role="combobox"], input[name="account"]')!
    field.focus()
    await type(field, '4970')
    await key('ArrowDown')
    await key('Enter')
    await press(button(pane(root), 'Confirm'))
    expect(books.entries['e-t29']?.postings.map(({ no }) => no)).toContain('4970')
    await go('/?tab=placed&line=t29')
    expect(words(pane(root))).toContain('4970Bank charges')
    await press(button(pane(root), 'Always do this'))
    await press(button(pane(root), 'Add the rule'))
    expect(Object.values(books.rules).some(({ account, contains }) => account === '4970' && contains !== 'ENTGELTABSCHLUSS')).toBe(true)
  })
})

describe('the address', () => {
  test('holds tab, search and line', async () => {
    const { root, router } = await open('/?tab=placed&q=eider')
    expect(all(root, '.line').length).toBeGreaterThan(0)
    expect(all(root, '.line').every((each) => /eider/i.test(words(each)))).toBe(true)
    await type(root.querySelector<HTMLInputElement>('input[name="q"]')!, 'no such line')
    expect(router.currentRoute.value.query['q']).toBe('no such line')
    await press(button(root, 'Clear search'))
    expect(router.currentRoute.value.query).not.toHaveProperty('q')
  })
})

describe('the states', () => {
  test('loading draws the shape of the lines and offers nothing to confirm', async () => {
    const { root } = await open('/', { show: 'loading' })
    expect(all(root, 'ul[aria-busy="true"] li')).toHaveLength(8)
    expect(all(root, 'main [data-action="placeClearLines"]')).toHaveLength(0)
  })

  test('a company that starts today reads when the first lines come', async () => {
    const { root } = await open('/', { show: 'empty' })
    expect(words(root)).toContain('No bank lines yet')
    expect(equation(root)).toEqual(['0.00', '0.00', '0.00'])
  })

  test('a silent bank leaves the last lines and is asked again', async () => {
    const { root } = await open('/', { show: 'error' })
    expect(words(root.querySelector('.ui-banner'))).toContain('The bank did not answer. You see the lines of 08.12.2026, 07:10.')
    expect(all(root, '.line')).toHaveLength(10)
    await press(button(root, 'Retry'))
    await new Promise((resolve) => setTimeout(resolve, 950))
    await settle(8)
    expect(all(root, '.ui-banner')).toHaveLength(0)
  })

  test('a refused change leaves the line where it is and says why', async () => {
    const { root } = await open('/', { show: 'refuse' })
    await press(main(root, 't17'))
    expect(tabs(root)[0]).toBe('To place 10')
    expect(words(document.querySelector('.ui-toast'))).not.toBe('')
  })
})

test('an agent finds the same actions under the names on the buttons, and hears the same refusals', async () => {
  const { root } = await open()
  for (const action of new Set(all(root, '[data-action]').map((each) => each.dataset['action']!))) {
    if (['placeLine', 'placeClearLines', 'fetchLines'].includes(action)) expect(findAction(action)?.page).toBe('bank.lines')
  }
  await findAction('placeLine')!.run({ line: 't17' })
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
  expect(words(root)).toContain('Voranmeldung für November, fällig Donnerstag')
})
