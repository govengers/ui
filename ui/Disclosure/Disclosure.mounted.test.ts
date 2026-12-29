// Disclosure mounted: the press asks for it, the element stays open until it has folded up, one of a
// group closes the others, and what the browser opens or refuses by itself is followed.
import { expect, test } from 'bun:test'
import { h, nextTick, ref } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import { useSubmit } from '../submit'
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

test('a field that is refused while it is closed opens it, and can take the focus in the same moment', async () => {
  const problem = ref<string>()
  const said: boolean[] = []
  const { root, box } = show({ 'onUpdate:open': (now: boolean) => said.push(now) }, () => h(Field, { label: 'Reference', error: problem.value }, () => h(Input, { name: 'reference', modelValue: 'PO-8812' })))
  await settle()
  problem.value = 'On another shipment already.'
  await nextTick(); await nextTick()
  expect(box.open).toBe(true)
  await settle()
  expect(said).toEqual([true])
  // Closed again by the person, it stays closed: nothing new was refused.
  await press(root.querySelector('summary')!)
  expect(box.open).toBe(false)
})

test('a second press soon after the first marks no word', () => {
  const { row } = show()
  const down = (detail: number) => row.dispatchEvent(new MouseEvent('mousedown', { detail, cancelable: true, bubbles: true }))
  expect([down(1), down(2)]).toEqual([true, false])
})

test('the focus in one that closes goes to its row', async () => {
  const { root, row } = show()
  await press(row)
  root.querySelector('input')!.focus()
  await press(row)
  expect(document.activeElement).toBe(row)
})

/** The way out takes as long as the test wants. */
function slow(root: HTMLElement): () => void {
  let end = (): void => undefined
  root.querySelector<HTMLElement>('.ui-disclosure__fold')!.getAnimations = () => [{ finished: new Promise<void>((resolve) => (end = resolve)) } as unknown as Animation]
  return () => end()
}

test('what is closing cannot be reached any more, and a field refused just then keeps it open', async () => {
  const problem = ref<string>()
  const { root, box, row } = show({}, () => h(Field, { label: 'Reference', error: problem.value }, () => h(Input, { name: 'reference', modelValue: 'PO-8812' })))
  await press(row)
  const fold = root.querySelector<HTMLElement>('.ui-disclosure__fold')!
  expect(fold.hasAttribute('inert')).toBe(false)
  const end = slow(root)
  await press(row)
  expect(fold.hasAttribute('inert')).toBe(true)
  problem.value = 'On another shipment already.'
  await settle()
  end(); await settle()
  expect([box.open, box.hasAttribute('data-open'), fold.hasAttribute('inert')]).toEqual([true, true, false])
})

test('the same refusal a second time opens it again and has the focus', async () => {
  const { root } = mount({ setup() {
    const { form, errors } = useSubmit(async () => undefined)
    return () => h('form', form, [h(Disclosure, { label: 'More' }, { default: () => h(Field, { label: 'Reference', error: errors['reference'] }, () => h(Input, { name: 'reference', required: true })) })])
  } })
  const [box, row, form] = [root.querySelector('details')!, root.querySelector('summary')!, root.querySelector('form')!]
  for (const _ of [1, 2]) {
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); await settle()
    expect(box.open).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('input'))
    await press(row)
    expect(box.open).toBe(false)
  }
})

test('sent again while it closes, with the same field still wrong: it turns round and the field has the focus', async () => {
  const { root } = mount({ setup() {
    const { form, errors } = useSubmit(async () => undefined)
    return () => h('form', form, [h(Disclosure, { label: 'More' }, { default: () => h(Field, { label: 'Reference', error: errors['reference'] }, () => h(Input, { name: 'reference', required: true })) })])
  } })
  const send = async () => { root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); await settle() }
  await send()
  const end = slow(root)
  await press(root.querySelector('summary')!)
  await send()
  end(); await settle()
  expect([root.querySelector('details')!.open, root.querySelector('.ui-disclosure__fold')!.hasAttribute('inert')]).toEqual([true, false])
  expect(document.activeElement).toBe(root.querySelector('input'))
})

test('checked by the browser, the first wrong field of a group is shown, also when a later part is open', async () => {
  const { root } = mount(() => h('form', ['delivery', 'payment'].map((name) => h(Disclosure, { key: name, label: name, group: 'checked' }, { default: () => h(Field, { label: name }, () => h(Input, { name, required: true })) }))))
  await settle()
  const boxes = [...root.querySelectorAll('details')]
  await press(boxes[1]!.querySelector('summary')!)
  expect(root.querySelector('form')!.checkValidity()).toBe(false)
  await settle()
  expect(boxes.map((box) => box.open)).toEqual([true, false])
  expect((document.activeElement as HTMLInputElement).name).toBe('delivery')
})

test('one that stands in another one of its group leaves that open', async () => {
  const { root } = mount(() => h(Disclosure, { label: 'Outer', group: 'nested' }, { default: () => h(Disclosure, { label: 'Inner', group: 'nested' }, { default: () => 'text' }) }))
  await settle()
  const [outer, inner] = [...root.querySelectorAll('details')]
  await press(outer!.querySelector('summary')!)
  await press(inner!.querySelector('summary')!)
  expect([outer!.open, inner!.open]).toEqual([true, true])
})

test('two of a group that start open: the first one stays', async () => {
  const { root } = mount(() => [1, 2].map((key) => h(Disclosure, { key, group: 'start', open: true, label: `Question ${key}` })))
  await settle()
  expect([...root.querySelectorAll('details')].map((box) => box.open)).toEqual([true, false])
})

test('closed again before it is corrected, its row says that something in it is wrong', async () => {
  const problem = ref<string | undefined>('On another shipment already.')
  const { root, row } = show({ open: true }, () => h(Field, { label: 'Reference', error: problem.value }, () => h(Input, { name: 'reference', modelValue: 'PO-8812' })))
  await settle()
  const sign = () => row.querySelector('[aria-label="Something in it has to be corrected"]')
  expect(sign()).toBeNull()
  await press(row)
  expect([root.querySelector('details')!.open, sign() !== null]).toEqual([false, true])
  problem.value = undefined
  await settle()
  expect(sign()).toBeNull()
})

test('two refused in one group: the first one opens and has the focus, the other one shows the sign', async () => {
  const { root } = mount({ setup() {
    const { form, errors } = useSubmit(async () => undefined)
    const part = (name: string) => h(Disclosure, { key: name, label: name, group: 'refused' }, { default: () => h(Field, { label: name, error: errors[name] }, () => h(Input, { name, required: true })) })
    return () => h('form', form, [part('delivery'), part('payment')])
  } })
  await settle()
  for (const start of [0, 1]) {
    const boxes = [...root.querySelectorAll('details')]
    if (!boxes[start]!.open) await press(boxes[start]!.querySelector('summary')!)
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); await settle(6)
    expect(boxes.map((box) => box.open)).toEqual([true, false])
    expect((document.activeElement as HTMLInputElement).name).toBe('delivery')
    expect(boxes.map((box) => box.querySelector('.ui-disclosure__refused') !== null)).toEqual([false, true])
  }
})
