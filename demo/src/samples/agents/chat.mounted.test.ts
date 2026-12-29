// The chat as a person uses it: a question is answered with its sources, what the agent wrote stands
// beside it and changes in versions, and nothing leaves the house without a yes on the Desk.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Ref } from 'vue'
import type { Showing } from '../sample'
import type { State } from './model'
import { find } from './rules/tables'
import { useStore } from './store'

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const all = (root: ParentNode, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)]
const named = (root: ParentNode, name: string): HTMLElement | undefined => all(root, 'button, a').find((each) => text(each) === name || each.getAttribute('aria-label') === name)
async function press(element: Element | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  ;(element as HTMLElement).click()
  await settle(8)
}
async function write(field: HTMLTextAreaElement | HTMLInputElement | null, value: string): Promise<void> {
  expect(field).toBeTruthy()
  field!.focus()
  field!.value = value
  field!.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}
const send = async (field: HTMLElement | null): Promise<void> => {
  field!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await settle(8)
}
const state = (): State => useStore().state.value
const open = (path = '/chat', show: Showing = 'normal') => openSample('agents', path, { show })
type Opened = Pick<OpenSample<unknown, unknown>, 'root' | 'context'>
/** Lets so many seconds pass on the clock of the sample. */
async function pass({ context }: Opened, seconds: number): Promise<void> {
  context.clock.set(context.clock.now() + seconds * 1000)
  await settle(8)
}
const pane = (root: ParentNode, name: 'list' | 'main' | 'side'): HTMLElement => root.querySelector<HTMLElement>(`[data-pane="${name}"]`)!
const said = (root: ParentNode): HTMLElement[] => all(pane(root, 'main'), '.ui-message')
const field = (root: ParentNode, name = 'message'): HTMLTextAreaElement | null => root.querySelector(`textarea[name="${name}"]`)
const count = (root: ParentNode): string => text(root.querySelector('nav a[href="/"] .ui-nav-entry__count'))

// Conversations, words and document side by side, as on a desk.
const narrow = globalThis.matchMedia
beforeAll(() => { globalThis.matchMedia = ((query: string) => ({ ...narrow(query), matches: query.includes('min-width'), addEventListener: () => undefined, removeEventListener: () => undefined })) as typeof matchMedia })
afterAll(() => { globalThis.matchMedia = narrow })

describe('the chat', () => {
  test('opens at the newest conversation of one\'s own, with what it brought about beside it', async () => {
    const { root } = await open()
    expect(all(pane(root, 'list'), 'h2, h3').map(text)).toEqual(['Chat', 'Today', 'Yesterday'])
    expect(text(pane(root, 'main').querySelector('h1'))).toBe('Storm on Saturday')
    expect(text(pane(root, 'side').querySelector('h2'))).toBe('Saturday, 21 Nov: sailings at risk')
  })

  test('a question stands at once, the answer comes with its steps, and meanwhile it can be stopped', async () => {
    const here = await open('/chat/T-1')
    const { root } = here
    const before = said(root).length
    await write(field(root), 'What about the crew?')
    await send(field(root))
    expect(said(root)).toHaveLength(before + 2)
    expect(text(said(root).at(-2))).toContain('What about the crew?')
    expect(text(said(root).at(-1))).toContain('Reading the winter timetable')
    expect(field(root)!.value).toBe('')
    await press(pane(root, 'main').querySelector('[data-action="cancelAnswer"]'))
    expect(text(said(root).at(-1))).toContain('You stopped it before it had written anything.')
    await press(named(said(root).at(-1)!, 'Retry'))
    await pass(here, 20)
    expect(text(said(root).at(-1))).toContain('Nothing I read says what that does to their hours.')
    // Both tries are there, one switch away.
    expect(text(said(root).at(-1)!.querySelector('.tries > span'))).toBe('2 of 2')
    await press(named(root, 'The try before'))
    expect(text(said(root).at(-1))).toContain('You stopped it before it had written anything.')
  })

  test('a source opens beside the answer, at the passage and under the sentence that stands on it', async () => {
    const { root, router } = await open('/chat/T-1')
    await press(pane(root, 'main').querySelector('.ui-citation-mark'))
    await press(named(document, 'Open'))
    expect(router.currentRoute.value.query['open']).toBe('forecast')
    expect(text(pane(root, 'side'))).toContain('The answer says')
    expect(pane(root, 'side').querySelector('mark, [data-quoted]')).toBeTruthy()
  })

  test('a notice: written, changed in a second version, compared, asked for, and approved by a person', async () => {
    const here = await open('/chat/T-1')
    const { root, router } = here
    await press(named(pane(root, 'main'), 'Write to the guests'))
    expect(document.activeElement).toBe(field(root))
    await pass(here, 20)
    // It opens by itself, and whoever writes stays in the field.
    expect(text(pane(root, 'side').querySelector('h2'))).toBe('Notice to guests')
    expect(document.activeElement).toBe(field(root))
    await write(field(root, 'wish'), 'Only in English, please')
    await send(field(root, 'wish'))
    await pass(here, 20)
    expect(text(pane(root, 'side'))).toContain('Version 2')
    expect(text(pane(root, 'side'))).not.toContain('Samstag')
    await press(named(pane(root, 'side'), 'Compare with version 1'))
    expect(router.currentRoute.value.query['compare']).toBe('1')
    expect(text(pane(root, 'side').querySelector('del, [data-change="removed"], [data-kind="removed"]') ?? pane(root, 'side'))).toContain('Samstag')
    expect(count(root)).toBe('6')
    await press(pane(root, 'side').querySelector('[data-action="requestSend"]'))
    expect(count(root)).toBe('7')
    expect(text(pane(root, 'side'))).toContain('Version 2 waits for you on the Desk')
    expect(text(document.activeElement)).toBe('Decide now')
    await press(document.activeElement)
    expect(router.currentRoute.value.name).toBe('desk')
    expect(text(root.querySelector('article h2'))).toContain('126')
  })

  test('what waits is said once: under the document while that is open, else in the answer', async () => {
    const here = await open('/chat/T-1')
    const { root } = here
    await press(named(pane(root, 'main'), 'Write to the guests'))
    await pass(here, 20)
    await press(pane(root, 'side').querySelector('[data-action="requestSend"]'))
    const waits = (name: 'main' | 'side'): number => all(pane(root, name), '.sent').filter((each) => text(each).includes('Version 1 waits for you on the Desk')).length
    expect([waits('main'), waits('side')]).toEqual([0, 1])
    await press(named(pane(root, 'side'), 'Close'))
    expect(waits('main')).toBe(1)
    expect(text(said(root).at(-1))).toContain('Decide now')
  })

  test('the Desk asks about the version somebody submitted, and says that there is a newer one', async () => {
    const here = await open('/chat/T-1')
    const { root, router } = here
    await press(named(pane(root, 'main'), 'Write to the guests'))
    await pass(here, 20)
    await press(named(pane(root, 'side'), 'Submit for approval'))
    await write(field(root, 'wish'), 'Only in English, please')
    await send(field(root, 'wish'))
    await pass(here, 20)
    expect(text(pane(root, 'side').querySelector('.sent'))).toContain('Version 1 waits for you on the Desk')
    await press(named(pane(root, 'side'), 'Decide now'))
    const page = (): string => text(root.querySelector('article .page'))
    expect(page()).toContain('Samstag')
    expect(text(root.querySelector('article .newer'))).toContain('There is a version 2. Only version 1 is sent.')
    await press(named(root.querySelector('article')!, 'Open version 2'))
    await press(named(pane(root, 'side'), 'Submit version 2 instead'))
    expect(text(pane(root, 'side').querySelector('.sent'))).toContain('Version 2 waits for you on the Desk')
    expect(pane(root, 'side').querySelector('[data-action="requestSend"]')).toBeNull()
    expect(text(document.activeElement)).toBe('Decide now')
    await press(document.activeElement)
    expect(router.currentRoute.value.name).toBe('desk')
    expect(page()).not.toContain('Samstag')
    expect(root.querySelector('article .newer')).toBeNull()
  })

  test('what waits for an answer that broke off is not sent into the same failure', async () => {
    const here = await open('/chat/T-1')
    const { root } = here
    await press(named(pane(root, 'main'), 'Do they fit on the 07:05 and the 19:40?'))
    await write(field(root), 'Write to the guests')
    await send(field(root))
    const before = said(root).length
    await pass(here, 20)
    expect(text(said(root).at(-1))).toContain('The booking system does not answer.')
    expect(said(root)).toHaveLength(before)
    expect(text(pane(root, 'main').querySelector('.ui-composer'))).toContain('Write to the guests')
  })

  test('two versions of a table are compared as a table, and only the last one stands there as a document', async () => {
    const { root, router } = await open('/chat/T-1')
    expect(all(pane(root, 'main'), '.ui-file').map((each) => text(each)).join()).not.toContain('Version 1')
    const former = pane(root, 'main').querySelector<HTMLElement>('.former')
    expect(text(former)).toBe('Version 1')
    await press(former)
    expect(router.currentRoute.value.query['version']).toBe('1')
    expect(former!.getAttribute('aria-current')).toBe('true')
    await router.push('/chat/T-1?open=D-1&compare=1')
    await settle(8)
    const side = pane(root, 'side')
    expect(all(side, 'thead th').map(text)).toEqual(['Sailing', 'Mean wind', 'Bookings', 'Cars'])
    expect(all(side, 'ins').map(text)).toEqual(['Cars', 'Added: 14', 'Added: 29', 'Added: 26', 'Added: 33', 'Added: 12', 'Added: 88'])
    expect(side.querySelector('del')).toBeNull()
  })

  test('one\'s last words can be changed where they stand; the answer to the old ones stays', async () => {
    const here = await open('/chat/T-1')
    const { root } = here
    const first = text(said(root).at(-1))
    // Up in the empty field, as in every other messenger.
    field(root)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await settle(8)
    const edit = pane(root, 'main').querySelector<HTMLTextAreaElement>('.ui-message textarea')!
    await write(edit, 'What does an extra sailing on Sunday cost?')
    await send(edit)
    await pass(here, 20)
    expect(text(said(root).at(-1))).not.toBe(first)
    await press(named(pane(root, 'main'), 'The try before'))
    expect(text(said(root).at(-1))).toBe(first)
  })

  test('what somebody else asked can be read along, and asked oneself', async () => {
    const { root, router } = await open('/chat/T-2')
    expect(text(pane(root, 'main'))).toContain('Hanne Birk asked this. You can read along.')
    expect(pane(root, 'main').querySelector('[data-action="editMessage"], [data-action="retryAnswer"]')).toBeNull()
    await press(named(pane(root, 'main'), 'Ask it yourself'))
    expect(router.currentRoute.value.params['id']).toBe('T-4')
  })

  test('a new conversation names the agent, what it reads and what one may ask it', async () => {
    const { root, router } = await open('/chat/new?agent=handbook')
    expect(text(pane(root, 'main'))).toContain('It reads: Operations manual')
    await press(pane(root, 'main').querySelector('.ui-agent-replies button'))
    expect(router.currentRoute.value.params['id']).toBe('T-4')
    expect(said(root)).toHaveLength(2)
  })

  test('a question that has not gone out keeps the agent it is for', async () => {
    const here = await open('/chat/new?agent=handbook')
    await write(field(here.root), 'May I bring a dog?')
    await here.router.push('/chat/T-1')
    await settle(8)
    await here.router.push('/chat/new')
    await settle(8)
    expect(field(here.root)!.value).toBe('May I bring a dog?')
    expect(text(pane(here.root, 'main'))).toContain('It reads: Operations manual')
    sessionStorage.clear()
  })

  test('a wish that has not gone out keeps the passage it is about, as long as that stands there', async () => {
    const here = await open('/chat/T-1')
    const { root, router } = here
    await write(field(root), 'Write to the guests')
    await send(field(root))
    await pass(here, 20)
    const passage = 'You can move to the 07:05 or the 19:40 now, free of charge'
    sessionStorage.setItem('tillerway.D-3.along', JSON.stringify([{ id: passage, label: passage, icon: 'quote' }, { id: 'Nobody wrote this', label: 'Nobody', icon: 'quote' }]))
    await router.push('/chat/T-1?open=D-1')
    await settle(8)
    await router.push('/chat/T-1?open=D-3')
    await settle(8)
    expect(text(pane(root, 'side').querySelector('.ui-composer'))).toContain(passage)
    expect(text(pane(root, 'side').querySelector('.ui-composer'))).not.toContain('Nobody')
    await write(field(root, 'wish'), 'Make it shorter')
    await send(field(root, 'wish'))
    await pass(here, 10)
    expect(text(pane(root, 'side'))).toContain('One passage shorter')
    sessionStorage.clear()
  })

  test('what was typed to a conversation that a reload has taken along does not come back in the next one', async () => {
    sessionStorage.setItem('ui-draft:tillerway.T-4', JSON.stringify('Only for Priya'))
    sessionStorage.setItem('ui-draft:tillerway.T-1', JSON.stringify('And the ship?'))
    const { root } = await open('/chat/new?agent=handbook')
    expect([sessionStorage.getItem('ui-draft:tillerway.T-4'), sessionStorage.getItem('ui-draft:tillerway.T-1') === null]).toEqual([null, false])
    await press(pane(root, 'main').querySelector('.ui-agent-replies button'))
    expect(field(root)!.value).toBe('')
    sessionStorage.clear()
  })

  test('a question that waits for the connection goes to the agent it was written to', async () => {
    const { root, context, router } = await open('/chat/new?agent=timetable', 'offline')
    await write(field(root), 'What about the crew?')
    await send(field(root))
    await press(pane(root, 'main').querySelector('.whom button'))
    await press(all(document, '[role="option"], [role="menuitemradio"], [role="radio"]').find((each) => text(each).startsWith('Handbook')))
    expect(text(pane(root, 'main'))).toContain('It reads: Operations manual')
    ;(context.show as Ref<Showing>).value = 'normal'
    await settle(12)
    expect(router.currentRoute.value.params['id']).toBe('T-4')
    expect(text(pane(root, 'main').querySelector('.ui-pane-head'))).toContain('Timetable planner')
    sessionStorage.clear()
  })

  test('a second agent has its name over its answer, and nothing above changes for it; opened again, both have theirs', async () => {
    const here = await open('/chat/T-1')
    const { root, router } = here
    const names = (): string[] => all(pane(root, 'main'), '.who strong').map(text)
    const above = said(root).slice(0, 3).map((each) => each.outerHTML)
    expect(names()).toEqual([])
    await write(field(root), '@Handbook Who may board without a ticket?')
    await send(field(root))
    await pass(here, 20)
    expect(pane(root, 'main').querySelector('.messages')!.getAttribute('data-variant')).toBe('turns')
    expect(said(root).slice(0, 3).map((each) => each.outerHTML)).toEqual(above)
    expect(names()).toEqual(['Handbook'])
    expect(text(pane(root, 'main').querySelector('.ui-pane-head'))).toContain('Timetable planner, Handbook')
    await router.push('/chat/T-4')
    await settle(8)
    await router.push('/chat/T-1')
    await settle(8)
    expect(names()).toEqual(['Timetable planner', 'Handbook'])
  })

  test('what somebody marks as read is read at once', async () => {
    const { root } = await open('/chat/T-3')
    const unread = (): boolean => find(state(), 'threads', 'T-3')!.seen < find(state(), 'messages', 'M-3')!.at
    expect(unread()).toBeTrue()
    await press(named(pane(root, 'main'), 'Mark read'))
    expect(unread()).toBeFalse()
  })

  test('who asks has read what was new: the answer they wait for is none of it', async () => {
    const here = await open('/chat/T-3')
    const news = (): string | undefined => all(pane(here.root, 'main'), 'span').map(text).find((each) => /^\d+ new messages?$/.test(each))
    expect(news()).toBe('1 new message')
    await write(field(here.root), 'What did fuel cost in October?')
    await send(field(here.root))
    await pass(here, 10)
    expect(text(said(here.root).at(-1))).toContain('From €0.742 in August')
    expect(news()).toBeUndefined()
  })

  test('while the fleet rests an answer says Paused, in the list and where it stands, and no second is counted', async () => {
    const here = await open('/chat/T-2')
    const row = (): string => text(pane(here.root, 'list').querySelector('[data-row="T-2"]')!.closest('li') ?? pane(here.root, 'list').querySelector('[data-row="T-2"]'))
    const answer = (): string => text(said(here.root).at(-1))
    expect([row().includes('Answering'), here.root.querySelector('.ui-agent-steps [aria-current="step"]') !== null]).toEqual([true, true])
    const store = useStore()
    const { fleet } = store.state.value
    store.commit({ ...store.state.value, fleet: [{ ...fleet[0]!, paused: { at: store.now(), by: fleet[0]!.you } }] } as State)
    await settle(8)
    const then = answer()
    expect([row().includes('Paused'), row().includes('Answering')]).toEqual([true, false])
    expect(then).toMatch(/Worked for \d+s, \d steps?.*Paused/)
    await pass(here, 30)
    expect([answer(), here.root.querySelector('.ui-agent-steps [aria-current="step"]')]).toEqual([then, null])
    store.commit({ ...store.state.value, fleet })
    await pass(here, 60)
    expect([answer().includes('Paused'), row().includes('Paused')]).toEqual([false, false])
  })

  test('the key that looks for a conversation brings the list back that was put away', async () => {
    localStorage.clear()
    const { root } = await open('/chat/T-1')
    await press(pane(root, 'list').querySelector('[aria-label^="Hide"]'))
    root.querySelector('main')!.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(document.activeElement?.getAttribute('name')).toBe('find')
    expect(document.activeElement!.closest('[inert]')).toBeNull()
  })

  test('an answer says when it has read what changes all day', async () => {
    const { root } = await open('/chat/T-1?open=bookings&at=M-5.3')
    expect(text(pane(root, 'side'))).toContain('Read for this answer 09:10')
  })

  test('who says that an answer was wrong is asked why, and an empty line is refused where it stands', async () => {
    const { root } = await open('/chat/T-1')
    await press(named(root, 'This was wrong'))
    const why = root.querySelector<HTMLInputElement>('input[name="why"]')
    await press(named(root, 'Say it'))
    expect(text(why!.closest('.ui-field')!.querySelector('[role="alert"], .ui-field__error'))).toBe('Say why. Whoever looks after the agent reads it.')
    await write(why, 'The 07:05 is at risk, too')
    await press(named(root, 'Say it'))
    expect(text(said(root).at(-1))).toContain('You said what was wrong: The 07:05 is at risk, too')
  })

  test('what somebody began to say about a wrong answer is still there, and the rating can be taken back', async () => {
    const { root } = await open('/chat/T-1')
    const why = (): HTMLInputElement | null => root.querySelector<HTMLInputElement>('input[name="why"]')
    const bad = (): HTMLElement => named(root, 'This was wrong')!
    await press(bad())
    await write(why(), 'The 07:05 is at')
    why()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle(8)
    await press(bad())
    expect([bad().getAttribute('aria-pressed'), why()?.value]).toEqual(['true', 'The 07:05 is at'])
    await press(named(root, 'Take the rating back'))
    expect(bad().getAttribute('aria-pressed')).toBe('false')
  })

  test('an answer further up can be called wrong as well', async () => {
    const here = await open('/chat/T-1')
    const { root } = here
    await write(field(root), 'What about the crew?')
    await send(field(root))
    await pass(here, 20)
    const older = said(root).find((each) => text(each).includes('Three: the 10:10, 13:20 and 16:30.'))!
    expect(older.querySelector('[data-action="rateAnswer"]')).toBeNull()
    older.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
    await settle(4)
    await press(named(older, 'This was wrong'))
    await write(older.querySelector<HTMLInputElement>('input[name="why"]'), 'The 07:05 is at risk, too')
    await press(named(older, 'Say it'))
    expect(text(older)).toContain('You said what was wrong: The 07:05 is at risk, too')
  })

  test('what the Handbook got wrong is kept as a question of its test, once', async () => {
    const here = await open('/chat/T-2')
    const { root, router } = here
    await press(named(pane(root, 'main'), 'Ask it yourself'))
    await pass(here, 30)
    await press(named(root, 'This was wrong'))
    await write(root.querySelector<HTMLInputElement>('input[name="why"]'), 'Loose ones are in another section')
    await press(named(root, 'Say it'))
    await press(named(root, 'Keep as a test case'))
    const dialog = root.ownerDocument.querySelector<HTMLElement>('dialog[open]')!
    expect(dialog.querySelector<HTMLInputElement>('input[name="title"]')!.value).toBe('How many lithium batteries may stand on the car deck?')
    await press(named(dialog, 'Keep the case'))
    expect(text(dialog)).toContain('Choose where the right answer stands.')
    const right = dialog.querySelector<HTMLInputElement>('input[name="right"]')!
    await write(right, 'never taken')
    right.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle(8)
    await press(named(dialog, 'Keep the case'))
    const kept = named(said(root).at(-1)!, 'Kept as case 86')
    expect(named(root, 'Keep as a test case')).toBeUndefined()
    await press(kept)
    expect(router.currentRoute.value.fullPath).toContain('/tests/handbook-questions?case=86')
    // The version that gave the answer gets it wrong in the next test.
    await press(named(root, 'Test version 5, €0.22'))
    await pass(here, 1)
    expect(text(root)).not.toContain('agents.test')
    await pass(here, 60)
    expect(text(root)).toContain('Version 5 gets 81 of 86 right.')
  })

  test('deleting takes it off the list, and can be taken back', async () => {
    const { root } = await open('/chat/T-1')
    const rows = () => all(pane(root, 'list'), 'li a').map(text)
    expect(rows()).toHaveLength(3)
    await press(named(pane(root, 'main'), 'Conversation'))
    await press(all(document, '[role="menuitem"]').find((each) => text(each) === 'Delete'))
    expect(rows()).toHaveLength(2)
    await press(all(document, '.ui-toast button').find((each) => text(each) === 'Undo'))
    expect(rows()).toHaveLength(3)
  })
})

test('asked beside a request, the conversation goes on in the chat', async () => {
  const here = await open('/?item=A-322')
  const { root, router } = here
  await press(named(root.querySelector('[data-pane="main"]')!, 'Ask about it'))
  await press(named(root, 'Why is 58213 on the list?'))
  await pass(here, 20)
  const box = root.querySelector('[aria-label="Ask Refund clerk"]')!
  expect(text(box)).toContain('So there is nothing to pay.')
  // The request waits where it was.
  expect(text(root.querySelector('.ui-pane-foot button'))).toBe('Decide on 58213 first')
  await press(named(box, 'Open in Chat'))
  expect(router.currentRoute.value.params['id']).toBe('T-4')
  expect(text(said(root).at(-1))).toContain('So there is nothing to pay.')
  // It was read on the Desk.
  expect(text(pane(root, 'main'))).not.toContain('new message')
})

test('what stands open beside the list is not marked as unread there', async () => {
  const here = await open('/chat/T-1')
  const { root } = here
  const marked = (): string[] => all(pane(root, 'list'), '[data-unread="true"]').map((row) => row.dataset['row']!)
  expect(marked()).toEqual(['T-3'])
  await press(named(pane(root, 'main'), 'What did we do on 18 Nov?'))
  await pass(here, 60)
  // The Handbook has answered Hanne meanwhile. The answer in front of one is not news.
  expect(marked()).toEqual(['T-2', 'T-3'])
})

test('a conversation is found by what was said in it, and the row shows where', async () => {
  const { root, router } = await open('/chat/T-1')
  await write(pane(root, 'list').querySelector<HTMLInputElement>('input[name="find"]'), 'calling Nordkai')
  expect(all(pane(root, 'list'), 'li a').map(text)).toEqual(['Unread, Fuel price since August15:26... Maren, I am calling Nordkai about the invoice that waits on the Desk.'])
  // It opens there, and the document stays beside it.
  await press(pane(root, 'list').querySelector('li a'))
  expect(router.currentRoute.value.query).toEqual({ find: 'calling Nordkai', open: 'D-2', at: 'M-3' })
  expect(all(pane(root, 'main'), '[aria-current="true"][data-message]').map((each) => each.dataset['message'])).toEqual(['M-3'])
  expect(all(pane(root, 'list'), 'li a')).toHaveLength(1)
  // One that is begun is not looked for among those that were found.
  await press(named(pane(root, 'list'), 'New'))
  expect(router.currentRoute.value.query).toEqual({})
  expect(all(pane(root, 'list'), 'li a')).toHaveLength(3)
})
test('a link to a search of the conversations opens it', async () => {
  const { root } = await open('/chat/T-1?find=batteries')
  expect(pane(root, 'list').querySelector<HTMLInputElement>('input[name="find"]')!.value).toBe('batteries')
  expect(all(pane(root, 'list'), '[data-row^="T-"]').map((each) => each.dataset['row'])).toEqual(['T-2'])
})
test('Escape closes what is open beside a conversation, as on the Fleet, also when the page was opened by its address', async () => {
  const { root, router } = await open('/chat/T-1?open=D-1')
  expect(document.activeElement).toBe(document.body)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle(8)
  expect(router.currentRoute.value.fullPath).toBe('/chat/T-1')
  expect(root.querySelector('[data-pane="side"]')).toBeNull()
})
test('a source that was opened keeps its tab while a document is read beside the same conversation', async () => {
  const { root, router } = await open('/chat/T-1?open=manual&at=M-5.2')
  const tabs = (): string[] => all(pane(root, 'side'), '[role="tab"], .tabs a').map(text)
  const both = tabs()
  expect(both).toEqual(['Saturday, 21 Nov: sailings at risk', 'Operations manual'])
  await press(named(pane(root, 'side'), both[0]!))
  expect(router.currentRoute.value.query).toEqual({ open: 'D-1' })
  expect(tabs()).toEqual(both)
  await press(named(pane(root, 'side'), both[1]!))
  expect(router.currentRoute.value.query).toEqual({ open: 'manual', at: 'M-5.2' })
})

/** jsdom lays nothing out: how much room the panes have is said here. */
const onPhone = (use: () => Promise<void>): Promise<void> => inRoom(390, use)
async function inRoom(width: number, use: () => Promise<void>): Promise<void> {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
  try { await use() } finally { Object.defineProperty(Element.prototype, 'clientWidth', own) }
}
test('on a phone a wish that changes nothing is answered where it was typed', () => onPhone(async () => {
  const here = await open('/chat/T-1?open=D-1')
  const { root } = here
  expect(root.querySelector('.answered')).toBeNull()
  await write(field(root, 'wish'), 'Paint it blue')
  await send(field(root, 'wish'))
  await pass(here, 20)
  expect(text(root.querySelector('.answered[role="status"]'))).toStartWith('I left the table as it is. I can add the guests')
  await write(field(root, 'wish'), 'Add the ship')
  await send(field(root, 'wish'))
  await pass(here, 20)
  expect(root.querySelector('.answered')).toBeNull()
}))

test('on a phone a document says what the agent does to another one, and leads there when it is ready', () => onPhone(async () => {
  const here = await open('/chat/T-1')
  const { root, router } = here
  await write(field(root), 'Write to the guests')
  await send(field(root))
  await pass(here, 20)
  expect(text(said(root).at(-1))).toContain('not submitted yet')
  await router.push('/chat/T-1?open=D-3')
  await settle(8)
  await write(field(root, 'wish'), 'Make it shorter')
  await send(field(root, 'wish'))
  await router.push('/chat/T-1?open=D-1')
  await settle(8)
  expect(text(root.querySelector('.answered[role="status"]'))).toBe('It is working on "Notice to guests" now.')
  await pass(here, 20)
  expect(text(root.querySelector('.answered[role="status"]'))).toBe('Version 2 of "Notice to guests" is ready. Open it')
}))

test('on a phone one of the three stands there at a time, and it heads the page', () => onPhone(async () => {
  for (const [path, title] of [['/chat', 'Chat'], ['/chat/T-1', 'Storm on Saturday'], ['/chat/T-1?open=D-1', 'Saturday, 21 Nov: sailings at risk'], ['/chat/T-1?open=manual&at=M-5.2', 'Operations manual']]) {
    const { root } = await open(path)
    expect(all(root, 'h1').filter((each) => each.closest('[inert]') === null).map(text)).toEqual([title!])
  }
}))

test('where the list lies over the conversation it goes when one was chosen, and closing it leaves the document open', () => inRoom(1024, async () => {
  const { root, router } = await open('/chat/T-1?open=D-1')
  const place = (): string | undefined => pane(root, 'list').dataset['place']
  await press(named(root, 'Show Conversations'))
  expect(place()).toBe('over')
  await press(named(pane(root, 'list'), 'Close'))
  expect([place(), router.currentRoute.value.query['open']]).toEqual(['away', 'D-1'])
  await press(named(root, 'Show Conversations'))
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle(8)
  expect([place(), router.currentRoute.value.query['open']]).toEqual(['away', 'D-1'])
  // Somebody goes on in the document: only the list goes.
  await press(named(root, 'Show Conversations'))
  pane(root, 'side').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  await settle(8)
  expect([place(), router.currentRoute.value.query['open']]).toEqual(['away', 'D-1'])
  await press(named(root, 'Show Conversations'))
  await press(pane(root, 'list').querySelector('[data-row="T-3"] a, a[data-row="T-3"]'))
  expect([place(), router.currentRoute.value.path, router.currentRoute.value.query['open']]).toEqual(['away', '/chat/T-3', 'D-2'])
  // The X of the document is about the document.
  await press(named(pane(root, 'side'), 'Close'))
  expect(router.currentRoute.value.query['open']).toBeUndefined()
}))

describe('the states of the chat', () => {
  test('on its way: the frame stands, nothing can be mistaken for an answer', async () => {
    const { root } = await open('/chat/T-1', 'loading')
    expect(said(root)).toHaveLength(0)
    expect(text(pane(root, 'main').querySelector('h1'))).toBe('Storm on Saturday')
  })
  test('could not be read: said once, with the way to try it again', async () => {
    const { root } = await open('/chat/T-1', 'error')
    expect(all(root, '[role="alert"]').map(text).filter((each) => each !== '')).toEqual(['The conversation could not be readRetry'])
    expect(field(root)).toBeNull()
    // An empty column would say that there are no conversations.
    expect(text(pane(root, 'list'))).toBe('ChatNewThe conversations could not be read')
    // Beside a new one nothing else says so.
    expect(text(pane((await open('/chat/new', 'error')).root, 'list'))).toContain('The conversations could not be read')
  })
  test('while it is tried again nothing comes that would have to go when it fails once more', async () => {
    const { root, context } = await open('/chat/T-1?open=D-1', 'error')
    const frame = (): unknown[] => [pane(root, 'side'), field(root), pane(root, 'list').querySelector('[name="find"]')]
    expect(frame()).toEqual([null, null, null])
    await press(named(pane(root, 'main'), 'Retry'))
    expect(frame()).toEqual([null, null, null])
    ;(context.show as Ref<Showing>).value = 'normal'
    await new Promise((resolve) => setTimeout(resolve, 750))
    await settle(8)
    expect(frame()).not.toContain(null)
  })
  test('nobody works here yet; a conversation that is not there', async () => {
    expect(text((await open('/chat', 'empty')).root.querySelector('main'))).toContain('Nobody to ask yet')
    expect(text((await open('/chat/T-99')).root.querySelector('main'))).toContain('This conversation is not there')
  })
  test('refused: the words stay in the field, with the reason', async () => {
    const { root } = await open('/chat/T-1', 'refuse')
    await write(field(root), 'What about the crew?')
    await send(field(root))
    expect(field(root)!.value).toBe('What about the crew?')
    expect(all(pane(root, 'main'), '[role="alert"]').map(text).join(' ')).not.toBe('')
  })
})
