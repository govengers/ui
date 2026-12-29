import { expect, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import ReactionBar from './ReactionBar.vue'
import ReactionPicker from './ReactionPicker.vue'
import type { Reaction } from './reactions'

const marks = (view: Mounted) => [...view.root.querySelectorAll<HTMLElement>('.ui-reactions__mark')]

async function mountBar(first: readonly Reaction[], more: Record<string, unknown> = {}) {
  const reactions = shallowRef(first)
  const toggled: string[] = []
  const view = mount(ReactionBar as Component, () => ({ reactions: reactions.value, onToggle: (mark: string) => toggled.push(mark), ...more }))
  await settle()
  return { view, reactions, toggled }
}

test('each mark says its word and the names, with the reader last, and is pressed when it is theirs', async () => {
  const { view, toggled } = await mountBar([{ mark: 'agree', names: ['Leyla', 'Bo'], mine: true }, { mark: 'with sugar', names: ['Bo'] }, { mark: 'no', names: [] }])
  expect(marks(view).map((mark) => [mark.getAttribute('aria-label'), mark.getAttribute('aria-pressed')])).toEqual([['Agree, 3: Leyla, Bo, and you', 'true'], ['with sugar, 1: Bo', 'false']])
  marks(view)[0]!.click()
  expect(toggled).toEqual(['agree'])
})

test('only the reader\'s own mark moves when it arrives', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: ['Leyla'] }, { mark: 'done', names: ['Leyla'] }])
  reactions.value = [{ mark: 'agree', names: ['Leyla', 'Bo'] }, { mark: 'done', names: ['Leyla'] }]
  await settle()
  expect(marks(view).map((mark) => mark.dataset['landed'])).toEqual([undefined, undefined])
  marks(view)[0]!.click()
  reactions.value = [{ mark: 'agree', names: ['Leyla', 'Bo'], mine: true }, { mark: 'done', names: ['Leyla'] }]
  await settle()
  expect(marks(view).map((mark) => mark.dataset['landed'])).toEqual(['true', undefined])
})

test('the marks on offer are one stop of the Tab key; the arrows go along and by rows of two', async () => {
  const { view, toggled } = await mountBar([{ mark: 'onIt', names: [], mine: true }])
  const offered = [...view.root.querySelectorAll<HTMLButtonElement>('.ui-reaction-picker__mark')]
  expect(offered.map((mark) => mark.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1])
  expect(offered[1]!.getAttribute('aria-pressed')).toBe('true')
  expect(offered[1]!.textContent).toBe('On it') // the word stands there, a finger gets no tooltip
  // jsdom draws no closed popover, and what is not drawn takes no focus.
  view.root.querySelector('[popover]')!.removeAttribute('popover')
  offered[0]!.focus()
  key(offered[0]!, 'ArrowRight')
  expect(offered.indexOf(document.activeElement as HTMLButtonElement)).toBe(1)
  key(offered[1]!, 'ArrowDown')
  expect(offered.indexOf(document.activeElement as HTMLButtonElement)).toBe(3)
  key(offered[3]!, 'End')
  key(offered[7]!, 'ArrowDown') // there is no fifth row
  expect(offered.indexOf(document.activeElement as HTMLButtonElement)).toBe(7)
  offered[5]!.click()
  expect(toggled).toEqual(['question'])
})

test('a letter on a mark on offer begins a word, and is no shortcut of the page', async () => {
  const { view } = await mountBar([{ mark: 'agree', names: ['Bo'] }])
  view.root.querySelector('[popover]')!.removeAttribute('popover')
  const mark = view.root.querySelector<HTMLButtonElement>('.ui-reaction-picker__mark')!
  let heard = 0
  view.root.addEventListener('keydown', () => { heard += 1 })
  mark.focus()
  mark.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
  expect([document.activeElement, heard]).toEqual([mark, 1])
  key(mark, 'u')
  expect([document.activeElement, heard]).toEqual([view.root.querySelector('form input'), 1])
})

test('a word goes out trimmed, an empty one not at all', async () => {
  const { view, toggled } = await mountBar([{ mark: 'agree', names: ['Bo'] }])
  const form = view.root.querySelector('form')!
  const input = form.querySelector('input')!
  const send = () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  expect(input.maxLength).toBe(16)
  send()
  input.value = '  at last '
  input.dispatchEvent(new Event('input'))
  await settle()
  send()
  expect(toggled).toEqual(['at last'])
})

test('a closed conversation has nothing to set: one button says who they were, on a finger\'s press, too', async () => {
  const { view, toggled } = await mountBar([{ mark: 'thanks', names: ['Bo'] }, { mark: 'agree', names: ['Leyla'], mine: true }], { readonly: true })
  const buttons = [...view.root.querySelectorAll('button')]
  expect(buttons.map((one) => one.getAttribute('aria-label'))).toEqual(['Reactions: Thanks 1, Agree 2'])
  expect(marks(view)).toHaveLength(0)
  buttons[0]!.click()
  await settle()
  expect(buttons[0]!.getAttribute('aria-expanded')).toBe('true')
  expect([...view.root.querySelectorAll('.ui-reactions__who > li')].map((line) => line.textContent)).toEqual(['Thanks: Bo', 'Agree: Leyla and you'])
  expect(toggled).toEqual([])
})

test('a hundred names are not one hint: the first and how many more, all of them in the panel', async () => {
  const names = Array.from({ length: 100 }, (_, nth) => `Name ${nth + 1}`)
  const { view } = await mountBar([{ mark: 'agree', names, mine: true }])
  expect(marks(view)[0]!.getAttribute('aria-label')).toBe('Agree, 101: Name 1, Name 2, Name 3, Name 4, Name 5, Name 6, you and 94 more')
  expect(view.root.querySelector('.ui-reactions__who')!.textContent).toContain('Name 100')
  expect(view.root.querySelector<HTMLElement>('.ui-reactions__who')!.dataset['long']).toBe('true')
})

async function write(view: Mounted, word: string): Promise<void> {
  const input = view.root.querySelector<HTMLInputElement>('input[name="reactionWord"]')!
  input.value = word
  input.dispatchEvent(new Event('input'))
  await settle()
  input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

test('the word of a mark is that mark, a word somebody wrote is theirs, and writing what is set already takes nothing back', async () => {
  const { view, toggled } = await mountBar([{ mark: 'agree', names: ['Bo'], mine: true }, { mark: 'moved mine', names: ['Tomasz'] }])
  await write(view, 'AGREE')
  await write(view, 'agree')
  expect(toggled).toEqual([])
  await write(view, 'thanks')
  await write(view, 'Moved mine')
  await write(view, 'at last')
  expect(toggled).toEqual(['thanks', 'moved mine', 'at last'])
})

test('a word that goes out does not send the form the bar stands in', async () => {
  const { view, toggled } = await mountBar([{ mark: 'agree', names: ['Bo'] }])
  let sent = 0
  view.root.addEventListener('submit', () => sent++)
  await write(view, 'mine')
  expect([toggled, sent]).toEqual([['mine'], 0])
})

test('taking back a mark that nobody shares leaves the focus in the bar', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: [], mine: true }, { mark: 'done', names: ['Bo'] }], { onToggle: (mark: string) => { reactions.value = reactions.value.filter((one) => one.mark !== mark) } })
  marks(view)[0]!.focus()
  marks(view)[0]!.click()
  await settle()
  expect(document.activeElement).toBe(marks(view)[0]!)
  expect(marks(view)[0]!.getAttribute('aria-label')).toBe('Done, 1: Bo')
})

test('who it was also stands in the panel, for a finger', async () => {
  const { view } = await mountBar([{ mark: 'agree', names: ['Leyla'], mine: true }, { mark: 'at last', names: ['Bo'] }])
  expect([...view.root.querySelectorAll('.ui-reactions__who > li')].map((line) => line.textContent)).toEqual(['Agree: Leyla and you', 'at last: Bo'])
})

test('a mark that was chosen is that mark, also when another one has its value for a word', async () => {
  const marksOnOffer = [{ value: 'ok', label: 'Approved' }, { value: 'approved', label: 'Ready to ship' }]
  const { view, toggled } = await mountBar([{ mark: 'ok', names: ['Bo'] }], { marks: marksOnOffer })
  view.root.querySelectorAll<HTMLButtonElement>('.ui-reaction-picker__mark')[1]!.click()
  expect(toggled).toEqual(['approved'])
})

test('a word that is being written stays when the last reaction goes, and the bar with it', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: ['Bo'] }])
  const input = view.root.querySelector<HTMLInputElement>('input[name="reactionWord"]')!
  input.value = 'almost'
  input.dispatchEvent(new Event('input'))
  await settle()
  reactions.value = []
  await settle()
  expect(view.root.querySelector('input[name="reactionWord"]')).toBe(input)
  input.value = ''
  input.dispatchEvent(new Event('input'))
  await settle()
  expect(view.root.querySelector('.ui-reactions')).toBeNull()
})

test('a word that is refused is in the field again, one the reader takes back is not', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: ['Bo'] }], { onToggle: (mark: string) => { const has = reactions.value.some((one) => one.mark === mark); reactions.value = has ? reactions.value.filter((one) => one.mark !== mark) : [...reactions.value, { mark, names: [], mine: true }] } })
  const field = () => view.root.querySelector<HTMLInputElement>('input[name="reactionWord"]')!
  await write(view, 'at last')
  await settle()
  expect([marks(view).length, field().value]).toEqual([2, ''])
  marks(view)[1]!.click()
  await settle()
  expect([marks(view).length, field().value]).toEqual([1, ''])
  await write(view, 'at last')
  await settle()
  reactions.value = reactions.value.slice(0, 1) // the server said no
  await settle()
  expect(field().value).toBe('at last')
})

test('two words on their way: the first one that is refused is not forgotten for the second', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: ['Bo'] }], { onToggle: (mark: string) => { reactions.value = [...reactions.value, { mark, names: [], mine: true }] } })
  const field = () => view.root.querySelector<HTMLInputElement>('input[name="reactionWord"]')!
  await write(view, 'at last')
  await write(view, 'before noon')
  await settle()
  reactions.value = reactions.value.filter((one) => one.mark !== 'at last')
  await settle()
  expect(field().value).toBe('at last')
})

test('a mark somebody else takes back hands the focus to the one in its place', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: ['Bo'] }, { mark: 'done', names: ['Bo'] }, { mark: 'no', names: ['Bo'] }])
  marks(view)[1]!.focus()
  reactions.value = [reactions.value[0]!, reactions.value[2]!]
  await settle()
  expect(document.activeElement).toBe(marks(view)[1]!)
})

test('when the marks on offer become fewer one of them is a stop of the Tab key, and has the focus', async () => {
  const offer = shallowRef(['Monday', 'Tuesday', 'After the holidays'].map((label) => ({ value: label, label })))
  const view = mount(ReactionPicker as Component, () => ({ marks: offer.value, words: false }))
  await settle()
  view.root.querySelector('[popover]')!.removeAttribute('popover')
  const offered = () => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-reaction-picker__mark')]
  offered()[0]!.focus()
  key(offered()[0]!, 'End')
  offer.value = offer.value.slice(0, 2)
  await settle()
  expect(offered().map((mark) => mark.tabIndex)).toEqual([-1, 0])
  expect(document.activeElement).toBe(offered()[1]!)
})
