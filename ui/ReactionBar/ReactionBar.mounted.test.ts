import { expect, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import ReactionBar from './ReactionBar.vue'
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
  expect(marks(view).map((mark) => [mark.getAttribute('aria-label'), mark.getAttribute('aria-pressed')])).toEqual([['Agree: Leyla, Bo, and you', 'true'], ['with sugar: Bo', 'false']])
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

test('a closed conversation has nothing to press', async () => {
  const { view } = await mountBar([{ mark: 'thanks', names: ['Bo'] }], { readonly: true })
  expect(view.root.querySelector('button')).toBeNull()
  expect(marks(view)[0]!.getAttribute('role')).toBe('img')
})

test('taking back a mark that nobody shares leaves the focus in the bar', async () => {
  const { view, reactions } = await mountBar([{ mark: 'agree', names: [], mine: true }, { mark: 'done', names: ['Bo'] }], { onToggle: (mark: string) => { reactions.value = reactions.value.filter((one) => one.mark !== mark) } })
  marks(view)[0]!.focus()
  marks(view)[0]!.click()
  await settle()
  expect(document.activeElement).toBe(marks(view)[0]!)
  expect(marks(view)[0]!.getAttribute('aria-label')).toBe('Done: Bo')
})

test('who it was also stands in the panel, for a finger', async () => {
  const { view } = await mountBar([{ mark: 'agree', names: ['Leyla'], mine: true }, { mark: 'at last', names: ['Bo'] }])
  expect([...view.root.querySelectorAll('.ui-reactions__who > li')].map((line) => line.textContent)).toEqual(['Agree: Leyla and you', 'at last: Bo'])
})
