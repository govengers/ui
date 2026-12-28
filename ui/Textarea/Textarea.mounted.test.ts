// Textarea, mounted: the root is the native element with everything the page gave it.
import { expect, test } from 'bun:test'
import { h, type Component } from 'vue'
import { key, mount } from '../../scripts/test/mount'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Textarea from './Textarea.vue'

test('keeps what the page passes on: id, class, style, a native limit, an action', () => {
  const { root } = mount(Textarea as Component, () => ({ name: 'note', id: 'note', class: 'wide', style: 'flex: 1', maxlength: 40, 'data-action': 'note', 'aria-label': 'Note', rows: 2 }))
  const area = root.querySelector('textarea')!
  expect([area.id, area.classList.contains('wide'), area.style.flex.startsWith('1'), area.maxLength, area.dataset['action'], area.getAttribute('aria-label')]).toEqual(['note', true, true, 40, 'note', 'Note'])
  expect(area.style.getPropertyValue('--ui-textarea-rows')).toBe('2')
})

test('never grows to less than it starts with', () => {
  const { root } = mount(Textarea as Component, () => ({ rows: 20, 'aria-label': 'Report' }))
  expect(root.querySelector('textarea')!.style.getPropertyValue('--ui-textarea-max')).toBe('20')
})

test('in a Field it has the label, the error and the required', () => {
  const { root } = mount(Field as Component, () => ({ label: 'Reason', error: 'Write a sentence.', required: true }), { default: () => h(Textarea as Component, { name: 'reason' }) })
  const area = root.querySelector('textarea')!
  expect([area.labels![0]!.textContent, area.required, area.getAttribute('aria-invalid')]).toEqual(['Reason*', true, 'true'])
})

test('the key presses the button that sends the form: what holds that back holds the key back', () => {
  let sent: (string | undefined)[] = []
  const show = (button: Record<string, unknown>): HTMLTextAreaElement => {
    sent = []
    return mount({ render: () => h('form', { onSubmit: (event: SubmitEvent) => (event.preventDefault(), sent.push(event.submitter?.textContent ?? undefined)) }, [h(Textarea as Component, { name: 'reason' }), h(Button as Component, { type: 'submit', ...button }, () => 'Report')]) }).root.querySelector('textarea')!
  }
  key(show({}), 'Enter', { ctrlKey: true })
  expect(sent).toEqual(['Report'])
  key(show({}), 'Enter', { ctrlKey: true, repeat: true })
  expect(sent).toEqual([])
  for (const held of [{ disabled: true }, { loading: true }]) {
    key(show(held), 'Enter', { metaKey: true })
    expect(sent).toEqual([])
  }
})

test('Ctrl or Cmd with Enter sends the form once; not while a word is composed, nor when the page wants the key', () => {
  let sent = 0
  const wanted = (event: KeyboardEvent): void => void (event.altKey && event.preventDefault())
  const { root } = mount({ render: () => h('form', { onSubmit: (event: Event) => (event.preventDefault(), sent++) }, [h(Textarea as Component, { name: 'reason', onKeydown: wanted })]) })
  const area = root.querySelector('textarea')!
  expect(key(area, 'Enter').defaultPrevented).toBe(false)
  key(area, 'Enter', { ctrlKey: true, isComposing: true })
  key(area, 'Enter', { ctrlKey: true, altKey: true })
  expect(sent).toBe(0)
  key(area, 'Enter', { ctrlKey: true })
  key(area, 'Enter', { metaKey: true })
  expect(sent).toBe(2)
  expect(key(mount(Textarea as Component, () => ({ 'aria-label': 'Note' })).root.querySelector('textarea')!, 'Enter', { ctrlKey: true }).defaultPrevented).toBe(false)
})
