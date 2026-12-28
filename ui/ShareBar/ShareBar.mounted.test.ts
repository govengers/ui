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
  return { root, props, items: () => [...root.querySelectorAll<HTMLButtonElement>('.ui-share-bar__item')], drawn: () => [...root.querySelectorAll<HTMLElement>('.ui-share-bar__part')] }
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

test('a press on the bar is one on the list: the focus stands there and the arrows go on', async () => {
  const { props, items, drawn } = show({ modelValue: null })
  drawn()[0]!.click()
  await settle()
  expect([props['modelValue'], document.activeElement]).toEqual(['done', items()[0]!])
  key(items()[0]!, 'ArrowRight')
  expect(document.activeElement).toBe(items()[1]!)
  key(items()[1]!, 'End')
  expect(document.activeElement).toBe(items()[2]!)
  key(items()[2]!, 'ArrowRight')
  expect(document.activeElement).toBe(items()[2]!)
})

test('what is not known and what is owed the other way are said', () => {
  const { root, drawn } = show({ parts: [{ key: 'a', label: 'A', value: 5 }, { key: 'b', label: 'B', value: null }, { key: 'c', label: 'C', value: -2 }] })
  expect([...root.querySelectorAll('li')].map(row => row.textContent!.trim())).toEqual(['A5', 'BNot known yet', 'C-2not in the bar'])
  expect(drawn()).toHaveLength(1)
})

test('the bar alone is an image that says it all', () => {
  const { root } = show({ show: 'bar' })
  expect(root.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Work: Done: 16, 80%, 16 issues; In review: 4, 20%; Open: 0, 0%')
  expect(root.querySelector('ul')).toBeNull()
})

test('no parts, no answer', async () => {
  expect(show({ parts: [] }, { empty: () => 'Nobody owes you anything.' }).root.textContent).toContain('Nobody owes you anything.')
  let tries = 0
  const { root } = show({ parts: [], error: 'The server did not answer.', onRetry: () => { tries += 1 } })
  await settle() // Vue drops a click that comes in the millisecond of the mount.
  root.querySelector('button')!.click()
  expect([root.textContent!.includes('did not answer'), root.querySelector('.ui-share-bar__bar'), tries]).toEqual([true, null, 1])
})
