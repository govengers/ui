// steady: the press meant for one action never runs the one that took its place.
import { expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '../scripts/test/mount'
import { unread, useSteady } from './steady'

const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('a press right after the change, a double click and a held key do nothing; a press that was meant does', async () => {
  const label = ref('Submit')
  const ran: string[] = []
  const view = mount(defineComponent(() => {
    const steady = useSteady(() => label.value)
    return () => h('div', steady, [h('button', { key: label.value, onClick: () => { ran.push(label.value); label.value = 'Mark as paid' } }, label.value)])
  }))
  const button = (): HTMLButtonElement => view.root.querySelector('button')!
  const click = (detail: number): boolean => button().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))

  await later(2) // Vue drops a click in the millisecond its listener was attached
  click(1)
  await nextTick()
  expect(button().textContent).toBe('Mark as paid')
  click(2)
  click(1)
  expect(ran).toEqual(['Submit'])
  expect(button().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }))).toBe(false)
  expect(button().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))).toBe(true)

  await later(unread + 100)
  click(1)
  expect(ran).toEqual(['Submit', 'Mark as paid'])
})
