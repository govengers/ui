// Switch mounted (D69): the plain press, and with `save` the whole way of a call: moved at once, busy,
// stored or taken back with its reason, the last press the one that counts; what a push may move and what it may not.
import { expect, test } from 'bun:test'
import { h, nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import Switch from './Switch.vue'

const button = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('[role="switch"]')!
const state = (root: HTMLElement) => button(root).getAttribute('aria-checked')
const settle = () => new Promise(done => setTimeout(done, 5))
/** A call that is answered by hand. */
function call() {
  const asked: boolean[] = []
  let yes = () => {}
  let no: (reason: unknown) => void = () => {}
  const save = (value: boolean) => { asked.push(value); return new Promise<void>((resolve, reject) => { yes = resolve; no = reject }) }
  return { asked, save, yes: async () => { yes(); await settle() }, no: async (reason: unknown) => { no(reason); await settle() } }
}

test('a press asks for the other state and shows what the model says', async () => {
  const on = ref(false)
  const asked: boolean[] = []
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', name: 'online', 'onUpdate:modelValue': (value: boolean) => asked.push(value) }))
  await settle()
  button(view.root).click()
  await nextTick()
  expect(asked).toEqual([true])
  expect(state(view.root)).toBe('false')
  on.value = true
  await nextTick()
  expect(state(view.root)).toBe('true')
  expect(view.root.querySelector<HTMLInputElement>('input[name="online"]')!.value).toBe('true')
})

test('save: it moves at once, is busy, and the model follows the yes', async () => {
  const on = ref(false)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', save: server.save, 'onUpdate:modelValue': (value: boolean) => { on.value = value } }))
  await settle()
  button(view.root).click()
  await nextTick()
  expect([state(view.root), button(view.root).getAttribute('aria-busy'), on.value]).toEqual(['true', 'true', false])
  await server.yes()
  expect([server.asked, state(view.root), button(view.root).getAttribute('aria-busy'), on.value]).toEqual([[true], 'true', null, true])
})

test('the last press counts: made while a call runs, it is sent after the answer', async () => {
  const on = ref(false)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', save: server.save, 'onUpdate:modelValue': (value: boolean) => { on.value = value } }))
  await settle()
  const press = async () => { button(view.root).click(); await nextTick() }
  await press()
  await press()
  expect([server.asked, state(view.root)]).toEqual([[true], 'false'])
  await server.yes()
  expect([server.asked, state(view.root), button(view.root).getAttribute('aria-busy')]).toEqual([[true, false], 'false', 'true'])
  await server.yes()
  expect([on.value, state(view.root), button(view.root).getAttribute('aria-busy')]).toEqual([false, 'false', null])
  // Three presses end where the first one went: one call is enough.
  await press()
  await press()
  await press()
  await server.yes()
  expect([server.asked, on.value, state(view.root)]).toEqual([[true, false, true], true, 'true'])
})

test('what was taken back before the server refused it is no failure', async () => {
  const on = ref(false)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', save: server.save }))
  await settle()
  button(view.root).click()
  await nextTick()
  button(view.root).click()
  await server.no(Object.assign(new Error('Only the owner may change this.'), { status: 403 }))
  expect([server.asked, state(view.root), view.root.querySelector('[role="alert"]')]).toEqual([[true], 'false', null])
})

test('save refused: it goes back and says why, until the next press', async () => {
  const on = ref(true)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', save: server.save, 'onUpdate:modelValue': (value: boolean) => { on.value = value } }))
  await settle()
  button(view.root).click()
  await server.no(Object.assign(new Error('Saturday has 4 deliveries. Move them first.'), { status: 409 }))
  const alert = view.root.querySelector('[role="alert"]')!
  expect([state(view.root), on.value, alert.textContent]).toEqual(['true', true, 'Saturday has 4 deliveries. Move them first.'])
  expect(button(view.root).getAttribute('aria-describedby')).toBe(alert.id)
  expect(button(view.root).contains(alert)).toBe(false)
  button(view.root).click()
  await nextTick()
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
  await server.yes()
  expect(on.value).toBe(false)
})

test('live data: after the yes it stays where it was put until the push has come', async () => {
  const stored = ref(false)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: stored.value, label: 'Take orders', save: server.save }))
  await settle()
  button(view.root).click()
  await server.yes()
  expect(state(view.root)).toBe('true')
  stored.value = true
  await nextTick()
  // From here on it is the model alone again: somebody else turns it off.
  stored.value = false
  await nextTick()
  expect(state(view.root)).toBe('false')
})

test('the thumb travels for a press, not for a push', async () => {
  const on = ref(false)
  const view = mount(Switch as Component, () => ({ modelValue: on.value, label: 'Take orders', 'onUpdate:modelValue': (value: boolean) => { on.value = value } }))
  const travels = () => view.root.querySelector('.ui-switch')!.hasAttribute('data-travels')
  await settle()
  expect(travels()).toBe(false)
  button(view.root).click()
  await nextTick()
  expect(travels()).toBe(true)
  on.value = false
  await nextTick()
  expect(travels()).toBe(false)
})

test('the label alone is the name; without one the label of the Field is', async () => {
  const own = mount(Switch as Component, () => ({ label: 'Take orders', description: 'Also at night', class: 'row', 'data-action': 'updateSettings' }))
  expect(own.root.querySelector(`#${button(own.root).getAttribute('aria-labelledby')}`)!.textContent).toBe('Take orders')
  expect(own.root.querySelector(`#${button(own.root).getAttribute('aria-describedby')}`)!.textContent).toBe('Also at night')
  expect([button(own.root).dataset['action'], own.root.firstElementChild!.className]).toEqual(['updateSettings', 'ui-switch row'])
  const named = mount(Switch as Component, () => ({ label: 'Take orders', id: 'online' }))
  expect(button(named.root).id).toBe('online')
  const inField = mount(Field as Component, () => ({ label: 'Night mode' }), { default: () => h(Switch as Component) })
  expect(inField.root.querySelector('label')!.htmlFor).toBe(button(inField.root).id)
})

test('refused on the way back: it shows what the server has, not what the model still says', async () => {
  const stored = ref(false)
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: stored.value, label: 'Open on Saturday', save: server.save }))
  await settle()
  button(view.root).click()
  await nextTick()
  button(view.root).click()
  await server.yes()
  await server.no(Object.assign(new Error('Saturday has 4 deliveries. Move them first.'), { status: 409 }))
  const alert = () => view.root.querySelector('[role="alert"]')?.textContent
  expect([server.asked, state(view.root), alert()]).toEqual([[true, false], 'true', 'Saturday has 4 deliveries. Move them first.'])
  // The push of the first press comes: the same state, and the reason stays.
  stored.value = true
  await nextTick()
  expect([state(view.root), alert()]).toEqual(['true', 'Saturday has 4 deliveries. Move them first.'])
})

test('a server that names the field is quoted, and a form gets the stored state while it asks', async () => {
  const server = call()
  const view = mount(Switch as Component, () => ({ modelValue: true, label: 'Open on Saturday', name: 'saturday', save: server.save }))
  const posted = () => view.root.querySelector<HTMLInputElement>('input[name="saturday"]')!.value
  await settle()
  button(view.root).click()
  await nextTick()
  expect([state(view.root), posted()]).toEqual(['false', 'true'])
  await server.no(Object.assign(new Error('invalid'), { status: 422, fields: { saturday: 'still has 4 deliveries' } }))
  expect([state(view.root), view.root.querySelector('[role="alert"]')!.textContent]).toEqual(['true', 'Still has 4 deliveries.'])
})

test('without words of its own it takes the name it is given, and in a Field that of the Field', () => {
  const row = mount(Switch as Component, () => ({ 'aria-labelledby': 'dock-1' }))
  expect(button(row.root).getAttribute('aria-labelledby')).toBe('dock-1')
  const inField = mount(Field as Component, () => ({ label: 'Night mode' }), { default: () => h(Switch as Component, { id: 'mine' }) })
  expect(inField.root.querySelector('label')!.htmlFor).toBe(button(inField.root).id)
})
