// Catch up as a person uses it: what waits says why, an answer is given where it is asked, and
// everything that leaves the list can be brought back.
import { afterAll, beforeAll, describe, expect, onTestFinished, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample } from '../../testing'
import { latency } from '../server'
import { state } from '../state'

const usual = { ...latency }
beforeAll(() => void Object.assign(latency, { normal: 0, slow: 0 }))
afterAll(() => void Object.assign(latency, usual))

const open = (path = '/catch-up', options: Parameters<typeof openSample>[2] = {}) => openSample('chat', path, options)
type Root = ParentNode
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const rows = (root: Root): string[] => [...(root.querySelector('.ui-item-list__group')?.querySelectorAll('.ui-item .ui-item__title') ?? [])].map(said)
const current = (root: Root): string => said(root.querySelector('.ui-item[data-current] .ui-item__title'))
const heading = (root: Root): string => said(root.querySelector('main h1'))
const waits = (root: Root): string => said(root.querySelector('.ui-app-shell__nav .ui-nav-entry__count'))
const button = (root: Root, action: string): HTMLButtonElement => [...root.querySelectorAll<HTMLButtonElement>(`button[data-action="${action}"]`)].at(-1)!
const labelled = (root: Root, label: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a')].find((each) => said(each).startsWith(label) || each.getAttribute('aria-label') === label)!
/** The menu that is open. */
const entries = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((item) => item.closest('[aria-label="Later"]'))
const card = (root: Root): Element => root.querySelector('.ui-decision-card')!

/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await answered()
}
/** The server has said something, and it is on the screen. */
async function answered(): Promise<void> {
  await settle(8)
  await new Promise((resolve) => setTimeout(resolve, 4))
  await settle(12)
}
async function key(name: string, init: KeyboardEventInit = {}, on: Element = document.body): Promise<void> {
  on.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name.length === 1 ? `Key${name.toUpperCase()}` : name, bubbles: true, cancelable: true, ...init }))
  await settle(12)
}
async function write(root: Root, text: string): Promise<HTMLTextAreaElement> {
  const field = root.querySelector<HTMLTextAreaElement>('textarea')!
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(8)
  return field
}

const approve = (root: Root): Promise<void> => press([...card(root).querySelectorAll<HTMLElement>('button')].find((each) => said(each).startsWith('Approve')))

describe('what waits', () => {
  test('stands there with who, what they want and until when; the first one is open', async () => {
    const { root } = await open()
    expect(heading(root)).toBe('4 conversations need you')
    expect(waits(root)).toBe('4')
    expect(rows(root)).toEqual(['Petra Halloran', 'Seun Adeyi', 'Matteo Brisk', 'Wiebke Ohm'])
    expect(current(root)).toBe('Petra Halloran')
    expect(said(root.querySelector('.ui-item[data-current] .wants'))).toMatch(/^Asks you to approve 1,840\.00 EUR by 10:00/)
    expect(said(root.querySelector('.talk h2'))).toBe('Showcase 7: side panel cracked in transit')
    expect(said(card(root))).toContain('Approve 1,840.00 EUR')
    expect(document.title).toStartWith('Catch up')
  })

  test('is walked through with the keys, and the address says what is open', async () => {
    const { root, router } = await open()
    await key('j')
    expect(current(root)).toBe('Seun Adeyi')
    expect(router.currentRoute.value.query['open']).toBeDefined()
    await key('ArrowDown')
    expect(current(root)).toBe('Matteo Brisk')
    await key('k')
    expect(current(root)).toBe('Seun Adeyi')
  })

  test('Done takes it off, opens the next one, and Undo brings it back at its place', async () => {
    const { root } = await open()
    await key('j')
    await press(button(root, 'finishItem'))
    expect([heading(root), waits(root), current(root)]).toEqual(['3 conversations need you', '3', 'Matteo Brisk'])
    await press(labelled(document, 'Undo'))
    expect(rows(root)).toEqual(['Petra Halloran', 'Seun Adeyi', 'Matteo Brisk', 'Wiebke Ohm'])
    expect(waits(root)).toBe('4')
  })

  test('a question for you is done with its answer and not before; what counts is what still needs you', async () => {
    const { root } = await open()
    expect(button(root, 'finishItem')).toBeUndefined()
    await key('e')
    expect(waits(root)).toBe('4')
    await approve(root)
    expect([heading(root), waits(root), current(root)]).toEqual(['3 conversations need you', '3', 'Petra Halloran'])
    expect(said(root.querySelector('.ui-item[data-current] .about'))).toMatch(/^You approved it at \d\d:\d\d$/)
    await press(button(root, 'finishItem'))
    expect([waits(root), current(root)]).toEqual(['3', 'Seun Adeyi'])
  })

  test('the second press of a double click does not reach the next conversation', async () => {
    const { root } = await open()
    await key('j')
    await press(button(root, 'finishItem'))
    button(root, 'finishItem').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }))
    await answered()
    expect([waits(root), current(root)]).toEqual(['3', 'Matteo Brisk'])
  })

  test('all four done leaves a sentence, and what is done can wait again', async () => {
    const { root } = await open()
    await approve(root)
    for (let left = 4; left > 0; left--) await key('e')
    expect(heading(root)).toBe('Nothing waits for you')
    expect(waits(root)).toBe('')
    await press([...root.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) => said(tab).startsWith('Done')))
    expect(rows(root)).toHaveLength(4)
    await press(button(root, 'reopenItem'))
    expect(rows(root)).toHaveLength(3)
    expect(waits(root)).toBe('1')
  })

  test('one with a deadline comes back before it, and says again until when', async () => {
    const { root, context } = await open()
    await key('h')
    expect(entries().map(said)).toEqual(['Before it is due, 09:45', 'Pick a time'])
    await press(entries()[0])
    expect([waits(root), current(root)]).toEqual(['3', 'Seun Adeyi'])
    context.clock.set(new Date('2027-01-19T09:45:30').getTime())
    document.dispatchEvent(new Event('visibilitychange'))
    await settle(12)
    expect(rows(root)[0]).toBe('Petra Halloran')
    expect(said(root.querySelector('.rows .wants'))).toMatch(/^Asks you to approve 1,840\.00 EUR by 10:00/)
  })

  test('after Later and Done the keys are on the row that opened, not on the same Button of the next one', async () => {
    const { root } = await open()
    await approve(root)
    const row = (): string => said(document.activeElement?.closest('.ui-item')?.querySelector('.ui-item__title'))
    button(root, 'finishItem').focus()
    await press(button(root, 'finishItem'))
    expect([current(root), row()]).toEqual(['Seun Adeyi', 'Seun Adeyi'])
    ;[...root.querySelectorAll<HTMLElement>('.ui-pane-head button')].find((each) => said(each).startsWith('Later'))!.focus()
    await key('h')
    await press(entries()[0])
    expect([current(root), row()]).toEqual(['Matteo Brisk', 'Matteo Brisk'])
  })

  test('whoever asks for five minutes is called from there, and nobody else', async () => {
    const { root, router } = await open()
    expect(button(root, 'startHuddle')).toBeUndefined()
    await key('j')
    await press(button(root, 'startHuddle'))
    expect(router.currentRoute.value.path).toBe('/d/seun')
    expect(root.querySelector('[data-huddle="calling"]')).toBeTruthy()
  })

  test('Later says when it is back, and it comes back with that reason', async () => {
    const { root, context } = await open()
    await key('j')
    await key('h')
    const at = entries().find((item) => said(item).includes('In 1 hour'))
    expect(said(at)).toContain('09:52')
    await press(at)
    expect([waits(root), current(root)]).toEqual(['3', 'Matteo Brisk'])
    context.clock.set(new Date('2027-01-19T09:52:30').getTime())
    document.dispatchEvent(new Event('visibilitychange')) // the page looks at its clock again
    await settle(12)
    expect(waits(root)).toBe('4')
    expect([...root.querySelectorAll('.rows .about')].map(said)).toContain('You asked for this today at 09:52')
  })
})

describe('how much room there is', () => {
  /** jsdom lays nothing out: every element is as wide as this, in px. */
  function wide(px: number): void {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => px })
    onTestFinished(() => { delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth })
  }
  test('as soon as both stand beside each other the first one is open', async () => {
    wide(740)
    expect(current((await open()).root)).toBe('Petra Halloran')
  })
  test('one at a time: nothing is open until somebody opens it, and nobody has the focus yet', async () => {
    wide(670)
    const { root } = await open()
    expect([root.querySelector('.ui-panes')!.getAttribute('data-room'), current(root), document.activeElement]).toEqual(['narrow', '', document.body])
  })
})

describe('an answer', () => {
  test('to a question about money is there when the server has said so, and leaves its outcome', async () => {
    const { root } = await open()
    await approve(root)
    expect(said(card(root))).toContain('Approved by you')
    expect(button(root, 'finishItem').dataset['variant']).toBe('primary')
    expect(Object.values(state.threads).some(({ outcome }) => outcome?.status === 'approved' && outcome.by === state.me)).toBe(true)
  })

  test('to an offer that has changed says why, takes the old sum back and leaves nothing to press', async () => {
    const { root } = await open('/catch-up', { show: 'refuse' })
    await approve(root)
    expect(said(card(root))).toContain('The offer has changed. Petra asks you again.')
    expect(said(card(root))).not.toContain('Approve 1,840.00 EUR')
    expect(waits(root)).toBe('4')
  })

  test('is sent into the conversation, and Done becomes the next step', async () => {
    const { root } = await open()
    await key('j')
    expect(button(root, 'finishItem').dataset['variant']).toBe('secondary')
    const before = Object.keys(state.messages).length
    const field = await write(root, 'Thursday is fine.')
    await key('Enter', {}, field)
    expect(Object.keys(state.messages)).toHaveLength(before + 1)
    expect(Object.values(state.messages).at(-1)).toMatchObject({ from: state.me, text: 'Thursday is fine.' })
    expect(field.value).toBe('')
    expect(button(root, 'finishItem').dataset['variant']).toBe('primary')
    expect(said(root.querySelector('.ui-item[data-current]'))).toContain('You: Thursday is fine.')
  })

  test('that leaves the question open does not make Done the next step', async () => {
    const { root } = await open()
    await key('Enter', {}, await write(root, 'Is that with the frame?'))
    expect(Object.values(state.messages).at(-1)!.thread).toBeDefined()
    expect(button(root, 'finishItem')).toBeUndefined()
    expect(said(card(root))).toContain('Approve 1,840.00 EUR')
  })

  test('and Done at once with Ctrl Shift Enter', async () => {
    const { root } = await open()
    await key('j')
    const field = await write(root, 'Go ahead.')
    await key('Enter', { ctrlKey: true, shiftKey: true }, field)
    await answered()
    expect(Object.values(state.messages).at(-1)!.text).toBe('Go ahead.')
    expect([waits(root), current(root)]).toEqual(['3', 'Matteo Brisk'])
  })

  test('that did not get there is not done either', async () => {
    const { root } = await open('/catch-up', { show: 'refuse' })
    await key('j')
    const field = await write(root, 'Go ahead.')
    await key('Enter', { ctrlKey: true, shiftKey: true }, field)
    await answered()
    expect(Object.values(state.messages).find(({ text }) => text === 'Go ahead.')!.state).toBe('failed')
    expect([waits(root), current(root)]).toEqual(['4', 'Seun Adeyi'])
  })

  test('that is not sent yet is still there after a look at another one', async () => {
    const { root } = await open()
    await write(root, 'Before I approve')
    await key('j')
    expect(root.querySelector('textarea')!.value).toBe('')
    await key('k')
    expect(root.querySelector('textarea')!.value).toBe('Before I approve')
    await key('j')
    expect(said(root.querySelector('.ui-item'))).toContain('Draft: Before I approve')
  })
})

describe('what is only news', () => {
  test('is read at once for the channels nobody needs, and that can be taken back', async () => {
    const { root } = await open()
    const more = (): HTMLElement | undefined => [...root.querySelectorAll<HTMLElement>('.ui-item-list__fold')].find((each) => said(each) === '2 more channels have news')
    expect(more()!.getAttribute('aria-expanded')).toBe('false')
    await press(more())
    expect([...root.querySelectorAll('.ui-item-list__group:last-of-type .ui-item__title')].map(said)).toEqual(['workshop', 'lunch-friday'])
    await press(button(root, 'markRead'))
    expect(more()).toBeUndefined()
    await press(labelled(document, 'Undo'))
    expect(more()).toBeDefined()
  })
})

describe('the states', () => {
  test('waiting shows the shape of what comes, without a number that is not known', async () => {
    const { root } = await open('/catch-up', { show: 'loading' })
    expect(heading(root)).toBe('Catch up')
    expect(root.querySelector('.ui-item-list')!.getAttribute('aria-busy')).toBe('true')
    expect(root.querySelectorAll('.ui-item')).toHaveLength(0)
  })
  test('a list that could not be read says so and nothing else: no number, no rows, no conversation, also after Retry', async () => {
    const { root } = await open('/catch-up', { show: 'error' })
    const shows = (): unknown[] => [heading(root), said(root.querySelector('.rows [role=alert] p')), root.querySelectorAll('.ui-item').length, said(root.querySelector('[data-pane="main"]'))]
    await answered()
    expect(shows()).toEqual(['Catch up', 'The list could not be loaded.', 0, ''])
    await press(labelled(root, 'Retry'))
    expect(shows()).toEqual(['Catch up', 'The list could not be loaded.', 0, ''])
  })
  test('an empty workspace says what will stand here', async () => {
    const { root } = await open('/catch-up', { show: 'empty' })
    expect(heading(root)).toBe('Nothing waits for you')
    expect(said(root.querySelector('.ui-item-list'))).toContain('Direct messages, mentions and decisions for you will stand here.')
    expect(said(root.querySelector('[data-pane="main"]'))).toContain('Nobody has written here yet')
    expect(labelled(root.querySelector('[data-pane="main"]')!, 'Message #harbour-museum').getAttribute('href')).toEndWith('/c/harbour-museum')
  })
  test('in German nothing is left in English', async () => {
    const { root } = await open('/catch-up', { locale: 'de' })
    expect(heading(root)).toBe('4 Unterhaltungen brauchen dich')
    expect(said(root.querySelector('.ui-item[data-current] .wants'))).toMatch(/1\.840,00/)
  })
})
