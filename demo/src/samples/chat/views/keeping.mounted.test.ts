// Nothing gets lost on the way: what is read stays read, what is begun is there again, and nothing goes
// where nobody meant it to go.
import { describe, expect, test } from 'bun:test'
import { wait } from '../../../../../scripts/test/mount'
import { receive } from '../commands/receive'
import { finishItem, snoozeItem } from '../commands/triage'
import { latency } from '../server'
import { state } from '../state'
import { on } from '../time'
import { answered, key, labelled, open, press, said, type, withoutWaiting } from './hands'

withoutWaiting()
const main = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('[data-pane="main"]')!
const side = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('[data-pane="side"]')!
const field = (pane: ParentNode): HTMLInputElement => pane.querySelector<HTMLInputElement>('textarea')!
/** The line above the first new message. */
const line = (pane: ParentNode): string => said(pane.querySelector('.ui-messages__news span'))
const pause = (ms = 4): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, ms))
/** A file is picked, and the server takes its time with it: longer than a loaded machine needs to get to `uploaded`. */
async function attach(pane: ParentNode): Promise<void> {
  latency.normal = 1200
  const input = pane.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([new Uint8Array(1_200_000)], 'ramp-2.pdf', { type: 'application/pdf' })] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await answered()
}
/** What was under way before has arrived, and what goes out from now on arrives at once. */
async function uploaded(): Promise<void> {
  latency.normal = 0
  await wait(1260)
  await answered()
}
const sent = (text: string) => Object.values(state.messages).find((message) => message.text === text)
const sendAndFinish = async (pane: ParentNode): Promise<void> => {
  field(pane).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
  await answered()
}

describe('Mark read', () => {
  test('reads the channel wherever one stands in it, and it is read the next time', async () => {
    const { root, router } = await open('/c/harbour-museum')
    expect(line(main(root))).toBe('6 new messages')
    await pause()
    await press(labelled(main(root), 'Mark read'))
    expect(line(main(root))).toBe('')
    await router.push('/c/drawings')
    await answered()
    await router.push('/c/harbour-museum')
    await answered()
    expect(line(main(root))).toBe('')
  })

  test('the first new message is there, however far back it is', async () => {
    const { root, router } = await open('/c/all-hands')
    const from = Object.values(state.messages).filter((message) => message.in === 'harbour-museum' && message.thread === undefined).sort((one, other) => (one.at < other.at ? -1 : 1))[0]!
    state.reads['harbour-museum'] = { id: 'harbour-museum', until: '0' }
    await router.push('/c/harbour-museum')
    await answered()
    expect(main(root).querySelector(`[data-message="${from.id}"]`)).toBeTruthy()
    expect(line(main(root))).toMatch(/^\d\d new messages$/)
  })
})

describe('what is written', () => {
  test('and not sent is not thrown away without a word: the browser asks on the way out', async () => {
    const { root } = await open('/catch-up?open=seun')
    const leaves = (): boolean => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(leaves()).toBe(true)
    await type(field(main(root)), 'Thursday is fine')
    expect(leaves()).toBe(false)
    await type(field(main(root)), '')
    expect(leaves()).toBe(true)
  })

  test('a reply goes into the channel, too, only from the thread where that was ticked', async () => {
    const { root, router } = await open('/catch-up?open=p1')
    const also = (): HTMLInputElement => root.querySelector<HTMLInputElement>('input[name="alsoInChannel"]')!
    also().click()
    await answered()
    await router.push('/catch-up?open=m7')
    await answered()
    expect(also().checked).toBe(false)
    await router.push('/catch-up?open=p1')
    await answered()
    expect(also().checked).toBe(true)
  })

  test('why one says no is there again after a look at the channel, and goes with the answer', async () => {
    const { root, router } = await open('/c/harbour-museum/t/m7')
    await pause()
    await press(side(root).querySelector<HTMLElement>('[data-answer="decline"]'))
    await type(side(root).querySelector<HTMLInputElement>('textarea[name="reason"]')!, 'Friday is enough')
    await router.push('/c/harbour-museum')
    await answered()
    await router.push('/c/harbour-museum/t/m7')
    await answered()
    await pause()
    await press(side(root).querySelector<HTMLElement>('[data-answer="decline"]'))
    expect(side(root).querySelector<HTMLInputElement>('textarea[name="reason"]')!.value).toBe('Friday is enough')
    // What has just come up is not pressed yet.
    await new Promise((resolve) => setTimeout(resolve, 600))
    await press(side(root).querySelector<HTMLElement>('.ui-decision-card form button[type="submit"]'))
    await answered()
    expect(state.messages['r8']!.decision).toMatchObject({ status: 'declined', note: 'Friday is enough' })
    expect(Object.keys(state.drafts)).toEqual([])
  })

  test('and sent while its file is on its way stays where it was meant for, whatever is ticked meanwhile', async () => {
    const { root } = await open('/c/harbour-museum/t/m7')
    await attach(side(root))
    await type(field(side(root)), 'The ramp plan')
    await key('Enter', field(side(root)))
    expect(sent('The ramp plan')).toBeUndefined()
    side(root).querySelector<HTMLInputElement>('input[name="alsoInChannel"]')!.click()
    await uploaded()
    expect(sent('The ramp plan')!.files).toHaveLength(1)
    expect(sent('The ramp plan')!.alsoInChannel).toBeUndefined()
    // The tick was for the next one.
    expect(side(root).querySelector<HTMLInputElement>('input[name="alsoInChannel"]')!.checked).toBe(true)
  })

  test('over an older message is there again after a look at the channel, until it is saved or left', async () => {
    const { root, router } = await open('/c/drawings/t/p1')
    const own = Object.values(state.messages).find(({ thread, from }) => thread === 'p1' && from === state.me) ?? sent('')
    const { id } = own ?? receive({ in: 'drawings', thread: 'p1', from: state.me, text: 'At 1,050 mm.' })
    await answered()
    const editor = (): HTMLInputElement | null => side(root).querySelector<HTMLInputElement>(`[data-message="${id}"] textarea`)
    side(root).querySelector<HTMLElement>(`[data-message="${id}"]`)!.focus()
    await key('e', side(root).querySelector(`[data-message="${id}"]`)!)
    await type(editor()!, 'At 1,150 mm.')
    await router.push('/c/drawings')
    await answered()
    await router.push('/c/drawings/t/p1')
    await answered()
    expect(editor()!.value).toBe('At 1,150 mm.')
    await key('Enter', editor()!)
    await answered()
    expect([state.messages[id]!.text, editor(), Object.keys(state.drafts)]).toEqual(['At 1,150 mm.', null, []])
  })

  test('is on the screen although the older messages could not be read', async () => {
    const { root } = await open('/c/harbour-museum', { show: 'error' })
    await answered()
    expect(main(root).querySelectorAll('[data-message]')).toHaveLength(0)
    await type(field(main(root)), 'Is anybody there?')
    await key('Enter', field(main(root)))
    expect([...main(root).querySelectorAll('[data-message]')].map(said).join()).toContain('Is anybody there?')
    expect(said(main(root))).toContain('The messages could not be loaded.')
  })
})

describe('Send and done', () => {
  test('is done as soon as its file is there and it has been sent', async () => {
    const { root } = await open('/catch-up?open=seun')
    await attach(main(root))
    await type(field(main(root)), 'The ramp plan')
    await sendAndFinish(main(root))
    expect(state.items['seun']!.state).toBe('waiting')
    await uploaded()
    expect(sent('The ramp plan')!.files).toHaveLength(1)
    expect(state.items['seun']!.state).toBe('done')
  })

  test('leaves a question that came in meanwhile waiting', async () => {
    const { root } = await open('/catch-up?open=seun')
    await type(field(main(root)), 'No.')
    latency.normal = 1200
    await sendAndFinish(main(root))
    receive({ in: 'seun', from: 'seun', text: 'And Thursday, 16:00 for the press: is that possible?' })
    await uploaded()
    expect(sent('No.')!.state).toBeUndefined()
    expect(state.items['seun']!.state).toBe('waiting')
    expect(said(root.querySelector('.ui-item[data-current]'))).toContain('Seun Adeyi')
  })
})

describe('the one that is open in Catch up', () => {
  test('stays when another one comes back above it, and so does what is written there', async () => {
    const { root, context } = await open('/files')
    snoozeItem({ id: 'm7', until: on(19, '09:45') })
    await context.clock.set(new Date('2027-01-19T08:53:00').getTime())
    labelled(root, 'Catch up')
    await press(root.querySelector<HTMLElement>('.ui-app-shell__nav a[href$="/catch-up"]'))
    await type(field(main(root)), 'Half a sentence')
    const before = field(main(root))
    context.clock.set(new Date('2027-01-19T09:45:30').getTime())
    document.dispatchEvent(new Event('visibilitychange'))
    await answered()
    expect(said(root.querySelector('.ui-item .ui-item__title'))).toBe('Petra Halloran')
    expect([field(main(root)) === before, before.value]).toEqual([true, 'Half a sentence'])
  })

  test('is not left with the arrows by whoever reads in it; J and K go on', async () => {
    const { root } = await open('/catch-up')
    const current = (): string => said(root.querySelector('.ui-item[data-current] .ui-item__title'))
    const message = main(root).querySelector<HTMLElement>('[data-message="r8"]')!
    // Longer than the screen: the list leaves the arrow to the browser.
    message.getBoundingClientRect = () => ({ top: -500, bottom: 5000 }) as DOMRect
    message.focus()
    await key('ArrowDown', message)
    expect(current()).toBe('Petra Halloran')
    await key('j', message)
    expect(current()).toBe('Seun Adeyi')
  })

  test('asks again when an approval is taken back in Done', async () => {
    const { root, router } = await open('/catch-up')
    await pause()
    await press([...main(root).querySelectorAll<HTMLElement>('.ui-decision-card button')].find((each) => said(each).startsWith('Approve')))
    await answered()
    await key('e', document.body)
    finishItem({ id: 'wiebke' })
    await answered()
    await router.push('/catch-up?tab=done&open=m7')
    await answered()
    await pause(600)
    await press(main(root).querySelector<HTMLElement>('[data-action="withdrawDecision"]'))
    expect(state.items['m7']!.state).toBe('waiting')
    // It is still before the person who has just taken it back, among those that wait.
    expect(router.currentRoute.value.query).toEqual({ open: 'm7' })
    expect(said(root.querySelector('.ui-item[data-current] .ui-item__title'))).toBe('Petra Halloran')
    expect(said(main(root).querySelector('.ui-decision-card'))).toContain('Approve 1,840.00 EUR')
  })
})

test('a question whose files are on their way goes to where it was asked, and leaves the draft of where one is by then', async () => {
  const { root, router } = await open('/c/harbour-museum')
  state.drafts['seun'] = { id: 'seun', text: 'Five minutes?', files: [] }
  await attach(main(root))
  await type(field(main(root)), 'Order shims?')
  await press(main(root).querySelector<HTMLElement>('[data-action="requestDecision"]'))
  const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)!
  const who = dialog.querySelector<HTMLInputElement>('[role="combobox"]')!
  who.focus()
  await type(who, 'Tobias')
  await key('Enter', who)
  await press(dialog.querySelector<HTMLElement>('button[type="submit"]'))
  await router.push('/d/seun')
  await uploaded()
  const asked = Object.values(state.messages).find(({ decision }) => decision?.title === 'Order shims?')!
  expect(asked).toMatchObject({ in: 'harbour-museum' })
  expect(asked.files).toHaveLength(1)
  expect({ ...state.drafts['seun'] }).toEqual({ id: 'seun', text: 'Five minutes?', files: [] })
})

describe('the question that waits', () => {
  test('stands under the head of its channel until its thread is beside it', async () => {
    const { root, router } = await open('/c/harbour-museum')
    expect(root.querySelectorAll('.urgent')).toHaveLength(1)
    await router.push('/c/harbour-museum/t/m7')
    await answered()
    expect(root.querySelectorAll('.urgent')).toHaveLength(0)
    await router.push('/c/harbour-museum/t/m1')
    await answered()
    expect(root.querySelectorAll('.urgent')).toHaveLength(1)
  })

  test('has no Later beyond its time at the first message of its thread either', async () => {
    const { root } = await open('/c/harbour-museum')
    main(root).querySelector<HTMLElement>('[data-message="m7"]')!.focus()
    await key('l', main(root).querySelector('[data-message="m7"]')!)
    const offered = [...document.querySelectorAll('[role="menu"][aria-label="Later"]')].map(said).filter(Boolean).join()
    expect(offered).toContain('Before it is due, 09:45')
    expect(offered).not.toContain('Without a time')
  })
})

test('nothing is done to what is not on the screen yet', async () => {
  const { root } = await open('/catch-up?open=seun', { show: 'loading' })
  await key('e', document.body)
  expect(state.items['seun']!.state).toBe('waiting')
  expect(root.querySelector('.ui-item')).toBeNull()
})
