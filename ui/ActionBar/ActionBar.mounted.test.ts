// ActionBar mounted: it sticks only while there is something to save, says where the form stands, and
// "saved" for a moment after a save that went through; and the keyboard stays in it.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, ref, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import ActionBar from './ActionBar.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

async function show(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const given = reactive({ ...props })
  view = mount(defineComponent({ render: () => h(ActionBar as Component, given, { default: () => h('button', 'Save'), ...slots }) }))
  await settle()
  return given
}
const bar = () => view!.root.querySelector<HTMLElement>('.ui-action-bar')!
const words = () => bar().querySelector('.ui-action-bar__lead')?.textContent?.trim()

test('without a state it stays and says nothing', async () => {
  await show()
  expect([bar().hasAttribute('data-sticky'), words()]).toEqual([true, ''])
})

test('it stays while there is something to save', async () => {
  const given = await show({ state: 'clean' })
  expect([bar().hasAttribute('data-sticky'), words()]).toEqual([false, ''])
  for (const [state, says] of [['dirty', 'Unsaved changes'], ['saving', 'Saving'], ['error', 'Not saved']] as const) {
    given['state'] = state
    await settle()
    expect([bar().hasAttribute('data-sticky'), words()], state).toEqual([true, says])
  }
})

test('after a save it says so; undone by hand it does not', async () => {
  const given = await show({ state: 'dirty' })
  given['state'] = 'clean'
  await settle()
  expect([bar().dataset['state'], words()]).toEqual(['clean', ''])
  given['state'] = 'dirty'
  await settle()
  given['state'] = 'saving'
  await settle()
  given['state'] = 'clean'
  await settle()
  expect([bar().dataset['state'], bar().hasAttribute('data-sticky'), words()]).toEqual(['saved', true, 'Saved'])
  given['state'] = 'dirty'
  await settle()
  expect(words()).toBe('Unsaved changes')
})

test('the dangerous one has a place of its own, before the words and the others', async () => {
  await show({ sticky: false }, { danger: () => h('button', 'Reject'), lead: () => '3 of 12 checked' })
  expect(bar().hasAttribute('data-sticky')).toBe(false)
  expect([...bar().querySelector('.ui-action-bar__row')!.children].map(part => part.textContent)).toEqual(['Reject', '3 of 12 checked', 'Save'])
})

test('Discard goes with what it discarded, and the focus stays in the bar; a click does not move the page', async () => {
  const changed = ref(true)
  const given = await show({ state: 'dirty' }, { default: () => [changed.value ? h('button', { class: 'discard' }, 'Discard') : null, h('button', { class: 'save' }, 'Save')] })
  const save = bar().querySelector<HTMLElement>('.save')!
  const asked: (FocusOptions | undefined)[] = []
  const focus = save.focus.bind(save)
  save.focus = options => { asked.push(options); focus(options) }
  const discard = bar().querySelector<HTMLElement>('.discard')!
  discard.focus()
  // jsdom knows no pointer: this one was pressed with it.
  discard.matches = () => false
  changed.value = false
  given['state'] = 'clean'
  await settle()
  expect([document.activeElement === save, asked]).toEqual([true, [{ preventScroll: true }]])
})
