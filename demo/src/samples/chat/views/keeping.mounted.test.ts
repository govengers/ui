// Nothing gets lost on the way: what is read stays read, what is begun is there again, and nothing goes
// where nobody meant it to go.
import { describe, expect, test } from 'bun:test'
import { state } from '../state'
import { answered, key, labelled, open, press, said, type, withoutWaiting } from './hands'

withoutWaiting()
const main = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('[data-pane="main"]')!
const side = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('[data-pane="side"]')!
const field = (pane: ParentNode): HTMLInputElement => pane.querySelector<HTMLInputElement>('textarea')!
/** The line above the first new message. */
const line = (pane: ParentNode): string => said(pane.querySelector('.ui-messages__news span'))
const pause = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 4))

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
