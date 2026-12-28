// The Desk as a person uses it: what stands there is what the rows say, a decision moves on to the next
// request, and what is refused says so where it is settled.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Showing } from '../sample'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement => all(root, 'button').find((each) => text(each) === name)!
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
async function type(field: HTMLInputElement, value: string): Promise<void> {
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}
const groups = (root: ParentNode): string[] => all(root, 'nav h2').map(text)
const rows = (root: ParentNode): (string | undefined)[] => all(root, 'a[data-item]').map((row) => row.dataset['item'])
const open = (path = '/', show: Showing = 'normal') => openSample('agents', path, { show })

// List and request side by side, as from a tablet on.
const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

describe('the Desk', () => {
  test('shows the three groups in their order, and the most urgent request beside them', async () => {
    const { root } = await open()
    expect(groups(root)).toEqual(['Your turn6', 'Working5', 'Finished since yesterday5'])
    expect(rows(root).slice(0, 6)).toEqual(['A-322', 'A-321', 'A-317', 'A-318', 'A-319', 'A-320'])
    expect(text(root.querySelector('article h2'))).toBe('Pay 14 refunds for the cancelled 15:10 to Tarnholm')
    expect(text(root.querySelector('article > footer button'))).toBe('Pay 14 refunds, €763.90')
    expect(text(root.querySelector('a[aria-current="page"] .ui-nav-entry__count'))).toBe('6')
  })

  test('an open line holds the payment back: it says which one, and the focus is there', async () => {
    const { root } = await open()
    await press(root.querySelector<HTMLElement>('article > footer button'))
    expect(text(root.querySelector('[data-booking="58213"] [role="alert"]'))).toBe('Decide on booking 58213 first.')
    expect(document.activeElement?.id).toBe('line-58213')
    expect(groups(root)[0]).toBe('Your turn6')
  })

  test('leaving one out changes count and sum; paying moves the row on and brings the next request', async () => {
    const { root, router } = await open()
    await press(named(root, 'Leave out'))
    expect(text(root.querySelector('article > footer button'))).toBe('Pay 13 refunds, €702.60')
    expect(text(root.querySelector('[data-booking="58213"]'))).toContain('left out by you')
    await press(root.querySelector<HTMLElement>('article > footer button'))
    expect(groups(root)).toEqual(['Your turn5', 'Working6', 'Finished since yesterday5'])
    expect(rows(root)).toContain('R-2418')
    expect(router.currentRoute.value.query['item']).toBe('A-321')
    expect((document.activeElement as HTMLElement).dataset['item']).toBe('A-321')
    await press(all(document, '.ui-toast button').find((each) => text(each) === 'Undo'))
    expect(groups(root)).toEqual(['Your turn6', 'Working5', 'Finished since yesterday5'])
    expect(rows(root)[0]).toBe('A-322')
  })

  test('a new account needs the digits from the phone, not a press', async () => {
    const { root } = await open('/?item=A-318')
    const confirm = (): HTMLElement => named(root, 'Confirm the new account')
    const digits = (): HTMLInputElement => root.querySelector<HTMLInputElement>('input[name="digits"]')!
    await press(confirm())
    expect(document.activeElement).toBe(digits())
    await type(digits(), '4417')
    await press(confirm())
    expect(text(root.querySelector('article [role="alert"], article .ui-field__error'))).toContain('Do not pay')
    await type(digits(), '0926')
    await press(confirm())
    expect(groups(root)[0]).toBe('Your turn5')
    // The other request of this run is still open, so the run stays with the person.
    expect(rows(root)).toContain('A-317')
  })

  test('a no needs its reason', async () => {
    const { root } = await open('/?item=A-317')
    await press(named(root, 'Decline'))
    await press(root.querySelector<HTMLElement>('article > footer button[type="submit"]'))
    expect(text(root.querySelector('article > footer'))).toContain('Say why, the agent learns from it.')
    await press(root.querySelector<HTMLElement>('input[name="reason"][value="amount"]'))
    await press(root.querySelector<HTMLElement>('article > footer button[type="submit"]'))
    expect(groups(root)[0]).toBe('Your turn5')
  })

  test('the list is one stop for Tab, and the arrow keys choose', async () => {
    const { root, router } = await open()
    const stops = (): (string | undefined)[] => all(root, 'a[data-item]').filter((row) => row.tabIndex === 0).map((row) => row.dataset['item'])
    expect(stops()).toEqual(['A-322'])
    root.querySelector('a[data-item="A-322"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await settle(8)
    expect(router.currentRoute.value.query['item']).toBe('A-321')
    expect(stops()).toEqual(['A-321'])
    expect((document.activeElement as HTMLElement).dataset['item']).toBe('A-321')
  })

  test('the search looks at every group and stands in the address', async () => {
    const { root, router } = await open('/?find=refund')
    expect(rows(root)).toEqual(['A-322', 'R-2422'])
    await type(root.querySelector<HTMLInputElement>('input[name="find"]')!, 'zeppelin')
    await settle(8)
    expect(router.currentRoute.value.query['find']).toBe('zeppelin')
    expect(text(root.querySelector('main'))).toContain('zeppelin')
    await press(named(root, 'Clear the search'))
    expect(rows(root).length).toBeGreaterThan(10)
  })

  test('says what is wrong when it cannot be read, is empty, or has no connection', async () => {
    const failed = await open('/', 'error')
    expect(text(failed.root.querySelector('main [role="alert"]'))).toContain('The Desk could not be read')
    const empty = await open('/', 'empty')
    expect(text(empty.root.querySelector('main'))).toContain('No agent works here yet')
    const offline = await open('/', 'offline')
    await press(named(offline.root, 'Leave out'))
    expect(text(offline.root.querySelector('[data-booking="58213"], article > footer [role="alert"]'))).toBeTruthy()
    expect(text(offline.root.querySelector('article'))).toContain('No connection since 09:42')
  })
})
