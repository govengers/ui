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

test('a press that does nothing takes no focus; a field that is pressed gets it', async () => {
  const label = ref('Decline')
  const view = mount(defineComponent(() => {
    const steady = useSteady(() => label.value)
    return () => h('div', steady, [h('button', label.value), h('label', 'Why not?'), h('textarea')])
  }))
  const presses = (selector: string): boolean => view.root.querySelector(selector)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  await later(2)
  expect(presses('button')).toBe(true)
  label.value = 'Send'
  await nextTick()
  expect([presses('button'), presses('label'), presses('textarea')]).toEqual([false, false, true])
  await later(unread + 100)
  expect(presses('button')).toBe(true)
})

test('a form that is sent without a button waits as well', async () => {
  const label = ref('Send 740.00')
  let sent = 0
  const view = mount(defineComponent(() => {
    const steady = useSteady(() => label.value)
    return () => h('div', steady, [h('form', { onSubmit: (event: Event) => { event.preventDefault(); sent++ } }, [h('button', label.value)])])
  }))
  const form = view.root.querySelector('form')!
  await later(2)
  form.requestSubmit()
  label.value = 'Send 812.40'
  await nextTick()
  form.requestSubmit()
  expect(sent).toBe(1)
  await later(unread + 100)
  form.requestSubmit()
  expect(sent).toBe(2)
})

test('where nothing stood before, the first action can be pressed at once', async () => {
  const label = ref<string>()
  let ran = 0
  const view = mount(defineComponent(() => {
    const steady = useSteady(() => label.value)
    return () => h('div', steady, label.value === undefined ? [] : [h('button', { onClick: () => { ran++ } }, label.value)])
  }))
  label.value = 'Cancel'
  await nextTick()
  await later(2)
  view.root.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  expect(ran).toBe(1)
})

test('a box that took the place of another one waits from its first moment on', async () => {
  let ran = 0
  const Next = defineComponent(() => {
    const steady = useSteady(() => 'Accept', { fresh: true })
    return () => h('div', steady, [h('button', { onClick: () => { ran++ } }, 'Accept')])
  })
  const button = mount(Next).root.querySelector('button')!
  await later(2)
  button.click()
  expect(ran).toBe(0)
  await later(unread + 100)
  button.click()
  expect(ran).toBe(1)
})
