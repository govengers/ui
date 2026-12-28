// Disclosure mounted: the press asks for it, the element stays open until it has folded up, one of a
// group closes the others, and what the browser opens or refuses by itself is followed.
import { expect, test } from 'bun:test'
import { h } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Disclosure from './Disclosure.vue'

function show(props: Record<string, unknown> = {}, content: () => unknown = () => h('input', { name: 'reference' })) {
  const { root } = mount(Disclosure, () => ({ label: 'Delivery', hint: 'Bremen', ...props }), { default: content })
  return { root, box: root.querySelector('details')!, row: root.querySelector('summary')! }
}
const press = async (row: HTMLElement) => { await settle(); row.click(); await settle() }

test('a press opens and closes it, and says so at once', async () => {
  const said: boolean[] = []
  const { box, row } = show({ 'onUpdate:open': (now: boolean) => said.push(now) })
  expect(box.open).toBe(false)
  expect(row.textContent).toContain('Bremen')
  await press(row)
  expect(box.open).toBe(true)
  await press(row)
  expect(box.open).toBe(false)
  expect(said).toEqual([true, false])
})

test('it stays open for the browser until its height is gone', async () => {
  const { box, row, root } = show()
  await press(row)
  let end = (): void => undefined
  root.querySelector<HTMLElement>('.ui-disclosure__fold')!.getAnimations = () => [{ finished: new Promise<void>((resolve) => (end = resolve)) } as unknown as Animation]
  await press(row)
  expect(box.open).toBe(true)
  expect(box.hasAttribute('data-open')).toBe(false)
  end(); await settle()
  expect(box.open).toBe(false)
})

test('its label is a heading only when it is asked for', () => {
  expect(show().root.querySelector('h3')).toBeNull()
  expect(show({ level: 3 }).root.querySelector('summary > h3')?.textContent).toBe('Delivery')
})

test('of a group one is open', async () => {
  const [first, second, apart] = [show({ group: 'a' }), show({ group: 'a' }), show({ group: 'b' })]
  await press(apart.row); await press(first.row); await press(second.row)
  expect([first.box.open, second.box.open, apart.box.open]).toEqual([false, true, true])
})

test('what the browser opens is followed, and a field it refuses opens it', async () => {
  const said: boolean[] = []
  const { box } = show({ 'onUpdate:open': (now: boolean) => said.push(now) })
  box.open = true; box.dispatchEvent(new Event('toggle')); await settle()
  expect(said).toEqual([true])
  const refused = show({}, () => h('input', { required: true }))
  refused.root.querySelector('input')!.checkValidity(); await settle()
  expect(refused.box.open).toBe(true)
})

test('the focus in one that closes goes to its row', async () => {
  const { root, row } = show()
  await press(row)
  root.querySelector('input')!.focus()
  await press(row)
  expect(document.activeElement).toBe(row)
})
