// The desk as a person works it: nine wait, a decision takes one away and opens the next, Undo brings
// it back to where it was, and what stands beside the page points at the page.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../../testing'
import type { Tables } from '../model/types'
import type { Shown } from '../world'

type Open = OpenSample<Tables, Shown>
const open = (path = '/desk', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('documents', path, options)
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const rows = (root: ParentNode): string[] => [...root.querySelectorAll('.queue li:not([inert]) .title')].map(text)
const current = (root: ParentNode): string => text(root.querySelector('.queue li:not([inert]) [aria-current] .title'))
const button = (name: string, root: ParentNode = document): HTMLButtonElement => [...root.querySelectorAll('button')].find((each) => text(each) === name || each.getAttribute('aria-label') === name)!
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
async function key(name: string, more: KeyboardEventInit = {}): Promise<void> {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
  await settle(8)
}
/** The next document is meant only after a moment: a second press was for the one before. */
const settled = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 420))
async function write(name: string, value: string): Promise<void> {
  const control = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  control.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(2)
}
const submit = async (form: string): Promise<void> => {
  document.querySelector(form)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(8)
}

test('nine wait, the most urgent one lies open with what was found out about it', async () => {
  const { root } = await open()
  expect(rows(root)).toHaveLength(9)
  expect(current(root)).toBe('Invoice RE-27-0118')
  expect(text(root.querySelector('.ui-app-shell__nav a'))).toBe('Desk9')
  expect(text(root.querySelector('.ui-checklist'))).toContain('€288.00 more than the offer, net')
  expect(text(root.querySelector('.ui-checklist'))).toContain('Labour: 22 h billed, 19 h offered.')
  expect([...root.querySelectorAll('.pile .sheet [data-marked]')].map((block) => block.getAttribute('data-block'))).toEqual(['line-4'])
  expect(text(root.querySelector('.decision [aria-current="step"]'))).toContain('Ines Kollmar')
})

describe('a decision', () => {
  test('takes the document away, opens the next one and says how many are left; Undo brings it back', async () => {
    const { root, engine } = await open()
    const before = rows(root)
    await press(root.querySelector<HTMLElement>('[data-action="approveDocument"]'))
    expect(rows(root)).toEqual(before.slice(1))
    expect(current(root)).toBe('Lease Ostertor cold hall')
    expect(text(document.activeElement)).toBe('Lease Ostertor cold hall, 8 left')
    expect(text(root.querySelector('.ui-app-shell__nav a'))).toBe('Desk8')
    expect(text(document.querySelector('.ui-toast'))).toContain('Invoice RE-27-0118 approved, Marta Wieczorek decides next')
    expect(engine.context.shown('documents', 'DOC-1187').waitingFor).toBe('Marta Wieczorek')
    await press(button('Undo'))
    expect(rows(root)).toEqual(before)
    expect(current(root)).toBe('Invoice RE-27-0118')
    expect(engine.context.shown('documents', 'DOC-1187').waitingFor).toBe('Ines Kollmar')
  })

  test('pressed twice decides one document, not two', async () => {
    const { root } = await open()
    await key('a')
    await key('a')
    expect(rows(root)).toHaveLength(8)
    await settled()
    await key('a')
    expect(rows(root)).toHaveLength(7)
  })

  test('sent back has the finding as its reason, and none without a reason', async () => {
    const { engine } = await open()
    await key('r')
    const reason = document.querySelector<HTMLTextAreaElement>('[name="reason"]')!
    expect(reason.value).toBe('Offer overhaul compressor 2 says 19 h for Labour, the invoice 22 h. Please clear up the €288.00.')
    await write('reason', '')
    await submit('#desk-send-back')
    expect(engine.context.shown('documents', 'DOC-1187').state).toBe('inApproval')
    await write('reason', 'The offer says 19 h.')
    await submit('#desk-send-back')
    expect(engine.context.shown('documents', 'DOC-1187')).toMatchObject({ state: 'sentBack', waitingFor: 'Jonas Behrends' })
  })

  test('that somebody else has taken away meanwhile stays on the screen and says so', async () => {
    const { root, engine } = await open('/desk?doc=DOC-0988')
    engine.context.update('routes', engine.context.tables.routes.find((route) => route.document === 'DOC-0988' && route.state === 'open')!.id, { state: 'withdrawn' })
    await engine.fetch('/api/v1/calls/markAllNotificationsRead', { method: 'POST' })
    await settle(12)
    expect(rows(root)).toHaveLength(8)
    expect(text(root.querySelector('.decision'))).toContain('This no longer waits for you.')
    await press(button('Next document', root.querySelector('.decision')!))
    expect(current(root)).toBe('Forklift lease January 2027')
  })
})

describe('the post', () => {
  test('a field shows its place on the page, the doubtful one says why; filed it is in the folder', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1192')
    expect(text(root.querySelector('.unsure'))).toContain('Read as 2029, the scan is faint. Please check.')
    root.querySelector('[name="object"]')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await settle(2)
    expect(root.querySelector('.pile .sheet [data-marked="now"]')?.getAttribute('data-block')).toBe('object')
    await submit('#desk-file')
    expect(engine.context.shown('documents', 'DOC-1192')).toMatchObject({ state: 'filed', path: 'Sites / Nordhafen' })
    expect(text(document.querySelector('.ui-toast'))).toContain('Filed in Sites / Nordhafen')
    expect(rows(root)).toHaveLength(8)
  })

  test('an invoice says who will approve it, by its amount', async () => {
    const { root } = await open('/desk?doc=DOC-1189')
    expect(text(root.querySelector('#desk-file'))).toContain('After filing it goes to Jonas Behrends, you, and Marta Wieczorek for approval.')
    await write('amount', '935.34')
    expect(text(root.querySelector('#desk-file'))).toContain('After filing it goes to Jonas Behrends and you for approval.')
  })

  test('the first letter of a year goes to Letters, as the year has no folder yet', async () => {
    const { root } = await open('/desk?doc=DOC-1191')
    expect(text(root.querySelector('#desk-file'))).toContain('The photo could not be read.')
    await write('type', 'letter')
    await write('date', '1/11/2027')
    document.querySelector('[name="date"]')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    document.querySelector('[name="date"]')!.dispatchEvent(new FocusEvent('blur'))
    await settle(4)
    expect(document.querySelector<HTMLInputElement>('[name="folder"]')!.value).toBe('Letters')
  })

  test('the second scan of a paper is thrown away with one press', async () => {
    const { root, engine } = await open('/desk?doc=DOC-1193')
    expect(text(root.querySelector('.decision h2'))).toBe('The same content is here already')
    await press(button('Discard scan'))
    expect(engine.context.tables.documents.find(({ id }) => id === 'DOC-1193')?.trashedAt).not.toBeNull()
    expect(rows(root)).toHaveLength(8)
  })
})

test('the keys go through the pile, and the tabs show one half of it', async () => {
  const { root, go } = await open()
  await key('j')
  await key('j')
  expect(current(root)).toBe('Ammonia alarm Nordhafen')
  await key('k')
  expect(current(root)).toBe('Lease Ostertor cold hall')
  await go('/desk?pile=file')
  expect(rows(root)).toHaveLength(5)
  expect(current(root)).toBe('Electricity December 2026')
})

test('nothing to do reads as done, and an error is no empty desk', async () => {
  const { root } = await open('/desk', { show: 'empty' })
  expect(text(root.querySelector('main'))).toContain('Nothing is waiting for you')
  const failed = await open('/desk', { show: 'error' })
  expect(text(failed.root.querySelector('main'))).toContain('The desk could not be loaded.')
  expect(text(failed.root.querySelector('main'))).not.toContain('Nothing is waiting')
})

test('all of it in German', async () => {
  const { root } = await open('/desk', { locale: 'de' })
  expect(text(root.querySelector('.ui-checklist'))).toContain('288,00 € mehr als im Angebot, netto')
  expect(text(root.querySelector('.decision'))).toContain('Freigeben')
})

test('what a notification leads to is a view that exists', async () => {
  const { engine, router } = await open()
  for (const { route } of engine.context.tables.notifications) if (route !== null) expect(router.resolve(route).name).toBeTruthy()
})
