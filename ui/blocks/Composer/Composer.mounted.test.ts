// Composer mounted (D69): what leaves it, when, and what stays in it when something goes wrong.
import { afterEach, expect, spyOn, test } from 'bun:test'
import { h, ref, shallowRef, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import { TestResizeObserver } from '../../../scripts/test/resize'
import Composer from './Composer.vue'
import type { ComposerChip, ComposerMessage, ComposerTrigger } from './composer'
import { switchGuard } from './sending'

usePopovers()
afterEach(() => sessionStorage.clear())

interface Call { message: ComposerMessage; accept: () => void; refuse: (reason: unknown) => void }

/** Every call stays open until the test answers it. */
async function mountComposer(more: Record<string, unknown> = {}, first = '') {
  const calls: Call[] = []
  const text = ref(first)
  const chips = shallowRef<readonly ComposerChip[]>([])
  const props = shallowRef(more)
  const heard: string[] = []
  const send = (message: ComposerMessage) => new Promise<void>((accept, refuse) => void calls.push({ message, accept, refuse }))
  const view = mount(Composer as Component, () => ({
    label: 'Message', send, modelValue: text.value, 'onUpdate:modelValue': (next: string) => { text.value = next },
    chips: chips.value, 'onUpdate:chips': (next: readonly ComposerChip[]) => { chips.value = next },
    onCancel: () => heard.push('cancel'), onLast: () => heard.push('last'), onFiles: (files: File[]) => heard.push(...files.map((file) => file.name)), ...props.value,
  }))
  await settle()
  const change = async (next: Record<string, unknown>) => { props.value = { ...props.value, ...next }; await settle() }
  return { view, calls, text, chips, change, heard, field: field(view), sent: () => calls.map((call) => call.message.text) }
}
const field = (view: Mounted) => view.root.querySelector('textarea')!
const button = (view: Mounted) => view.root.querySelector<HTMLButtonElement>('[data-composer-send]')!
const named = (view: Mounted, name: string) => [...view.root.querySelectorAll<HTMLButtonElement>('button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent?.trim()) === name)
const failure = (view: Mounted) => view.root.querySelector('[role="alert"]')?.textContent
/** The messages that did not go out, one row each. */
const rows = (view: Mounted) => [...view.root.querySelectorAll('.ui-composer__waiting p')].map((row) => row.textContent?.replace(/^.*?: /, '').trim())
async function type(element: HTMLTextAreaElement, text: string): Promise<void> {
  element.focus()
  element.value = text
  element.setSelectionRange(text.length, text.length)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
}

test('Enter sends, Shift+Enter does not, and the Enter that ends a composition does not', async () => {
  const { calls, field } = await mountComposer()
  await type(field, 'おはよう')
  key(field, 'Enter', { shiftKey: true })
  key(field, 'Enter', { isComposing: true })
  key(field, 'Enter', { keyCode: 229 } as KeyboardEventInit) // Safari: after the end of the composition
  expect(calls).toHaveLength(0)
  expect(key(field, 'Enter').defaultPrevented).toBe(true)
  expect(calls).toHaveLength(1)
})

test('a question that waited goes out once, also when its answer leads to another page', async () => {
  let sent = 0
  const view: { it?: Mounted } = {}
  const { change, field, view: own } = await mountComposer({ offline: true, draftKey: 'new', send: async () => { sent += 1; await settle(); view.it?.unmount() } })
  view.it = own
  await type(field, 'What about the crew?')
  key(field, 'Enter')
  await settle()
  await change({ offline: false })
  await settle(8)
  expect(sent).toBe(1)
})

test('a second Enter while the call is running sends nothing, and the text stays until the answer', async () => {
  const { view, calls, field, text } = await mountComposer()
  await type(field, 'Van 2 is back')
  key(field, 'Enter')
  key(field, 'Enter')
  await settle()
  button(view).click()
  expect(calls).toHaveLength(1)
  expect(text.value).toBe('Van 2 is back')
  expect(button(view).getAttribute('aria-busy')).toBe('true')
  calls[0]!.accept()
  await settle()
  expect(text.value).toBe('')
})

test('what is typed while the call runs is still there afterwards', async () => {
  const { calls, field, text } = await mountComposer()
  await type(field, 'First.')
  key(field, 'Enter')
  await type(field, 'First. And second')
  calls[0]!.accept()
  await settle()
  expect(text.value).toBe('And second')
})

test('a refusal keeps the text and says why, until something is typed', async () => {
  const { view, calls, field, text } = await mountComposer()
  await type(field, 'Who drives tomorrow?')
  key(field, 'Enter')
  calls[0]!.refuse(Object.assign(new Error('refused'), { fields: { text: 'Links are not allowed here.' } }))
  await settle()
  expect(text.value).toBe('Who drives tomorrow?')
  expect(failure(view)).toBe('Links are not allowed here.')
  expect(field.getAttribute('aria-describedby')).toBe(view.root.querySelector('[role="alert"]')!.id)
  await type(field, 'Who drives tomorrow, please?')
  await settle()
  expect(failure(view)).toBeUndefined()
})

test('a text that is too long is not sent and says by how much', async () => {
  const { view, calls, field } = await mountComposer({ limit: 10 })
  await type(field, 'twelve signs')
  key(field, 'Enter')
  await settle()
  expect(calls).toHaveLength(0)
  expect(failure(view)).toContain('2')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  // Said under the field before anybody presses Send, too, but not once more for every letter.
  await type(field, 'eleven sign')
  expect(failure(view)).toBeUndefined()
  expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe('1 character too many')
})

test('while somebody answers one button is Stop, it asks once, and the button that comes back swallows the second click', async () => {
  let stopped = 0
  const { view, calls, field, change } = await mountComposer({ answering: true, stopAction: 'cancelAnswer', action: 'send', stop: () => { stopped++; return Promise.resolve() } })
  expect(button(view).getAttribute('aria-label')).toBe('Stop')
  expect(button(view).dataset['action']).toBe('cancelAnswer')
  button(view).click()
  button(view).click()
  await settle()
  expect(stopped).toBe(1)
  await type(field, 'next')
  const clock = spyOn(performance, 'now')
  clock.mockReturnValue(5000)
  await change({ answering: false })
  expect(button(view).dataset['action']).toBe('send')
  button(view).click()
  expect(calls).toHaveLength(0)
  clock.mockReturnValue(5000 + switchGuard)
  button(view).click()
  expect(calls).toHaveLength(1)
  clock.mockRestore()
})

test('a message sent while somebody answers waits, and the next one goes out after the answer to the one before', async () => {
  const { view, calls, field, text, change, sent } = await mountComposer({ answering: true, stop: () => undefined })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  await type(field, 'By Friday.')
  key(field, 'Enter')
  await settle()
  expect(calls).toHaveLength(0)
  expect(text.value).toBe('')
  expect(view.root.querySelector('.ui-composer__waiting')?.textContent).toContain('And the hospital?')
  await change({ answering: false })
  expect(sent()).toEqual(['And the hospital?'])
  await change({ answering: true })
  calls[0]!.accept()
  await settle()
  expect(sent()).toEqual(['And the hospital?'])
  await change({ answering: false })
  expect(sent()).toEqual(['And the hospital?', 'By Friday.'])
  calls[1]!.accept()
  await settle()
  expect(view.root.querySelector('.ui-composer__waiting')).toBeNull()
})

test('after a failed answer the waiting message stays until it is sent by hand, and can go back into the field', async () => {
  const { view, calls, field, text, chips, change } = await mountComposer({ answering: true, stop: () => undefined })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  await change({ answering: false, hold: true })
  expect(calls).toHaveLength(0)
  expect(view.root.querySelector('.ui-composer__waiting')?.textContent).toContain('Not sent yet:')
  // What is being written changes places with it: neither is lost, nothing is mixed.
  chips.value = [{ id: 'a', label: 'Van 3.jpg' }]
  await type(field, 'Never mind.')
  named(view, 'Edit what waits')!.click()
  await settle()
  expect([text.value, chips.value.length, rows(view)]).toEqual(['And the hospital?', 0, ['Never mind.']])
  await type(field, '')
  named(view, 'Edit what waits')!.click()
  await settle()
  expect([text.value, chips.value[0]?.id, rows(view)]).toEqual(['Never mind.', 'a', []])
})

test('a file on its way holds the message back, and one that failed is left behind', async () => {
  const { calls, field, chips } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 0.5 }, { id: 'b', label: 'Film.mov', error: 'Larger than 20 MB.' }]
  await type(field, 'See the note')
  key(field, 'Enter')
  await settle()
  expect(calls).toHaveLength(0)
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 1 }, chips.value[1]!]
  await settle()
  expect(calls[0]!.message.chips.map((chip) => chip.id)).toEqual(['a'])
  calls[0]!.accept()
  await settle()
  expect(chips.value.map((chip) => chip.id)).toEqual(['b'])
})

test('Backspace in the empty field takes the last chip, Arrow up asks for the last message, Escape gives up an edit', async () => {
  const { field, chips, heard, change } = await mountComposer()
  chips.value = [{ id: 'a', label: 'a.pdf' }, { id: 'b', label: 'b.pdf' }]
  await settle()
  key(field, 'Backspace')
  expect(chips.value.map((chip) => chip.id)).toEqual(['a'])
  key(field, 'ArrowUp')
  key(field, 'Escape')
  expect(heard).toEqual(['last'])
  await change({ editing: true })
  key(field, 'Escape')
  expect(heard).toEqual(['last', 'cancel'])
})

test('a draft belongs to its conversation and is still there after the panel was closed', async () => {
  const first = await mountComposer({ draftKey: 'orders' })
  await type(first.field, 'half a sentence')
  await first.change({ draftKey: 'vans' })
  expect(first.text.value).toBe('')
  await type(first.field, 'another')
  await settle()
  first.view.unmount()
  const second = await mountComposer({ draftKey: 'orders' })
  expect(second.text.value).toBe('half a sentence')
  key(second.field, 'Enter')
  second.calls[0]!.accept()
  await settle()
  second.view.unmount()
  expect((await mountComposer({ draftKey: 'orders' })).text.value).toBe('')
})

test('a sign opens its list: the arrows choose, Enter writes, and only the newest question is answered', async () => {
  const waiting: ((labels: string[]) => void)[] = []
  const slow: ComposerTrigger = { sign: '@', label: 'People', options: () => new Promise((resolve) => waiting.push((labels) => resolve(labels.map((label) => ({ value: label, label }))))) }
  const { view, calls, field, text } = await mountComposer({ triggers: [slow] })
  await type(field, 'Ask @l')
  await type(field, 'Ask @le')
  waiting[1]!(['Leyla Sandkamp', 'Lena Ortiz'])
  await settle()
  waiting[0]!(['Too late'])
  await settle()
  const options = () => [...view.root.querySelectorAll('[role="option"]')]
  expect(options().map((option) => option.textContent)).toEqual(['Leyla Sandkamp', 'Lena Ortiz'])
  key(field, 'ArrowDown')
  await settle()
  expect(field.getAttribute('aria-activedescendant')).toBe(options()[1]!.id)
  key(field, 'Enter')
  await settle()
  expect(text.value).toBe('Ask @Lena Ortiz ')
  expect(calls).toHaveLength(0)
  expect(options()).toHaveLength(0)
})

test('Escape closes the list and it stays closed for this sign; a command does something and leaves nothing behind', async () => {
  let ran = 0
  const triggers: ComposerTrigger[] = [{ sign: '/', label: 'Commands', first: true, icon: 'command', options: [{ value: 'new', label: 'New conversation', run: () => { ran++ } }] }]
  const { view, field, text } = await mountComposer({ triggers })
  await type(field, '/n')
  await settle()
  key(field, 'Escape')
  await type(field, '/ne')
  await settle()
  expect(view.root.querySelector('[role="listbox"]')).toBeNull()
  await type(field, 'later')
  await settle()
  named(view, 'Commands')!.click()
  await settle()
  expect(text.value).toBe('/later')
  view.root.querySelector<HTMLElement>('[role="option"]')!.click()
  await settle()
  expect(ran).toBe(1)
  expect(text.value).toBe('later')
})

test('files are pasted, but not the picture a spreadsheet brings beside its text', async () => {
  const { field, heard } = await mountComposer({ attach: true })
  field.focus()
  const paste = (types: string[]) => field.dispatchEvent(Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { types, files: [new File(['x'], 'photo.png')] } }))
  expect(paste(['text/plain', 'Files'])).toBe(true)
  expect(paste(['Files'])).toBe(false)
  expect(heard).toEqual(['photo.png'])
})

test('a file let go beside the box does not take the page away, and one on it goes along', async () => {
  const { field, heard } = await mountComposer({ attach: true })
  const file = new File(['x'], 'photo.png', { type: 'image/png' })
  const drop = (target: Element) => {
    const event = Object.assign(new Event('drop', { bubbles: true, cancelable: true }), { dataTransfer: { types: ['Files'], items: [{ kind: 'file', type: file.type, getAsFile: () => file }] } })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(drop(document.body)).toBe(true)
  await settle(1)
  expect(heard).toEqual([])
  expect(drop(field)).toBe(true)
  await settle(1)
  expect(heard).toEqual(['photo.png'])
  expect(document.activeElement).toBe(field)
})

test('what waits in one conversation never goes out in another, and is there again where it was written', async () => {
  const { view, calls, field, text, chips, change } = await mountComposer({ draftKey: 'orders', answering: true })
  chips.value = [{ id: 'a', label: 'Delivery note.pdf' }]
  await type(field, 'For the orders only')
  key(field, 'Enter')
  await settle()
  await change({ draftKey: 'vans' })
  expect(view.root.querySelector('.ui-composer__waiting')).toBeNull()
  await change({ answering: false })
  expect([calls.length, text.value, chips.value.length]).toEqual([0, '', 0])
  await change({ draftKey: 'orders' })
  expect([text.value, rows(view)]).toEqual(['', ['For the orders only']])
  named(view, 'Send now')!.click()
  expect(calls[0]!.message.chips.map(({ id }) => id)).toEqual(['a'])
})

test('an answer that comes after another conversation was opened belongs to the one it was sent from', async () => {
  const { view, calls, field, text, change } = await mountComposer({ draftKey: 'orders' })
  await type(field, 'Sent on a slow line')
  key(field, 'Enter')
  await settle()
  await change({ draftKey: 'vans' })
  expect(button(view).getAttribute('aria-busy')).toBeNull()
  calls[0]!.accept()
  await settle()
  await change({ draftKey: 'orders' })
  expect(text.value).toBe('') // not a draft any more, so that nobody sends it twice

  await type(field, 'Refused on a slow line')
  key(field, 'Enter')
  await settle()
  await change({ draftKey: 'vans' })
  calls[1]!.refuse(Object.assign(new Error('refused'), { fields: { text: 'Links are not allowed here.' } }))
  await settle()
  expect(failure(view)).toBeUndefined()
  await change({ draftKey: 'orders' })
  expect([text.value, rows(view), failure(view)]).toEqual(['', ['Refused on a slow line'], 'Links are not allowed here.'])
})

test('a text that was sent as the panel closed is no draft when it opens again', async () => {
  const first = await mountComposer({ draftKey: 'orders' })
  await type(first.field, 'On its way')
  key(first.field, 'Enter')
  await settle()
  first.view.unmount()
  first.calls[0]!.accept()
  await settle()
  expect((await mountComposer({ draftKey: 'orders' })).text.value).toBe('')
})

test('a file that is refused after Send was pressed stops the message and is named; the next press leaves it out', async () => {
  const { view, calls, field, chips } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 0.5 }]
  await type(field, 'See the photo')
  key(field, 'Enter')
  await settle()
  chips.value = [{ id: 'a', label: 'Van 3.jpg', error: 'Larger than 20 MB.' }]
  await settle()
  expect(calls).toHaveLength(0)
  expect(failure(view)).toBe('Van 3.jpg did not go up. Send again to leave it out.')
  key(field, 'Enter')
  expect(calls[0]!.message).toEqual({ text: 'See the photo', chips: [] })
})

test('a refused file alone is no message', async () => {
  const { calls, field, chips } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Van 3.jpg', error: 'Larger than 20 MB.' }]
  await settle()
  key(field, 'Enter')
  expect(calls).toHaveLength(0)
})

test('without a connection a message waits, and goes out once when it is back', async () => {
  const { view, field, text, change, sent } = await mountComposer({ offline: true })
  await type(field, 'I am back at eleven')
  key(field, 'Enter')
  await settle()
  expect([text.value, sent().length]).toEqual(['', 0])
  expect(view.root.querySelector('.ui-composer__waiting')?.textContent).toContain('Waits for the connection:')
  expect(named(view, 'Send now')).toBeUndefined()
  await change({ offline: false })
  expect(sent()).toEqual(['I am back at eleven'])
})

test('a list that is still looked for when the message goes out does not open over the empty field', async () => {
  let found = (_: { value: string; label: string }[]): void => {}
  const { view, calls, field } = await mountComposer({ triggers: [{ sign: '#', label: 'Places', options: () => new Promise((resolve) => { found = resolve }) }] })
  await type(field, 'In #v')
  button(view).click()
  calls[0]!.accept()
  await settle()
  found([{ value: 'vans', label: 'vans' }])
  await settle()
  expect(view.root.querySelector('[role="listbox"]')).toBeNull()
})

test('where nobody can write it says why, with the way in beside it', () => {
  const view = mount(Composer as Component, () => ({ label: 'Message', send: () => undefined, closed: 'Join this channel to write in it.' }), { closed: () => h('button', { type: 'button' }, 'Join') })
  expect(view.root.querySelector('textarea')).toBeNull()
  expect(view.root.querySelector('.ui-composer__closed')?.textContent).toBe('Join this channel to write in it.Join')
})

test('what was attached or waits in one conversation stays there', async () => {
  const { view, calls, field, text, chips, change } = await mountComposer({ draftKey: 'orders', answering: true, stop: () => undefined })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  chips.value = [{ id: 'a', label: 'Delivery note.pdf' }]
  await settle()
  await change({ draftKey: 'vans', answering: false })
  expect([calls.length, text.value, chips.value.length]).toEqual([0, '', 0])
  expect(view.root.querySelector('.ui-composer__waiting')).toBeNull()
  await change({ draftKey: 'orders' })
  expect([text.value, rows(view), chips.value.map(({ id }) => id)]).toEqual(['', ['And the hospital?'], ['a']])
})

test('Send pressed while a file is on its way sends the words of the press, and what is typed on stays', async () => {
  const { calls, field, text, chips, sent } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 0.5 }]
  await type(field, 'See the note.')
  key(field, 'Enter')
  await type(field, 'See the note. And call')
  chips.value = [...chips.value, { id: 'b', label: 'Van.jpg', progress: 0.1 }]
  await settle()
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 1 }, chips.value[1]!]
  await settle()
  expect(sent()).toEqual(['See the note.'])
  expect(calls[0]!.message.chips.map(({ id }) => id)).toEqual(['a'])
  calls[0]!.accept()
  await settle()
  expect([text.value, chips.value.map(({ id }) => id)]).toEqual(['And call', ['b']])
})

test('other words than those of the press take it back while a file is on its way', async () => {
  const { calls, field, chips } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 0.5 }]
  await type(field, 'See the note.')
  key(field, 'Enter')
  await type(field, 'Wait')
  chips.value = [{ id: 'a', label: 'Delivery note.pdf', progress: 1 }]
  await settle()
  expect(calls).toHaveLength(0)
})

test('where nobody can write any more nothing goes out by itself', async () => {
  const { calls, field, change } = await mountComposer({ answering: true, stop: () => undefined })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  await change({ closed: 'Mira took over.' })
  await change({ answering: false })
  expect(calls).toHaveLength(0)
})

test('what waited and is on its way can be neither edited nor discarded, and carries what held when it was sent', async () => {
  const { view, calls, field, text, change } = await mountComposer({ answering: true, stop: () => undefined, stamp: 'plan' })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  await change({ answering: false, stamp: 'answer' })
  expect(calls[0]!.message.stamp).toBe('plan')
  for (const name of ['Edit what waits', 'Discard what waits']) {
    expect(named(view, name)!.disabled).toBe(true)
    named(view, name)!.click()
  }
  await settle()
  expect(text.value).toBe('')
  expect(view.root.querySelector('.ui-composer__waiting')).not.toBeNull()
})

test('Stop taken in one conversation is not on its way in another', async () => {
  const { view, change } = await mountComposer({ draftKey: 'orders', answering: true, stop: () => new Promise(() => undefined) })
  button(view).click()
  await settle()
  expect(button(view).getAttribute('aria-busy')).toBe('true')
  await change({ draftKey: 'vans' })
  expect(button(view).getAttribute('aria-busy')).not.toBe('true')
})

test('Enter while the list still answers the letters before neither chooses nor sends', async () => {
  const answers: ((options: { value: string; label: string }[]) => void)[] = []
  const people: ComposerTrigger = { sign: '@', label: 'People', options: () => new Promise((resolve) => void answers.push(resolve)) }
  const { calls, field, text } = await mountComposer({ triggers: [people] })
  await type(field, '@m')
  answers[0]!([{ value: 'mira', label: 'Mira Holt' }])
  await settle()
  await type(field, '@me')
  key(field, 'Enter')
  await settle()
  expect([calls.length, text.value]).toEqual([0, '@me'])
  answers[1]!([{ value: 'mehmet', label: 'Mehmet Kaya' }])
  await settle()
  key(field, 'Enter')
  await settle()
  expect(text.value).toBe('@Mehmet Kaya ')
})

test('where a message needs words a file alone is not sent', async () => {
  const { view, calls, field, chips } = await mountComposer({ requireText: true })
  chips.value = [{ id: 'a', label: 'Order 1042' }]
  await settle()
  key(field, 'Enter')
  expect(button(view).dataset['variant']).not.toBe('primary')
  expect(calls).toHaveLength(0)
})

test('another way to send leaves the field as Send does, and a refusal keeps the text', async () => {
  const taken: string[] = []
  let refuse = true
  const send = (message: ComposerMessage) => {
    if (refuse) return Promise.reject(new Error('The conversation is closed.'))
    taken.push(message.text)
    return Promise.resolve()
  }
  const { view, calls, field, text } = await mountComposer({ sendOptions: [{ label: 'Send and close', send }] })
  const item = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((one) => one.textContent?.includes('Send and close'))!
  named(view, 'More ways to send')!.click()
  await settle()
  expect(item().getAttribute('aria-disabled')).toBe('true')
  await type(field, 'All done.')
  item().click()
  await settle()
  expect(text.value).toBe('All done.')
  expect(failure(view)).toBeDefined()
  refuse = false
  item().click()
  await settle()
  expect([taken, text.value, calls.length]).toEqual([['All done.'], '', 0])
})

test('sending does not submit a form around it', async () => {
  let submitted = 0
  const view = mount({ render: () => h('div', { onSubmit: () => { submitted++ } }, h(Composer as Component, { label: 'Message', send: () => undefined, modelValue: 'Hello' })) })
  await settle()
  view.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  expect(submitted).toBe(0)
})

/** A server that finds when the test says so. */
function slowly(sign: string) {
  const found: ((labels: string[]) => void)[] = []
  const trigger: ComposerTrigger = { sign, label: 'People', options: () => new Promise((resolve) => found.push((labels) => resolve(labels.map((label) => ({ value: label, label }))))) }
  return { found, trigger }
}

test('Enter before anybody knows what fits waits: a list that comes is shown first, and where nothing fits the message goes out', async () => {
  const { found, trigger } = slowly('@')
  const { view, field, text, sent } = await mountComposer({ triggers: [trigger] })
  await type(field, 'Meet @me')
  expect(key(field, 'Enter').defaultPrevented).toBe(true)
  expect(sent()).toEqual([])
  found[0]!(['Meret Aalto'])
  await settle()
  expect([sent().length, view.root.querySelectorAll('[role="option"]').length]).toEqual([0, 1])
  key(field, 'Enter')
  await settle()
  expect([sent().length, text.value]).toEqual([0, 'Meet @Meret Aalto '])

  await type(field, 'Meet @ten')
  key(field, 'Enter')
  found.at(-1)!([])
  await settle()
  expect(sent()).toEqual(['Meet @ten'])
})

test('a server that is slow or gone sends nothing by itself: a second press does', async () => {
  const lost: (() => void)[] = []
  const trigger: ComposerTrigger = { sign: '@', label: 'People', options: () => new Promise((_, reject) => void lost.push(() => reject(new Error('gone')))) }
  const { field, sent } = await mountComposer({ triggers: [trigger] })
  await type(field, 'For you only @an')
  key(field, 'Enter')
  lost[0]!()
  await settle()
  expect(sent()).toEqual([])
  await type(field, 'For you only @ann')
  key(field, 'Enter')
  key(field, 'Enter', { repeat: true })
  expect(sent()).toEqual([])
  key(field, 'Enter')
  expect(sent()).toEqual(['For you only @ann'])
})

test('a list goes when the caret stands at another sign: it would write over what is between them', async () => {
  const { found, trigger } = slowly('@')
  const { view, field, text } = await mountComposer({ triggers: [trigger] }, '@a please call @b')
  field.focus()
  field.setSelectionRange(2, 2)
  field.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  found[0]!(['Amira Tolan'])
  await settle()
  expect(view.root.querySelector('[role="listbox"]')).not.toBeNull()
  field.setSelectionRange(17, 17)
  field.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
  expect([view.root.querySelector('[role="listbox"]'), text.value]).toEqual([null, '@a please call @b'])
})

test('a list that was open does nothing to the text of another conversation', async () => {
  let ran = 0
  sessionStorage.setItem('ui-draft:vans', 'Van 2 is due on Thursday')
  const triggers: ComposerTrigger[] = [{ sign: '/', label: 'Commands', first: true, options: [{ value: 'new', label: 'New conversation', run: () => { ran++ } }] }]
  const { view, field, text, change } = await mountComposer({ draftKey: 'orders', triggers })
  await type(field, '/n')
  await settle()
  expect(view.root.querySelector('[role="listbox"]')).not.toBeNull()
  await change({ draftKey: 'vans' })
  expect(view.root.querySelector('[role="listbox"]')).toBeNull()
  key(field, 'Enter')
  expect([ran, text.value]).toEqual([0, 'Van 2 is due on Thursday'])
})

test('one message leaves at a time, and Stop can be pressed while a file goes up', async () => {
  let stopped = 0
  const { view, calls, field, chips, change, sent } = await mountComposer({ answering: true, stop: () => { stopped++ } })
  await type(field, 'And the hospital?')
  key(field, 'Enter')
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 0.5 }]
  await type(field, 'See the photo')
  key(field, 'Enter')
  await settle()
  expect(button(view).disabled).toBe(false)
  button(view).click()
  expect(stopped).toBe(1)
  await change({ answering: false })
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 1 }]
  await settle()
  expect(sent()).toEqual(['And the hospital?'])
  calls[0]!.accept()
  await settle()
  expect(sent()).toEqual(['And the hospital?', 'See the photo'])
})

test('a file that is taken away after Send takes the press back', async () => {
  const { calls, field, text, chips } = await mountComposer()
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 0.5 }]
  await type(field, 'See the photo')
  key(field, 'Enter')
  await settle()
  chips.value = []
  await settle()
  expect([calls.length, text.value]).toEqual([0, 'See the photo'])
})

test('what was held after a failed answer goes out by hand only, also after a later answer', async () => {
  const { view, calls, field, change, sent } = await mountComposer({ answering: true, stop: () => undefined })
  await type(field, 'How late?')
  key(field, 'Enter')
  await change({ answering: false, hold: true })
  await type(field, 'Forget that')
  key(field, 'Enter')
  calls[0]!.accept()
  await change({ answering: true, hold: false })
  await change({ answering: false })
  expect(sent()).toEqual(['Forget that'])
  named(view, 'Send now')!.click()
  expect(sent()).toEqual(['Forget that', 'How late?'])
})

test('a message on its way is no draft of the conversation that was left, unless it is refused', async () => {
  const { view, calls, field, text, change, sent } = await mountComposer({ draftKey: 'orders', answering: true })
  await type(field, 'Going north')
  key(field, 'Enter')
  await change({ answering: false, hold: true })
  // Held, and another one is sent beside it.
  await type(field, 'Go')
  expect(sent()).toEqual([])
  key(field, 'Enter')
  await change({ draftKey: 'vans' })
  calls[0]!.accept()
  await settle()
  await change({ draftKey: 'orders' })
  expect([text.value, rows(view)]).toEqual(['', ['Going north']])

  // Sent, left, and back before the answer: it is not there to be sent twice.
  named(view, 'Send now')!.click()
  await settle()
  await change({ draftKey: 'vans' })
  await change({ draftKey: 'orders' })
  expect([text.value, rows(view), button(view).getAttribute('aria-busy')]).toEqual(['', [], 'true'])
  await type(field, 'And back')
  calls[1]!.refuse(Object.assign(new Error('refused'), { fields: { text: 'Links are not allowed here.' } }))
  await settle()
  expect([text.value, rows(view), failure(view)]).toEqual(['And back', ['Going north'], 'Links are not allowed here.'])
})

test('a message refused after its panel was closed comes back into the one that is open now, beside what was typed since', async () => {
  const first = await mountComposer({ draftKey: 'orders' })
  first.chips.value = [{ id: 'a', label: 'Van 3.jpg' }]
  await type(first.field, 'On its way')
  key(first.field, 'Enter')
  await settle()
  first.view.unmount()
  const second = await mountComposer({ draftKey: 'orders' })
  await type(second.field, 'And this')
  first.calls[0]!.refuse(new Error('refused'))
  await settle()
  expect([second.text.value, rows(second.view), failure(second.view) === undefined]).toEqual(['And this', ['On its way'], false])
  // Closed once more: both are there, each with its own.
  second.view.unmount()
  const third = await mountComposer({ draftKey: 'orders' })
  expect([third.text.value, rows(third.view)]).toEqual(['And this', ['On its way']])
  named(third.view, 'Send now')!.click()
  expect(third.calls[0]!.message.chips.map(({ id }) => id)).toEqual(['a'])
})

test('messages that wait keep apart when the panel closes', async () => {
  const first = await mountComposer({ draftKey: 'orders', answering: true })
  for (const text of ['One', 'Two']) {
    await type(first.field, text)
    key(first.field, 'Enter')
    await settle()
  }
  await type(first.field, 'Three')
  first.view.unmount()
  const { view, text, sent } = await mountComposer({ draftKey: 'orders' })
  expect([text.value, rows(view), sent()]).toEqual(['Three', ['One', 'Two'], []])
})

test('a press while a file goes up is one message: a second press adds nothing, a failed answer takes it back', async () => {
  const { field, text, chips, change, sent } = await mountComposer({ answering: true })
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 0.5 }]
  await type(field, 'See the photo')
  key(field, 'Enter')
  await type(field, 'See the photo and call')
  key(field, 'Enter')
  await settle()
  await change({ answering: false, hold: true })
  chips.value = [{ id: 'a', label: 'Van 3.jpg', progress: 1 }]
  await settle()
  expect([sent(), text.value]).toEqual([[], 'See the photo and call'])
  await change({ hold: false })
  chips.value = [{ id: 'b', label: 'Note.pdf', progress: 0.5 }]
  await type(field, 'See the note')
  key(field, 'Enter')
  await type(field, 'See the note and call')
  key(field, 'Enter')
  chips.value = [{ id: 'b', label: 'Note.pdf', progress: 1 }]
  await settle()
  expect(sent()).toEqual(['See the note'])
})

test('a file that is taken out of the same array takes the press back, too', async () => {
  const chips = ref<ComposerChip[]>([{ id: 'a', label: 'Van 3.jpg', progress: 0.5 }])
  const { calls, field } = await mountComposer({ chips: chips.value })
  await type(field, 'See the photo')
  key(field, 'Enter')
  chips.value.splice(0, 1)
  await settle()
  expect(calls).toHaveLength(0)
})

test('where the tools have no room the formats stand behind one button', async () => {
  const { view } = await mountComposer({ attach: true, formats: ['bold', 'code'] })
  const names = () => [...view.root.querySelectorAll('.ui-composer-tools > button, .ui-composer-tools > * > button')].map((one) => one.getAttribute('aria-label'))
  expect(names()).toEqual(['Attach a file', 'Bold', 'Code'])
  const row = view.root.querySelector<HTMLElement>('.ui-composer__tools')!
  Object.defineProperty(row, 'clientWidth', { value: 80, configurable: true })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { value: 32, configurable: true })
  TestResizeObserver.last!.report()
  await settle()
  Reflect.deleteProperty(HTMLElement.prototype, 'offsetWidth')
  expect(names()).toEqual(['Attach a file', 'Formatting'])
})
