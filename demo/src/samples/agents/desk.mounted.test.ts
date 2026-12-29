// The Desk as a person uses it: what stands there is what the rows say, a decision moves on to the next
// request, and what is refused says so where it is settled.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Showing } from '../sample'
import { requests, restart, refusedRefund, refundLines } from './data/requests'
import { noOf } from './desk/answers'
import { desk as words } from './messages/desk'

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
const groups = (root: ParentNode): string[] => all(root, '.ui-item-list__name').map((head) => text(head).replace(/(\d+)$/, ' $1'))
const rows = (root: ParentNode): (string | undefined)[] => all(root, '[data-item]').map((row) => row.dataset['item'])
const focused = (): string | undefined => document.activeElement?.closest<HTMLElement>('[data-item]')?.dataset['item']
const yes = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('.ui-pane-foot button')!
const open = (path = '/', show: Showing = 'normal') => openSample('agents', path, { show })

describe('the Desk', () => {
  test('shows the three groups in their order, and the most urgent request beside them', async () => {
    const { root } = await open()
    expect(groups(root)).toEqual(['Your turn 6', 'Working 5', 'Finished since yesterday 5'])
    expect(rows(root).slice(0, 6)).toEqual(['A-322', 'A-321', 'A-317', 'A-318', 'A-319', 'A-320'])
    expect(text(root.querySelector('article h2'))).toBe('Pay 14 refunds for the cancelled 15:10 to Tarnholm')
    expect(text(yes(root))).toBe('Decide on 58213 first')
    // It only leads there: the loud ones are the two answers' turn.
    expect(yes(root).dataset['variant']).toBe('secondary')
    expect(text(root.querySelector('a[aria-current="page"] .ui-nav-entry__count'))).toBe('6')
  })

  test('what a colleague decides while it lies open stays open and says who it was: no other request comes under the pointer', async () => {
    const { root, router, context } = await open('/?item=A-317')
    context.clock.set(context.clock.now() + 6 * 60_000)
    await settle(8)
    expect(router.currentRoute.value.query['item']).toBe('A-317')
    expect(root.querySelector<HTMLElement>('[data-request]')?.dataset['request']).toBe('A-317')
    expect(text(root.querySelector('.decided'))).toContain('Priya Raman')
    expect(root.querySelector('.ui-pane-foot [data-action="decideRequest"]')).toBeNull()
  })

  test('an open line holds the payment back: it says which one, and the focus is there', async () => {
    const { root } = await open()
    await press(yes(root))
    expect(text(root.querySelector('[data-booking="58213"] [role="alert"]'))).toBe('Decide on booking 58213 first.')
    expect(document.activeElement?.id).toBe('line-58213')
    expect(groups(root)[0]).toBe('Your turn 6')
  })

  test('the way to the open line needs no server: it works without a connection too', async () => {
    const { root } = await open('/', 'offline')
    expect(yes(root).dataset['action']).toBeUndefined()
    await press(yes(root))
    expect(document.activeElement?.id).toBe('line-58213')
    expect(text(root.querySelector('[data-pane="main"]'))).not.toContain('No connection')
  })

  test('leaving one out changes count and sum; paying moves the row on and brings the next request', async () => {
    const { root, router } = await open()
    await press(named(root, 'Leave out'))
    expect(text(yes(root))).toBe('Pay 13 refunds, €702.60')
    expect(text(root.querySelector('[data-booking="58213"]'))).toContain('left out by you')
    await press(yes(root))
    expect(groups(root)).toEqual(['Your turn 5', 'Working 6', 'Finished since yesterday 5'])
    expect(rows(root)).toContain('R-2418')
    expect(router.currentRoute.value.query['item']).toBe('A-321')
    expect(focused()).toBe('A-321')
    await press(all(document, '.ui-toast button').find((each) => text(each) === 'Undo'))
    expect(groups(root)).toEqual(['Your turn 6', 'Working 5', 'Finished since yesterday 5'])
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
    expect(groups(root)[0]).toBe('Your turn 5')
    // The other request of this run is still open, so the run stays with the person.
    expect(rows(root)).toContain('A-317')
  })

  test('the call can be made from here: what is heard stands there, and then there is nothing left to confirm', async () => {
    const { root, context } = await open('/?item=A-318')
    await press(named(root, 'Call now'))
    expect(root.querySelector<HTMLElement>('[data-action="callSupplier"]')!.dataset['state']).toBe('loading')
    context.clock.set(context.clock.now() + 5_000)
    await settle(8)
    expect(text(root.querySelector('article .heard'))).toContain('Jens Brandt on the phone: "We have not changed our bank. That letter is not from us."')
    expect(text(root.querySelector('article .heard'))).toContain('Called by Maren Toft, 09:42')
    expect(root.querySelector('input[name="digits"]')).toBeNull()
    expect(all(root, '.ui-pane-foot button').map((each) => [text(each), each.dataset['variant']])).toEqual([['Keep the old account', 'primary']])
    await press(named(root, 'Keep the old account'))
    expect(root.querySelector<HTMLInputElement>('input[name="reason"][value="notTheirs"]')!.checked).toBe(true)
    await press(root.querySelector<HTMLElement>('.ui-pane-foot button[type="submit"]'))
    expect(groups(root)[0]).toBe('Your turn 5')
  })

  test('what is odd about a booking stays with it, in or out', async () => {
    const { root } = await open()
    await press(named(root, 'Pay anyway'))
    expect(text(root.querySelector('li[data-booking="58213"]'))).toContain('He travelled after all')
    await press(root.querySelector<HTMLElement>('input[name="pay-58213"]'))
    expect(text(root.querySelector('li[data-booking="58213"]'))).toContain('He travelled after all')
  })

  test('a question that is answered says which answer it was', async () => {
    const { root, router } = await open('/?item=A-319')
    await press(named(root, 'Run it at 20:10'))
    await router.push('/?item=A-319')
    await settle(8)
    expect(text(root.querySelector('.decided'))).toContain('Answered by Maren Toft, 09:42 Run it at 20:10')
    expect(all(root, 'article .chosen').map(text)).toEqual(['Run it at 20:10'])
  })

  test('the last four digits stand nowhere until somebody has heard them', async () => {
    const { root } = await open('/?item=A-318')
    const page = (): string => text(root.querySelector('article')) + all(root, 'article [aria-label]').map((each) => each.getAttribute('aria-label')).join(' ')
    expect(page()).toContain('DK76 0040 0440 1144 17')
    expect(page().replace(/\s/g, '')).not.toContain('0926')
    expect(page()).toContain('DK93 7230 0008 22•• ••.')
  })

  test('a new scan is the file that was chosen; an empty one is refused', async () => {
    const { root } = await open('/?item=A-321')
    const give = async (file: File): Promise<void> => {
      const input = root.querySelector<HTMLInputElement>('input[type="file"]')!
      Object.defineProperty(input, 'files', { configurable: true, value: [file] })
      input.dispatchEvent(new Event('change', { bubbles: true }))
      await settle(8)
    }
    await give(new File([], 'nothing.pdf'))
    expect(text(root.querySelector('.ui-pane-foot [role="alert"]'))).toBe('This file is empty. Choose another one.')
    await give(new File(['%PDF'], 'tn4471.pdf'))
    expect(text(document.querySelector('.ui-toast'))).toContain('New scan of TN 4471 handed over: tn4471.pdf')
  })

  test('what was begun on a request stands there again after a look at another one', async () => {
    const { root, router } = await open('/?item=A-318')
    const digits = (): HTMLInputElement => root.querySelector<HTMLInputElement>('input[name="digits"]')!
    await type(digits(), '09')
    await press(named(root, 'Keep the old account'))
    await press(root.querySelector<HTMLElement>('input[name="reason"][value="unreached"]'))
    await router.push('/?item=A-317')
    await settle(8)
    expect(root.querySelector('.ui-pane-foot form')).toBeNull()
    await router.push('/?item=A-318')
    await settle(8)
    expect(digits().value).toBe('09')
    expect(root.querySelector<HTMLInputElement>('input[name="reason"][value="unreached"]')!.checked).toBe(true)
  })

  test('a refusal is said wherever one stands: at a question without a foot, and over an open reason', async () => {
    const question = await open('/?item=A-319', 'refuse')
    await press(named(question.root, 'Run it at 20:10'))
    expect(text(question.root.querySelector('article [role="alert"]'))).toContain('The server did not take it.')
    const no = await open('/?item=A-317', 'refuse')
    await press(named(no.root, 'Decline'))
    await press(no.root.querySelector<HTMLElement>('input[name="reason"][value="amount"]'))
    await press(no.root.querySelector<HTMLElement>('.ui-pane-foot button[type="submit"]'))
    expect(text(no.root.querySelector('.ui-pane-foot [role="alert"]'))).toContain('The server did not take it.')
  })

  test('two presses on a slow answer decide once, and whoever has gone on to another request stays there', async () => {
    const { root, router } = await open('/?item=A-319', 'slow')
    await new Promise((resolve) => setTimeout(resolve, 2600))
    await settle(8)
    await press(named(root, 'Run it at 20:10'))
    // The one that was pressed turns, and no other.
    expect(all(root, 'article [data-action="decideRequest"]').filter((each) => each.dataset['state'] === 'loading').map((each) => text(each))).toEqual(['Run it at 20:10'])
    await press(named(root, 'Leave it out'))
    await router.push('/?item=A-320')
    await new Promise((resolve) => setTimeout(resolve, 1600))
    await settle(8)
    expect(router.currentRoute.value.query['item']).toBe('A-320')
    expect(groups(root)[0]).toBe('Your turn 5')
    await router.push('/?item=A-319')
    await settle(8)
    expect(text(root.querySelector('article'))).toContain('Answered by Maren Toft')
  })

  test('a no needs its reason', async () => {
    const { root } = await open('/?item=A-317')
    await press(named(root, 'Decline'))
    await press(root.querySelector<HTMLElement>('.ui-pane-foot button[type="submit"]'))
    expect(text(root.querySelector('.ui-pane-foot'))).toContain('Say why. Whoever looks after the agent reads it.')
    await press(root.querySelector<HTMLElement>('input[name="reason"][value="amount"]'))
    await press(root.querySelector<HTMLElement>('.ui-pane-foot button[type="submit"]'))
    expect(groups(root)[0]).toBe('Your turn 5')
  })

  test('what was left out hands the focus to its place in the list, and head and sum count the same bookings', async () => {
    const { root } = await open()
    const out = named(root, 'Leave out')
    out.focus()
    await press(out)
    expect(document.activeElement).toBe(root.querySelector('input[name="pay-58213"]'))
    expect(text(root.querySelector('article h3.sum'))).toBe('13 of 14 bookings€702.60')
    await press(root.querySelector<HTMLElement>('input[name="pay-58213"]'))
    expect(text(root.querySelector('article h3.sum'))).toBe('All 14 bookings€763.90')
  })

  test('a no is what it does here, with reasons one can have here; a question is answered, not declined', async () => {
    const scan = await open('/?item=A-321')
    await press(named(scan.root, 'Leave the trailer here'))
    expect(all(scan.root, '.reasons label').map(text)).toEqual(['Too late for this sailing', 'The haulier does not answer', 'Another reason'])
    expect(text(scan.root.querySelector('.ui-pane-foot button[type="submit"]'))).toBe('Leave the trailer here')
    const question = await open('/?item=A-319')
    expect(question.root.querySelector('.ui-pane-foot')).toBeNull()
  })

  test('the call that has to be made can be made: the number from before the letter stands beside the field', async () => {
    const { root } = await open('/?item=A-318')
    expect(root.querySelector('article a[href^="tel:"]')?.getAttribute('href')).toBe('tel:+4508146230')
    expect(text(root.querySelector('article'))).toContain('The signature is not his')
  })

  test('the list is one stop for Tab, and the arrow keys choose', async () => {
    const { root, router } = await open()
    const stops = (): (string | undefined)[] => all(root, '[data-item]').filter((row) => row.querySelector('a')!.tabIndex === 0).map((row) => row.dataset['item'])
    expect(stops()).toEqual(['A-322'])
    const first = root.querySelector<HTMLElement>('[data-item="A-322"] a')!
    first.focus()
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await settle(8)
    expect(router.currentRoute.value.query['item']).toBe('A-321')
    expect(stops()).toEqual(['A-321'])
    expect(focused()).toBe('A-321')
  })

  test('the search looks at every group and stands in the address', async () => {
    const { root, router } = await open('/?find=refund')
    expect(rows(root)).toEqual(['A-322', 'R-2422'])
    await type(root.querySelector<HTMLInputElement>('input[name="find"]')!, 'zeppelin')
    await settle(8)
    expect(router.currentRoute.value.query['find']).toBe('zeppelin')
    expect(text(root.querySelector('main'))).toContain('zeppelin')
    // And no request it has not found is offered for a yes beside it.
    expect(root.querySelector('article')).toBeNull()
    expect(text(root.querySelector('[data-pane="main"]'))).toBe('Nothing is open')
    await press(named(root, 'Clear the search'))
    expect(rows(root).length).toBeGreaterThan(10)
  })

  test('the search knows what somebody has in hand: a booking, an invoice, a trailer, a guest', async () => {
    for (const [words, id] of [['58225', 'A-322'], ['Hugo Berg', 'A-322'], ['88417', 'A-317'], ['TN 4471', 'A-321'], ['A-320', 'A-320']]) {
      const { root } = await open(`/?find=${encodeURIComponent(words!)}`)
      expect(rows(root)).toContain(id!)
      expect(rows(root).length).toBeLessThan(4)
    }
  })

  test('says what is wrong when it cannot be read, is empty, or has no connection', async () => {
    const failed = await open('/', 'error')
    expect(text(failed.root.querySelector('main [role="alert"]'))).toContain('The Desk could not be read')
    const empty = await open('/', 'empty')
    expect(text(empty.root.querySelector('main'))).toContain('No agent works here yet')
    const offline = await open('/', 'offline')
    await press(named(offline.root, 'Leave out'))
    expect(text(offline.root.querySelector('[data-booking="58213"], .ui-pane-foot [role="alert"]'))).toBeTruthy()
    expect(text(offline.root.querySelector('[data-pane="main"]'))).toContain('No connection since 09:42')
  })
})

test('every no and every reason has its words in both languages', () => {
  const given = [...requests, restart('A-1', 0), refusedRefund({ id: 'A-2', run: 'R-2418', at: 0, of: requests[0]!, line: refundLines[5]!, paid: refundLines.slice(0, 5), left: refundLines.slice(6) })]
  for (const no of given.map(noOf)) {
    for (const language of [words.en, words.de]) {
      if (no === undefined) continue
      expect(language.act).toHaveProperty(no.label)
      for (const reason of no.reasons) expect(language.reasons).toHaveProperty(reason)
      expect(no.reasons.at(-1)).toBe('other')
    }
  }
  expect(given.filter((request) => noOf(request) === undefined).map(({ id }) => id)).toEqual(['A-319'])
})
