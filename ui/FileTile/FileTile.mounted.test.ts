// FileTile mounted: what somebody hears who does not see it: which one is shown, and what a press does.
import { afterEach, expect, test } from 'bun:test'
import { type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import FileTile from './FileTile.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

test('the one that is shown says so on its control, where the focus is', async () => {
  view = mount(FileTile as Component, () => ({ name: 'plan.pdf', shape: 'tile', current: true, onOpen: () => undefined }))
  await settle()
  expect(view.root.querySelector('button')?.getAttribute('aria-current')).toBe('true')
  expect(view.root.querySelectorAll('[aria-current]')).toHaveLength(1)
})

test('two of one name are told apart by their second line, where the focus is', async () => {
  view = mount(FileTile as Component, () => ({ name: 'quote.pdf', detail: 'Ida Holm, 9 March', href: '/quote.pdf' }))
  await settle()
  expect(view.root.querySelector(`#${CSS.escape(view.root.querySelector('a')!.getAttribute('aria-describedby')!)}`)?.textContent).toContain('Ida Holm, 9 March')
})

test('with a link and a listener one press does one thing: here, or with a key held as the link', async () => {
  let opened = 0
  view = mount(FileTile as Component, () => ({ name: 'plan.pdf', href: '#plan', onOpen: () => { opened += 1 } }))
  await settle()
  const press = (init: MouseEventInit = {}): boolean => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    view!.root.querySelector('a')!.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect([press(), opened]).toEqual([true, 1])
  expect([press({ ctrlKey: true }), opened]).toEqual([false, 1])
})

test('one that goes into the downloads says it, one that opens does not', async () => {
  view = mount(FileTile as Component, () => ({ name: 'plan.dxf', href: '/plan.dxf', download: true }))
  await settle()
  expect(view.root.querySelector('a')?.getAttribute('aria-label')).toBe('Download plan.dxf')
  expect(view.root.querySelector('.ui-file__saves')).not.toBeNull()
  view.unmount()
  view = mount(FileTile as Component, () => ({ name: 'plan.dxf', href: '/plan.dxf' }))
  await settle()
  expect(view.root.querySelector('a')?.getAttribute('aria-label')).toBeNull()
  expect(view.root.querySelector('.ui-file__saves')).toBeNull()
})
