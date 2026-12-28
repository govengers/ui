// ShareBar mounted: every amount is text, a part is a filter with v-model and only then, and the bar
// leads to the same buttons as the list.
import { expect, test } from 'bun:test'
import { reactive, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import ShareBar, { type SharePart } from './ShareBar.vue'

const parts: SharePart[] = [{ key: 'done', label: 'Done', value: 16, detail: '16 issues' }, { key: 'review', label: 'In review', value: 4 }, { key: 'open', label: 'Open', value: 0 }]
function show(given: Record<string, unknown> = {}, slots = {}) {
  const props: Record<string, unknown> = reactive({ label: 'Work', parts, ...given })
  if ('modelValue' in given) props['onUpdate:modelValue'] = (chosen: unknown) => { props['modelValue'] = chosen }
  const { root } = mount(ShareBar as Component, () => ({ ...props }), slots)
  return { root, props, items: () => [...root.querySelectorAll<HTMLButtonElement>('.ui-share-bar__item')], drawn: () => [...root.querySelectorAll<HTMLElement>('.ui-share-bar__part:not([data-none])')] }
}

test('without v-model nothing can be pressed; the amounts are a list', () => {
  const { root, drawn } = show()
  expect(root.querySelector('button')).toBeNull()
  expect(root.querySelector('[role="list"]')!.getAttribute('aria-label')).toBe('Work')
  expect([...root.querySelectorAll('li')].map(row => row.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Done16 80%16 issues', 'In review4 20%', 'Open0 0%'])
  expect(drawn()).toHaveLength(2)
})

test('a press chooses, a second one lets go, another one changes', async () => {
  const { props, items, drawn } = show({ modelValue: null })
  expect(items().map(item => [item.getAttribute('aria-label'), item.getAttribute('aria-pressed')])).toEqual([['Done: 16, 80%, 16 issues', 'false'], ['In review: 4, 20%', 'false'], ['Open: 0, 0%', 'false']])
  items()[1]!.click()
  await settle()
  expect([props['modelValue'], items().map(item => item.getAttribute('aria-pressed')).join(), drawn().map(part => part.dataset['off']).join()]).toEqual(['review', 'false,true,false', 'true,'])
  items()[0]!.click()
  await settle()
  expect(props['modelValue']).toBe('done')
  items()[0]!.click()
  await settle()
  expect(props['modelValue']).toBeNull()
})

test('a press on the bar is one on its button, and nothing in the bar takes the focus', async () => {
  const { props, root, items, drawn } = show({ modelValue: null })
  drawn()[1]!.click()
  await settle()
  expect(props['modelValue']).toBe('review')
  // A hidden button without a name is what a deleted row would hand its focus to (ui/focus.ts).
  expect(root.querySelector('.ui-share-bar__bar')!.querySelectorAll('button, [tabindex]')).toHaveLength(0)
  items()[0]!.focus()
  key(items()[0]!, 'ArrowRight')
  expect(document.activeElement).toBe(items()[1]!)
  key(items()[1]!, 'End')
  expect(document.activeElement).toBe(items()[2]!)
  key(items()[2]!, 'ArrowRight')
  expect(document.activeElement).toBe(items()[2]!)
})

test('the whole is written with its name; one part that is not known, and there is no sum', () => {
  const total = (root: HTMLElement) => root.querySelector('.ui-share-bar__total')?.textContent
  expect(total(show().root)).toBeUndefined()
  expect(total(show({ total: true }).root)).toBe('Work 20')
  expect(total(show({ total: true, parts: [{ key: 'a', label: 'A', value: 5 }, { key: 'c', label: 'C', value: -2 }] }).root)).toBe('Work 3')
  expect(total(show({ total: true, parts: [{ key: 'a', label: 'A', value: 5 }, { key: 'b', label: 'B', value: null }] }).root)).toBe('Work Not known yet')
})

test('what is not known and what is owed the other way are said', () => {
  const { root, drawn } = show({ parts: [{ key: 'a', label: 'A', value: 5 }, { key: 'b', label: 'B', value: null }, { key: 'c', label: 'C', value: -2 }] })
  expect([...root.querySelectorAll('li')].map(row => row.textContent!.trim())).toEqual(['A5', 'BNot known yet', 'C-2not in the bar'])
  // Not known is in the bar and has no length; below zero it is not there.
  expect(drawn().map(part => [part.dataset['unknown'], part.style.flexGrow])).toEqual([[undefined, '100'], ['true', '0']])
})

test('a number that is none is not known, and the others stay', () => {
  const { root } = show({ total: true, parts: [{ key: 'a', label: 'A', value: 18 }, { key: 'b', label: 'B', value: Number.NaN }] })
  expect([...root.querySelectorAll('li')].map(row => row.textContent!.trim())).toEqual(['A18', 'BNot known yet'])
  expect(root.querySelector('.ui-share-bar__total')!.textContent).toBe('Work Not known yet')
})

test('the last amount of a part goes and its place closes: it stays in the bar, without a width', async () => {
  const { root, props } = show()
  props['parts'] = parts.map(part => ({ ...part, value: part.key === 'review' ? 0 : part.value }))
  await settle()
  const [, review] = [...root.querySelectorAll<HTMLElement>('.ui-share-bar__part')]
  expect([review!.dataset['none'], review!.style.flexGrow]).toEqual(['true', '0'])
})

test('the bar alone is no filter: there are no buttons its parts could press', () => {
  const { root } = show({ show: 'bar', modelValue: null })
  expect([root.querySelector('label'), root.querySelector('button')]).toEqual([null, null])
})

test('the bar alone is an image that says it all', () => {
  const { root } = show({ show: 'bar' })
  expect(root.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Work: Done: 16, 80%, 16 issues; In review: 4, 20%; Open: 0, 0%')
  expect(root.querySelector('ul')).toBeNull()
})

test('the bar alone is an image also when there is nothing to draw', () => {
  const name = (values: (number | null)[]) => show({ show: 'bar', parts: values.map((value, index) => ({ key: `${index}`, label: `P${index}`, value })) }).root.querySelector('[role="img"]')?.getAttribute('aria-label')
  expect([name([0, 0]), name([null, null]), name([-20, 0]), name([])]).toEqual(['Work: P0: 0; P1: 0', 'Work: P0: Not known yet; P1: Not known yet', 'Work: P0: -20, not in the bar; P1: 0', 'Work: No data to show yet'])
})

test('a choice of a part that is gone is none: nothing pales without a pressed button', async () => {
  const { props, drawn } = show({ modelValue: 'review' })
  const off = () => drawn().map(part => part.dataset['off']).join()
  expect(off()).toBe('true,')
  props['parts'] = [parts[0], { key: 'late', label: 'Late', value: 3 }]
  await settle()
  expect(off()).toBe(',')
  // An empty key is a key.
  Object.assign(props, { parts: [{ key: '', label: 'Without', value: 2 }, { key: 'b', label: 'B', value: 3 }], modelValue: '' })
  await settle()
  expect(off()).toBe(',true')
})

test('no parts, no answer', async () => {
  expect(show({ parts: [] }, { empty: () => 'Nobody owes you anything.' }).root.textContent).toContain('Nobody owes you anything.')
  let tries = 0
  const { root } = show({ parts: [], error: 'The server did not answer.', onRetry: () => { tries += 1 } })
  await settle() // Vue drops a click that comes in the millisecond of the mount.
  root.querySelector('button')!.click()
  expect([root.textContent!.includes('did not answer'), root.querySelector('.ui-share-bar__bar'), tries]).toEqual([true, null, 1])
})

test('a failed refresh takes nothing away; after Retry the focus stays in the piece', async () => {
  const { root, props, items } = show({ error: 'Not updated since 08:52.' })
  await settle()
  expect([items().length, root.querySelector('[role="alert"]')!.textContent!.includes('Not updated since 08:52.')]).toEqual([3, true])
  const retry = root.querySelector('button')!
  retry.focus()
  props['loading'] = true
  await settle()
  expect([document.activeElement, root.querySelector<HTMLElement>('.ui-share-bar')!.dataset['state']]).toEqual([retry, 'refreshing'])
  Object.assign(props, { loading: false, error: undefined })
  await settle()
  expect([retry.isConnected, document.activeElement]).toEqual([false, root.querySelector('.ui-share-bar')])
})
